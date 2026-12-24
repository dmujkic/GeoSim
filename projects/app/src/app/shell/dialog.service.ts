import { DOCUMENT, DestroyRef, Injectable, Injector, afterNextRender, computed, inject, signal } from '@angular/core';
import type { TimelineImport } from '../saves/save.service';

export type DialogRequest = { kind: 'settings' } | { kind: 'about' } | { kind: 'restore' } | { kind: 'codex'; entryId: string | null } | { kind: 'countries' } | { kind: 'family' } | { kind: 'country'; countryId: string } | { kind: 'notice'; title: string; message: string } | { kind: 'import'; pending: TimelineImport };

/** Which dialog is open. Only one at a time; opening another replaces it. */
@Injectable({ providedIn: 'root' })
export class DialogService {
  private readonly injector = inject(Injector);
  private readonly _current = signal<DialogRequest | null>(null);
  private readonly document = inject(DOCUMENT);
  private opener: HTMLElement | null = null;
  /** The control last pressed with the pointer: Safari and Firefox on a Mac do not focus a clicked button. */
  private pressed: HTMLElement | null = null;

  readonly current = this._current.asReadonly();
  readonly isOpen = computed(() => this._current() !== null);

  constructor() {
    const onPointer = (e: Event) => {
      this.pressed = e.target instanceof Element ? e.target.closest<HTMLElement>('button, a[href], [tabindex]') : null;
    };
    const onKey = () => {
      this.pressed = null;
    };
    this.document.addEventListener('pointerdown', onPointer, true);
    this.document.addEventListener('keydown', onKey, true);
    inject(DestroyRef).onDestroy(() => {
      this.document.removeEventListener('pointerdown', onPointer, true);
      this.document.removeEventListener('keydown', onKey, true);
    });
  }

  open(request: DialogRequest): void {
    if (!this._current()) {
      const active = this.document.activeElement;
      this.opener = active instanceof HTMLElement && active !== this.document.body ? active : this.pressed;
    }
    this._current.set(request);
  }

  /** Closes the dialog and, once the page is no longer inert, gives focus back to what opened it. */
  close(): void {
    if (!this._current()) return;
    this._current.set(null);
    const opener = this.opener;
    this.opener = null;
    afterNextRender(() => {
      // Something without focus of its own opened it (a country on the map): go to the page's current heading.
      const target = opener?.isConnected ? opener : this.document.querySelector<HTMLElement>('.app-body :is(h1, h2)[tabindex="-1"]');
      target?.focus();
    }, { injector: this.injector });
  }
}
