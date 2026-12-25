import { afterNextRender, afterRenderEffect, Component, computed, effect, ElementRef, inject, Injector, input, linkedSignal, output, untracked, viewChild, viewChildren } from '@angular/core';
import { optionAvailable, shownOptions, worldNotes, type CodexEntry, type CountryInfo, type Earlier, type EventDef, type OptionDef, type WorldState } from '@geosim/engine';
import { LinkedText } from '../shared/linked-text';
import { focusFromTop, showFromTop, trapTab } from '../shared/focus';
import { formatYearMonth } from '../shared/format';
import { reportErrorUrl } from '../shared/report-url';
import { DialogService } from '../shell/dialog.service';
import { t } from '../i18n/language';

const FORM_FIELDS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

function inFormField(el: HTMLElement | null): boolean {
  return el !== null && (FORM_FIELDS.has(el.tagName) || el.isContentEditable);
}

function onButtonOrLink(el: HTMLElement | null): boolean {
  if (el === null) return false;
  const role = el.getAttribute('role');
  return el.tagName === 'BUTTON' || el.tagName === 'A' || role === 'button' || role === 'link';
}

@Component({
  selector: 'app-event-window',
  imports: [LinkedText],
  host: { '(document:keydown)': 'onKey($event)' },
  template: `
    <section
      class="event-window"
      [class.expanded]="expanded()"
      [attr.role]="expanded() ? 'dialog' : 'region'"
      [attr.aria-modal]="expanded() ? 'true' : null"
      aria-labelledby="event-title"
    >
      <header class="ew-head">
        <div>
          @if (isDraft()) {
            <span class="badge-draft">{{ t().event.draft }}</span>
          }
          <h2 id="event-title" tabindex="-1" #title>{{ event().title }}</h2>
          @if (deciderName(); as name) {
            <p class="decider">{{ t().event.decideAs }} <strong>{{ name }}</strong></p>
          }
        </div>
        <button type="button" class="icon-btn" #toggleBtn (click)="toggle()" [attr.aria-expanded]="expanded()" [attr.aria-label]="expanded() ? t().event.back : t().event.readFull">
          {{ expanded() ? '⤡' : '⤢' }}
        </button>
      </header>

      @if (meanwhile().length) {
        <p class="meanwhile"><span class="tag">{{ t().event.meanwhile }}</span> {{ meanwhile().slice(0, 5).join(' ') }}{{ meanwhile().length > 5 ? ' ' + t().event.moreChanges(meanwhile().length - 5) : '' }}</p>
      }
      <p class="summary">{{ event().summary }}</p>
      @if (event().because; as cause) {
        <p class="world-note because"><span class="tag">{{ t().event.becauseTag(causeBy() !== null) }}</span> {{ t().event.because(cause.date.slice(0, 4), causeBy(), cause.optionLabel, cause.eventTitle) }}</p>
      }
      @for (note of notes(); track $index) {
        <p class="world-note"><span class="tag">{{ t().common.inYourWorld }}</span> <app-linked-text [text]="note" [entries]="codex()" (open)="openCodex.emit($event)" /></p>
      }
      @if (earlier().length) {
        <details class="earlier" [open]="expanded()">
          <summary>{{ t().event.earlier }}</summary>
          @for (e of earlier(); track e.eventId) {
            @if (e.inShort; as text) {
              <p><app-linked-text [text]="text" [entries]="codex()" (open)="openCodex.emit($event)" /></p>
            } @else {
              <p><span class="tag">{{ t().common.inYourWorld }}</span> {{ t().event.earlierDecision(month(e.date), e.title, endsSentence(e.title), e.decision ?? '') }}</p>
            }
          }
        </details>
      }
      @if (codexLinks().length) {
        <p class="codex-links">
          {{ t().event.inCodex }}
          @for (entry of codexLinks(); track entry.id) {
            <button type="button" class="link-btn" (click)="openCodex.emit(entry.id)">{{ entry.title }}</button>
          }
        </p>
      }

      @if (expanded()) {
        <ng-content select="[data-locator]" />
        @if (event().context; as context) {
          <h3>{{ t().common.whyNow }}</h3>
          <p><app-linked-text [text]="context.whyNow" [entries]="codex()" (open)="openCodex.emit($event)" /></p>
          <h3>{{ t().event.people }}</h3>
          <p><app-linked-text [text]="context.actors.join(' · ')" [entries]="codex()" (open)="openCodex.emit($event)" /></p>
          @if (context.background; as background) {
            <h3>{{ t().common.background }}</h3>
            <p><app-linked-text [text]="background" [entries]="codex()" (open)="openCodex.emit($event)" /></p>
          }
        }
        <h3>{{ t().event.options }}</h3>
      }

      @if (hintsGiveAway()) {
        <p class="note only-one">{{ t().event.onlyOne }}</p>
      }
      <ol class="options">
        @for (option of options(); track option.id; let i = $index) {
          <li>
            <button type="button" class="option" #optionBtn [disabled]="!isOpen(option)" [attr.aria-describedby]="isOpen(option) ? null : 'closed-' + option.id" (click)="ask(option, i)">
              <span class="key">{{ i + 1 }}</span>
              <span class="label">{{ option.label }}</span>
              @if (revealed() && option.historical) {
                <span class="historical">{{ t().event.historical }}</span>
              } @else if (option.plausibility === 'speculative' && !hintsGiveAway()) {
                <span class="speculative">{{ t().event.whatIf }}</span>
              }
            </button>
            @if (!isOpen(option)) {
              <p class="closed" [id]="'closed-' + option.id">{{ t().event.closed }} {{ option.unavailableNote }}</p>
            }
            <p class="option-desc"><app-linked-text [text]="option.description" [entries]="codex()" (open)="openCodex.emit($event)" /></p>
            @if (expanded()) {
              @if (!hintsGiveAway() && option.proposedBy; as proposedBy) {
                <p class="proposed">{{ t().event.proposedBy }} <app-linked-text [text]="proposedBy" [entries]="codex()" (open)="openCodex.emit($event)" /></p>
              }
              @if (!hintsGiveAway() && option.plausibilityNote; as note) {
                <p class="note"><app-linked-text [text]="note" [entries]="codex()" (open)="openCodex.emit($event)" /></p>
              }
            }
          </li>
        }
      </ol>
      @if (canPeek()) {
        <button type="button" class="link-btn peek" (click)="peek()">{{ t().event.peek }}</button>
      }

      @if (expanded()) {
        @if (event().sources.length) {
          <h3>{{ t().common.sources }}</h3>
          <ul class="sources">
            @for (source of event().sources; track source.citation) {
              <li>
                @if (source.url) {
                  <a [href]="source.url" target="_blank" rel="noopener">{{ source.citation }}</a>
                } @else {
                  {{ source.citation }}
                }
              </li>
            }
          </ul>
        }
        <p><a class="report-error" [href]="reportUrl()" target="_blank" rel="noopener">{{ t().common.reportError }}</a></p>
      } @else {
        <button type="button" class="link-btn read-more" (click)="toggle()">{{ t().event.readFull }} ⤢</button>
      }

      @if (pending(); as option) {
        <div class="confirm" role="alertdialog" [attr.aria-modal]="expanded() ? 'true' : null" aria-labelledby="confirm-title" aria-describedby="confirm-hint">
          <p id="confirm-title">{{ t().event.decide[0] }}<strong>{{ option.label }}</strong>{{ t().event.decide[1] }}</p>
          <p id="confirm-hint" class="hint">{{ t().event.noUndo }}</p>
          <div class="confirm-actions">
            <button type="button" class="primary" #confirmBtn (click)="confirm()">{{ t().event.confirm }}</button>
            <button type="button" class="secondary" (click)="cancel()">{{ t().common.cancel }}</button>
          </div>
        </div>
      }
    </section>
  `,
})
export class EventWindow {
  protected readonly t = t;
  readonly event = input.required<EventDef>();
  /** The world as the decision is made; decides which options are open. */
  readonly world = input<WorldState | null>(null);
  readonly countries = input<CountryInfo[]>([]);
  protected readonly codexLinks = computed(() => {
    const entries = this.codex();
    return (this.event().codexLinks ?? []).map((id) => entries.find((e) => e.id === id)).filter((e): e is CodexEntry => e !== undefined);
  });
  readonly codex = input<CodexEntry[]>([]);
  readonly openCodex = output<string>();
  /** What has happened in the world since the last decision, in sentences. */
  readonly meanwhile = input<string[]>([]);
  readonly showHistorical = input(false);
  /** The country whose decision led here, when it was not the player's own. */
  readonly causeBy = input<string | null>(null);
  /** What led to this event. */
  readonly earlier = input<Earlier[]>([]);
  protected readonly month = formatYearMonth;
  protected readonly endsSentence = (text: string) => /[?!.]$/.test(text);
  readonly contentVersion = input('');
  readonly chose = output<string>();
  readonly expandedChange = output<boolean>();

  protected readonly reportUrl = computed(() => reportErrorUrl(this.contentVersion(), this.event()));
  protected readonly expanded = linkedSignal<EventDef, boolean>({ source: this.event, computation: () => false });
  protected readonly pending = linkedSignal<EventDef, OptionDef | null>({ source: this.event, computation: () => null });
  /** The player asked to see the historical option for this event only; resets with each new event. */
  private readonly peeked = linkedSignal<EventDef, boolean>({ source: this.event, computation: () => false });
  protected readonly revealed = computed(() => this.showHistorical() || this.peeked());
  /** Only one option was really debated, so "What if", "Proposed by" and the notes would point at history's choice. */
  protected readonly hintsGiveAway = computed(() => {
    const { options } = this.event();
    return !this.revealed() && options.length > 1 && options.some((o) => o.historical) && options.filter((o) => o.plausibility === 'real').length === 1;
  });
  /** Mixed, so that the place of an option does not tell what history chose. */
  protected readonly options = computed(() => shownOptions(this.event()));
  protected readonly canPeek = computed(() => !this.revealed() && this.event().options.some((o) => o.historical));

  private readonly title = viewChild.required<ElementRef<HTMLElement>>('title');
  private readonly toggleBtn = viewChild.required<ElementRef<HTMLElement>>('toggleBtn');
  private readonly optionBtns = viewChildren<ElementRef<HTMLElement>>('optionBtn');
  private readonly confirmBtn = viewChild<ElementRef<HTMLElement>>('confirmBtn');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly dialogs = inject(DialogService);
  private readonly injector = inject(Injector);
  private pendingIndex = -1;
  private reportedExpanded = false;

  constructor() {
    effect(() => {
      const expanded = this.expanded();
      if (expanded === this.reportedExpanded) return;
      this.reportedExpanded = expanded;
      this.expandedChange.emit(expanded);
    });
    afterRenderEffect(() => this.confirmBtn()?.nativeElement.focus());
    // Each new event moves focus to its title, unless the player is busy elsewhere on the page.
    afterRenderEffect(() => {
      this.event();
      untracked(() => {
        const active = document.activeElement;
        if (active === null || active === document.body || this.host.nativeElement.contains(active)) focusFromTop(this.title().nativeElement);
        else showFromTop(this.host.nativeElement);
      });
    });
  }

  protected readonly deciderName = computed(() => {
    const id = this.event().decider;
    return id ? (this.countries().find((c) => c.id === id)?.name ?? id) : null;
  });
  protected readonly isDraft = computed(() => this.event().review.status === 'draft');

  protected toggle(): void {
    this.setExpanded(!this.expanded());
  }

  private setExpanded(value: boolean): void {
    this.expanded.set(value);
    (value ? this.title() : this.toggleBtn()).nativeElement.focus();
  }

  protected peek(): void {
    this.peeked.set(true);
    // The peek button disappears, so move focus to the option that is now marked.
    const index = this.options().findIndex((o) => o.historical);
    afterNextRender(() => this.optionBtns()[index]?.nativeElement.focus(), { injector: this.injector });
  }

  /** The event's "In your world" lines that apply in the world as the decision is made. */
  protected readonly notes = computed(() => {
    const world = this.world();
    return world === null ? [] : worldNotes(world, this.event());
  });

  protected isOpen(option: OptionDef): boolean {
    const world = this.world();
    return world === null || optionAvailable(world, option);
  }

  protected ask(option: OptionDef, index: number): void {
    if (!this.isOpen(option)) return;
    this.pendingIndex = index;
    this.pending.set(option);
    // Already confirming another option: the Confirm button stays rendered, so refocus it here.
    this.confirmBtn()?.nativeElement.focus();
  }

  protected cancel(): void {
    this.pending.set(null);
    this.optionBtns()[this.pendingIndex]?.nativeElement.focus();
  }

  protected confirm(): void {
    const option = this.pending();
    if (!option) return;
    this.pending.set(null);
    this.chose.emit(option.id);
  }

  protected onKey(e: KeyboardEvent): void {
    if (this.dialogs.isOpen()) return;
    if (this.expanded()) trapTab(this.host.nativeElement.querySelector<HTMLElement>(this.pending() ? '.confirm' : '.event-window')!, e);
    if (e.defaultPrevented || e.isComposing || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target instanceof HTMLElement ? e.target : null;
    if (e.key === 'Escape') {
      if (this.pending()) this.cancel();
      else if (this.expanded()) this.setExpanded(false);
      return;
    }
    if (inFormField(target)) return;
    const native = onButtonOrLink(target);
    if (this.pending()) {
      if (e.key === ' ' && !native) e.preventDefault();
      else if (e.key === 'Enter' && !native) {
        e.preventDefault();
        this.confirm();
      }
      return;
    }
    if (e.key === ' ') {
      if (native) return;
      e.preventDefault();
      this.toggle();
      return;
    }
    const n = Number(e.key);
    const option = Number.isInteger(n) && n >= 1 ? this.options()[n - 1] : undefined;
    if (option) this.ask(option, n - 1);
  }
}
