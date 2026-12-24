import { Component, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { familySize, traceFamily, type ContentBundle, type FamilyNode, type Step } from '@geosim/engine';
import { formatYearMonth } from '../shared/format';

/** How long the tree is worked on before the page gets a turn, in milliseconds. */
const SLICE = 25;
/** The decisions with the largest families are shown open. */
const OPEN = 2;

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

/** Which decision led to which in the player's world. */
@Component({
  selector: 'app-family-tree',
  imports: [NgTemplateOutlet],
  template: `
    @if (nodes(); as nodes) {
      @if (nodes.length) {
        <section class="family" [attr.aria-label]="'The family tree of your world'">
          @if (heading()) {
            <h2 id="family-title">The family tree of your world</h2>
          }
          <p>Which decision led to which. Under each stand the events that only your world had, and those of history that did not come.</p>
          @for (node of nodes; track node.eventId) {
            <details [open]="open().has(node.eventId)">
              <summary>{{ line(node) }} <span class="size">({{ size(node) }})</span></summary>
              <ng-container [ngTemplateOutlet]="below" [ngTemplateOutletContext]="{ $implicit: node }" />
            </details>
          }
        </section>
      } @else if (empty()) {
        <p class="family">{{ empty() }}</p>
      }
    } @else {
      <p class="family" role="status">Drawing the family tree of your world…</p>
    }

    <ng-template #below let-node>
      @if (past(node); as text) {
        <p class="never">{{ text }}</p>
      }
      @if (coming(node); as text) {
        <p class="never">{{ text }}</p>
      }
      @if (node.children.length) {
        <ul>
          @for (child of node.children; track child.eventId) {
            <li>
              {{ line(child) }}
              <ng-container [ngTemplateOutlet]="below" [ngTemplateOutletContext]="{ $implicit: child }" />
            </li>
          }
        </ul>
      }
    </ng-template>
  `,
})
export class FamilyTreeView {
  readonly content = input.required<ContentBundle>();
  readonly steps = input.required<Step[]>();
  /** The end of the phase, while the game goes on after it: what lies beyond may still change. */
  readonly until = input<string | null>(null);

  /** False where the surroundings already say what this is (a dialog). */
  readonly heading = input(true);
  /** What to say while there is no tree; by default nothing. */
  readonly empty = input('');

  /** Null while the tree is being drawn. */
  protected readonly nodes = signal<FamilyNode[] | null>(null);
  protected readonly open = signal<ReadonlySet<string>>(new Set());

  constructor() {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = () => clearTimeout(timer);
    inject(DestroyRef).onDestroy(stop);
    effect(() => {
      const work = traceFamily(this.content(), this.steps());
      stop();
      this.nodes.set(null);
      const slice = () => {
        const end = performance.now() + SLICE;
        do {
          const next = work.next();
          if (next.done) {
            const largest = [...next.value].sort((a, b) => familySize(b) - familySize(a)).slice(0, OPEN);
            this.open.set(new Set(largest.map((n) => n.eventId)));
            this.nodes.set(next.value);
            return;
          }
        } while (performance.now() < end);
        timer = setTimeout(slice);
      };
      timer = setTimeout(slice);
    });
  }

  protected line(node: FamilyNode): string {
    return `${formatYearMonth(node.date)}, ${node.title}${/[?!.]$/.test(node.title) ? '' : ':'} “${node.optionLabel}”`;
  }

  protected size(node: FamilyNode): string {
    const below = (n: FamilyNode): { came: number; never: number } =>
      n.children.map(below).reduce((sum, c) => ({ came: sum.came + 1 + c.came, never: sum.never + c.never }), { came: 0, never: n.prevented.length });
    const { came, never } = below(node);
    return [came ? `led to ${count(came, 'event')}` : '', never ? `ruled out ${count(never, 'event')} of history` : ''].filter(Boolean).join(', ');
  }

  /** What history had by now and this world did not. */
  protected past(node: FamilyNode): string {
    const until = this.until();
    return this.list('Did not come as in history', node, (date) => until === null || date <= until);
  }

  protected coming(node: FamilyNode): string {
    const until = this.until();
    return this.list('Will not come, as things stand', node, (date) => until !== null && date > until);
  }

  private list(label: string, node: FamilyNode, fits: (date: string) => boolean): string {
    const titles = node.prevented.filter((p) => fits(p.date)).map((p) => `${p.title} (${p.date.slice(0, 4)})`);
    return titles.length ? `${label}: ${titles.join(', ')}.` : '';
  }
}
