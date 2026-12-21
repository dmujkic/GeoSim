import { Injectable, Injector, afterNextRender, computed, inject, signal } from '@angular/core';

export type DialogRequest = { kind: 'settings' } | { kind: 'about' } | { kind: 'restore' } | { kind: 'codex'; entryId: string | null } | { kind: 'countries' } | { kind: 'country'; countryId: string } | { kind: 'notice'; title: string; message: string };

/** Which dialog is open. Only one at a time; opening another replaces it. */
@Injectable({ providedIn: 'root' })
export class DialogService {
  private readonly injector = inject(Injector);
  private readonly _current = signal<DialogRequest | null>(null);
  private opener: HTMLElement | null = null;

  readonly current = this._current.asReadonly();
  readonly isOpen = computed(() => this._current() !== null);

  open(request: DialogRequest): void {
    if (!this._current()) this.opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this._current.set(request);
  }

  /** Closes the dialog and, once the page is no longer inert, gives focus back to what opened it. */
  close(): void {
    if (!this._current()) return;
    this._current.set(null);
    const opener = this.opener;
    this.opener = null;
    afterNextRender(() => {
      if (opener?.isConnected) opener.focus();
    }, { injector: this.injector });
  }
}
