import { Component, ElementRef, afterNextRender, computed, input, output, signal, viewChild } from '@angular/core';
import type { Alignment, CountryInfo, MapUnit, WorldState } from '@geosim/engine';
import { geoEqualEarth, geoPath } from 'd3-geo';
import { select } from 'd3-selection';
import { zoom, type ZoomTransform } from 'd3-zoom';
import { countryForUnit, unitLabel, unitName, unitsAt, type MapUnitFeature } from './map-data';

const WIDTH = 960;
const HEIGHT = 500;

interface Shape {
  key: string;
  d: string;
  label: string;
  bloc: Alignment | 'none';
  country?: string;
}

@Component({
  selector: 'app-world-map',
  template: `
    <figure class="map">
      <svg #svg [attr.viewBox]="viewBox" role="img" aria-label="World map">
        <defs>
          <pattern id="hatch-east" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect class="hatch-bg" width="6" height="6"></rect>
            <line class="hatch-line" x1="0" y1="0" x2="0" y2="6"></line>
          </pattern>
          <pattern id="dots-nonaligned" width="5" height="5" patternUnits="userSpaceOnUse">
            <rect class="dots-bg" width="5" height="5"></rect>
            <circle class="dots-dot" cx="2.5" cy="2.5" r="1"></circle>
          </pattern>
        </defs>
        <g [attr.transform]="transform()">
          <path class="sphere" [attr.d]="spherePath"></path>
          @for (shape of shapes(); track shape.key) {
            <path
              [attr.class]="'unit bloc-' + shape.bloc + (shape.country ? ' has-country' : '')"
              [attr.d]="shape.d"
              (mouseenter)="hovered.set(shape.label)"
              (mouseleave)="hovered.set(null)"
              (click)="select(shape)"
            >
              <title>{{ shape.label }}</title>
            </path>
          }
          @for (point of upcomingPoints(); track $index) {
            <circle class="upcoming-marker" [attr.cx]="point[0]" [attr.cy]="point[1]" [attr.r]="3.5 / scale()"></circle>
          }
          @if (markerPoint(); as point) {
            <circle class="crisis-marker" [attr.cx]="point[0]" [attr.cy]="point[1]" [attr.r]="6 / scale()"></circle>
          }
        </g>
      </svg>
      <figcaption class="map-caption">
        <span class="legend">
          <i class="swatch bloc-west"></i>West <i class="swatch bloc-east"></i>East <i class="swatch bloc-nonaligned"></i>Neutral / unaligned
          <i class="swatch bloc-none"></i>Other
        </span>
        <span class="hover-name">{{ hovered() ?? '' }}</span>
      </figcaption>
    </figure>
  `,
})
export class WorldMap {
  readonly units = input.required<MapUnitFeature[]>();
  readonly world = input.required<WorldState>();
  readonly mapUnits = input<MapUnit[]>([]);
  readonly countries = input<CountryInfo[]>([]);
  readonly marker = input<[number, number] | null>(null);
  readonly upcoming = input<[number, number][]>([]);
  readonly countrySelected = output<string>();

  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('svg');
  private readonly projection = geoEqualEarth().fitSize([WIDTH, HEIGHT], { type: 'Sphere' });
  private readonly path = geoPath(this.projection);

  protected readonly viewBox = `0 0 ${WIDTH} ${HEIGHT}`;
  protected readonly spherePath = this.path({ type: 'Sphere' }) ?? '';
  protected readonly transform = signal('');
  protected readonly scale = signal(1);
  protected readonly hovered = signal<string | null>(null);

  private readonly paths = new WeakMap<MapUnitFeature, string>();

  /** Projects one unit outline. Cached per unit, because outlines never change while the world does. */
  protected computePath(unit: MapUnitFeature): string {
    return this.path(unit) ?? '';
  }

  private pathOf(unit: MapUnitFeature): string {
    let d = this.paths.get(unit);
    if (d === undefined) {
      d = this.computePath(unit);
      this.paths.set(unit, d);
    }
    return d;
  }

  protected readonly shapes = computed<Shape[]>(() => {
    const world = this.world();
    return unitsAt(this.units(), world.date, this.mapUnits(), world.flags).map((unit) => {
      const country = countryForUnit(unit.properties.gwcode, world.date, this.mapUnits(), world.flags);
      const countryName = country ? this.countries().find((c) => c.id === country)?.name : undefined;
      return {
        key: `${unit.properties.gwcode}-${unit.properties.from}`,
        d: this.pathOf(unit),
        label: unitLabel(unitName(unit.properties.gwcode, world.date, this.mapUnits(), world.flags) ?? unit.properties.name, countryName),
        country,
        bloc: (country ? world.countries[country]?.alignment : undefined) ?? 'none',
      };
    });
  });

  protected readonly markerPoint = computed(() => {
    const marker = this.marker();
    return marker ? this.projection(marker) : null;
  });

  protected readonly upcomingPoints = computed(() =>
    this.upcoming()
      .map((p) => this.projection(p))
      .filter((p): p is [number, number] => p !== null),
  );

  protected onZoom(t: ZoomTransform): void {
    this.transform.set(t.toString());
    this.scale.set(t.k);
  }

  protected select(shape: Shape): void {
    if (shape.country) this.countrySelected.emit(shape.country);
  }

  constructor() {
    afterNextRender(() => {
      const behavior = zoom<SVGSVGElement, unknown>()
        // Work in viewBox units: without an explicit extent d3-zoom uses the rendered pixel size,
        // which would not match translateExtent below.
        .extent([
          [0, 0],
          [WIDTH, HEIGHT],
        ])
        .scaleExtent([1, 8])
        .translateExtent([
          [0, 0],
          [WIDTH, HEIGHT],
        ])
        .on('zoom', (event: { transform: ZoomTransform }) => this.onZoom(event.transform));
      select(this.svg().nativeElement).call(behavior);
    });
  }
}
