import { Component, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { familySize, traceFamily, type ContentBundle, type FamilyNode, type Step } from '@geosim/engine';
import { formatYearMonth } from '../shared/format';
import { t } from '../i18n/language';

/** How long the tree is worked on before the page gets a turn, in milliseconds. */
const SLICE = 25;
/** The decisions with the largest families are shown open. */
const OPEN = 2;

/** So many short texts are told at once. */
const FIRST = 4;

/** The short texts of some events of history, to be read one after the other: a paragraph each. */
export function passage(events: { inShort?: string; title: string; date: string }[]): string[] {
  return events.map((e) => e.inShort ?? `${e.title} (${e.date.slice(0, 4)}).`);
}

/** Which decision led to which in the player's world. */
@Component({
  selector: 'app-family-tree',
  imports: [NgTemplateOutlet],
  template: `
    @if (nodes(); as nodes) {
      @if (nodes.length) {
        <section class="family" [attr.aria-label]="t().dialogs.family">
          @if (heading()) {
            <h2 id="family-title">{{ t().dialogs.family }}</h2>
          }
          <p>{{ t().family.how }}</p>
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
      <p class="family" role="status">{{ t().family.drawing }}</p>
    }

    <ng-template #below let-node>
      @if (told(node); as history) {
        @if (history.first.length) {
          <div class="history"><span class="tag">{{ t().family.inHistory }}</span>
            @for (text of history.first; track $index) {
              <p>{{ text }}</p>
            }
          </div>
        }
        @if (history.rest.length) {
          <details class="more">
            <summary>{{ t().family.readOn(history.from, history.to) }}</summary>
            @for (text of history.rest; track $index) {
              <p class="history">{{ text }}</p>
            }
          </details>
        }
      }
      @if (coming(node); as next) {
        @if (next.length) {
        <details class="more">
          <summary>{{ t().family.ahead }}</summary>
          @for (text of next; track $index) {
            <p class="history">{{ text }}</p>
          }
        </details>
        }
      }
      @if (node.children.length) {
        <p class="history own"><span class="tag">{{ t().common.inYourWorld }}</span></p>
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
  protected readonly t = t;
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
    return t().family.line(formatYearMonth(node.date), node.title, /[?!.]$/.test(node.title), node.optionLabel);
  }

  protected size(node: FamilyNode): string {
    const below = (n: FamilyNode): { came: number; never: number } =>
      n.children.map(below).reduce((sum, c) => ({ came: sum.came + 1 + c.came, never: sum.never + c.never }), { came: 0, never: n.prevented.length });
    const { came, never } = below(node);
    return t().family.size(came, never);
  }

  /** What history did here and had by now, and this world did not: the beginning, and the rest to open. */
  protected told(node: FamilyNode): { first: string[]; rest: string[]; from: string; to: string } {
    const until = this.until();
    const events = node.prevented.filter((p) => until === null || p.date <= until);
    const shown = node.inShort ? FIRST - 1 : FIRST;
    // One event more does not deserve a line to open.
    const cut = events.length > shown + 1 ? shown : events.length;
    const rest = events.slice(cut);
    const years = rest.map((p) => p.date.slice(0, 4));
    return {
      first: passage([...(node.inShort ? [node] : []), ...events.slice(0, cut)]),
      rest: passage(rest),
      from: years[0] ?? '',
      to: years.at(-1) ?? '',
    };
  }

  /** While the game goes on: what history had after this phase. Closed at first, because it tells what is still to come. */
  protected coming(node: FamilyNode): string[] {
    const until = this.until();
    return until === null ? [] : passage(node.prevented.filter((p) => p.date > until));
  }
}
