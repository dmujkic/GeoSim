import { Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, output, signal, viewChild } from '@angular/core';
import type { Alignment, CountryInfo, MapSign, MapUnit, WorldState } from '@geosim/engine';
import { geoEqualEarth, geoPath } from 'd3-geo';
import { select } from 'd3-selection';
import { zoom, zoomIdentity, zoomTransform, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';
import { countryForUnit, unitLabel, unitName, unitsAt, type MapUnitFeature } from './map-data';
import { t } from '../i18n/language';

const WIDTH = 960;
const HEIGHT = 500;
const LOCATOR_ZOOM = 4;
/** Closest the map comes by itself, the room it leaves around what it shows, and how long the way there takes. */
const SHOW_ZOOM = 2.7;
const SHOW_ROOM = 90;
const SHOW_MS = 900;
const PHONE = '(max-width: 700px)';
const matches = (query: string) => typeof matchMedia === 'function' && matchMedia(query).matches;

interface Shape {
  key: string;
  d: string;
  label: string;
  bloc: Alignment | 'none';
  /** The side it stood on before, while the map shows that it has changed. */
  was?: Alignment;
  changed: boolean;
  country?: string;
}

@Component({
  selector: 'app-world-map',
  template: `
    <figure class="map" [class.locator]="locator()">
      <svg #svg [attr.viewBox]="viewBox()" role="img" [attr.aria-label]="label()">
        @if (!locator()) {
        <!-- A locator is only shown over the main map and uses its patterns, so their ids stay unique. -->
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
        }
        <g [attr.transform]="transform()">
          <path class="sphere" [attr.d]="spherePath"></path>
          @for (shape of shapes(); track shape.key) {
            <path
              [attr.class]="'unit bloc-' + shape.bloc + (shape.country && !locator() ? ' has-country' : '') + (shape.changed ? ' changed' : '')"
              [attr.d]="shape.d"
              (mouseenter)="hovered.set(shape.label)"
              (mouseleave)="hovered.set(null)"
              (click)="select(shape)"
            >
              <title>{{ shape.label }}</title>
            </path>
          }
          @for (shape of shapes(); track shape.key) {
            @if (shape.was) {
              <path [attr.class]="'was bloc-' + shape.was" [attr.d]="shape.d"></path>
            }
          }
          @for (sign of signPoints(); track sign.id) {
            <g [attr.class]="'sign sign-' + sign.kind" [attr.transform]="sign.transform">
              <title>{{ sign.text }}</title>
              @if (sign.kind === 'war') {
                <circle r="7"></circle>
                <path d="M-3.2,-3.2L3.2,3.2M3.2,-3.2L-3.2,3.2"></path>
              } @else {
                <path class="plate" d="M0,-7.5L7.5,6H-7.5Z"></path>
                <path d="M0,-3V1.6M0,3.6V4"></path>
              }
            </g>
          }
          @for (point of upcomingPoints(); track $index) {
            <circle class="upcoming-marker" [attr.cx]="point[0]" [attr.cy]="point[1]" [attr.r]="(3.5 * pixel()) / scale()"></circle>
          }
          @if (markerPoint(); as point) {
            <circle class="crisis-marker" [attr.cx]="point[0]" [attr.cy]="point[1]" [attr.r]="(6 * pixel()) / scale()"></circle>
          }
        </g>
      </svg>
      @if (!locator()) {
      <figcaption class="map-caption">
        <span class="legend">
          <i class="swatch bloc-west"></i>{{ t().blocs.west }} <i class="swatch bloc-east"></i>{{ t().blocs.east }} <i class="swatch bloc-nonaligned"></i>{{ t().blocs.nonaligned }}
          <i class="swatch bloc-none"></i>{{ t().map.other }}
          @if (has('war')) {
            <svg class="legend-sign sign sign-war" viewBox="-8 -8 16 16" aria-hidden="true"><circle r="7"></circle><path d="M-3.2,-3.2L3.2,3.2M3.2,-3.2L-3.2,3.2"></path></svg>{{ t().map.war }}
          }
          @if (has('trouble')) {
            <svg class="legend-sign sign sign-trouble" viewBox="-8 -8 16 16" aria-hidden="true"><path class="plate" d="M0,-7.5L7.5,6H-7.5Z"></path><path d="M0,-3V1.6M0,3.6V4"></path></svg>{{ t().map.trouble }}
          }
        </span>
        <span class="hover-name">{{ hovered() ?? '' }}</span>
      </figcaption>
      }
    </figure>
  `,
})
export class WorldMap {
  protected readonly t = t;
  readonly units = input.required<MapUnitFeature[]>();
  readonly world = input.required<WorldState>();
  readonly mapUnits = input<MapUnit[]>([]);
  readonly countries = input<CountryInfo[]>([]);
  /** Names on the map in the language of the content, by those of the map data; none for English. */
  readonly placeNames = input<Record<string, string>>({});
  readonly marker = input<[number, number] | null>(null);
  readonly upcoming = input<[number, number][]>([]);
  /** A small still map of the area around the marker, without zoom, legend or clicks (the full-screen event view, spec §7.4). */
  readonly locator = input(false);
  /** Wars and countries in trouble. */
  readonly signs = input<MapSign[]>([]);
  /** The world before the last change: countries that have changed sides since fade from one colour to the other. */
  readonly previous = input<WorldState | null>(null);
  /** Countries to outline, because something about them has just changed. */
  readonly changed = input<string[]>([]);
  /** Places the map should move to by itself; it goes back when there are none. */
  readonly show = input<[number, number][]>([]);
  readonly countrySelected = output<string>();

  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('svg');
  private readonly projection = geoEqualEarth().fitSize([WIDTH, HEIGHT], { type: 'Sphere' });
  private readonly path = geoPath(this.projection);

  /** Map units per screen pixel where the map is drawn small, so its markers do not shrink with it. */
  protected readonly pixel = signal(1);
  /** The whole world, or for a locator the part around the marker, kept inside the map. */
  protected readonly viewBox = computed(() => {
    const point = this.locator() ? this.markerPoint() : null;
    if (!point) return `0 0 ${WIDTH} ${HEIGHT}`;
    const w = WIDTH / LOCATOR_ZOOM;
    const h = HEIGHT / LOCATOR_ZOOM;
    const x = Math.min(Math.max(point[0] - w / 2, 0), WIDTH - w);
    const y = Math.min(Math.max(point[1] - h / 2, 0), HEIGHT - h);
    return [x, y, w, h].map((v) => Math.round(v * 10) / 10).join(' ');
  });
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
    const previous = this.previous();
    const changed = new Set(this.changed());
    const names = this.placeNames();
    return unitsAt(this.units(), world.date, this.mapUnits(), world.flags).map((unit) => {
      const country = countryForUnit(unit.properties.gwcode, world.date, this.mapUnits(), world.flags);
      const countryName = country ? this.countries().find((c) => c.id === country)?.name : undefined;
      const unitOf = unitName(unit.properties.gwcode, world.date, this.mapUnits(), world.flags) ?? unit.properties.name;
      const now = country ? world.countries[country]?.alignment : undefined;
      const before = country ? previous?.countries[country]?.alignment : undefined;
      return {
        key: `${unit.properties.gwcode}-${unit.properties.from}`,
        d: this.pathOf(unit),
        label: unitLabel(names[unitOf] ?? unitOf, countryName),
        country,
        bloc: now ?? 'none',
        ...(before !== undefined && now !== undefined && before !== now ? { was: before } : {}),
        changed: country !== undefined && changed.has(country),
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

  protected readonly signPoints = computed(() => {
    const size = this.pixel() / this.scale();
    return this.signs().flatMap((sign) => {
      const p = this.projection(sign.point);
      // A little aside, so that the crisis marker does not cover it, nor one sign another at the same place.
      const aside = (sign.kind === 'war' ? -10 : 10) * size;
      return p ? [{ ...sign, transform: `translate(${p[0] + aside},${p[1] - 10 * size}) scale(${size})` }] : [];
    });
  });

  protected has(kind: MapSign['kind']): boolean {
    return this.signs().some((s) => s.kind === kind);
  }

  /** What the picture says, for those who do not see it. */
  protected readonly label = computed(() => (this.locator() ? t().map.locator : [t().map.label, ...this.signs().map((s) => s.text)].join('. ')));

  private behavior: ZoomBehavior<SVGSVGElement, unknown> | null = null;
  /** Where the player had the map before it moved by itself; null while it has not, or once the player has moved it again. */
  private home: ZoomTransform | null = null;
  private frame = 0;

  /** The view that has all of these places in it, or null where they lie too far apart to come closer. */
  private viewOf(places: [number, number][]): ZoomTransform | null {
    const points = places.map((p) => this.projection(p)).filter((p): p is [number, number] => p !== null);
    if (!points.length) return null;
    const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const k = Math.min(SHOW_ZOOM, WIDTH / (right - left + 2 * SHOW_ROOM), HEIGHT / (bottom - top + 2 * SHOW_ROOM));
    if (k < 1.3) return null;
    // On a phone the panel covers the lower half of the map: what matters goes into the upper one.
    const middle = matches(PHONE) ? 0.24 : 0.5;
    const x = Math.min(0, Math.max(WIDTH - WIDTH * k, WIDTH / 2 - (k * (left + right)) / 2));
    const y = Math.min(0, Math.max(HEIGHT - HEIGHT * k, HEIGHT * middle - (k * (top + bottom)) / 2));
    return zoomIdentity.translate(x, y).scale(k);
  }

  private moveTo(target: ZoomTransform, arrived?: () => void): void {
    const behavior = this.behavior;
    if (!behavior) return;
    cancelAnimationFrame(this.frame);
    const svg = select(this.svg().nativeElement);
    const from = zoomTransform(this.svg().nativeElement);
    const still = matches('(prefers-reduced-motion: reduce)');
    const start = performance.now();
    const step = (now: number) => {
      const t = still ? 1 : Math.min(1, (now - start) / SHOW_MS);
      const e = t * t * (3 - 2 * t);
      const mix = (a: number, b: number) => a + (b - a) * e;
      svg.call(behavior.transform, zoomIdentity.translate(mix(from.x, target.x), mix(from.y, target.y)).scale(mix(from.k, target.k)));
      if (t < 1) this.frame = requestAnimationFrame(step);
      else arrived?.();
    };
    if (still) step(start);
    else this.frame = requestAnimationFrame(step);
  }

  protected onZoom(t: ZoomTransform): void {
    this.transform.set(t.toString());
    this.scale.set(t.k);
  }

  protected select(shape: Shape): void {
    if (shape.country && !this.locator()) this.countrySelected.emit(shape.country);
  }

  constructor() {
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => cancelAnimationFrame(this.frame));
    effect(() => {
      const target = this.viewOf(this.show());
      if (target) {
        if (this.behavior) this.home ??= zoomTransform(this.svg().nativeElement);
        this.moveTo(target);
      } else if (this.home) {
        // Only once it is there again, home is forgotten: the next decision may come while it is still on its way.
        this.moveTo(this.home, () => (this.home = null));
      }
    });
    afterNextRender(() => {
      const svg = this.svg().nativeElement;
      const measure = () => {
        if (!svg.clientWidth) return;
        const perPixel = (this.locator() ? WIDTH / LOCATOR_ZOOM : WIDTH) / svg.clientWidth;
        this.pixel.set(this.locator() ? perPixel : Math.max(1, perPixel));
      };
      measure();
      if (typeof ResizeObserver !== 'undefined') {
        const observer = new ResizeObserver(measure);
        observer.observe(svg);
        destroyRef.onDestroy(() => observer.disconnect());
      }
      if (this.locator()) return;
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
        .on('zoom', (event: { transform: ZoomTransform; sourceEvent: unknown }) => {
          if (event.sourceEvent) {
            // The player has taken the map in hand: it stays where they put it.
            cancelAnimationFrame(this.frame);
            this.home = null;
          }
          this.onZoom(event.transform);
        });
      this.behavior = behavior;
      select(this.svg().nativeElement).call(behavior);
    });
  }
}
