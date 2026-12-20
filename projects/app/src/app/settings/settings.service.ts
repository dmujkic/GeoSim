import { Injectable, effect, signal } from '@angular/core';

export type TextSize = 'normal' | 'large' | 'larger';

export interface Settings {
  textSize: TextSize;
  /** Mark the historical option before the player chooses (spec §7.4; off by default). */
  showHistorical: boolean;
}

export const TEXT_SIZES: { id: TextSize; label: string; css: string }[] = [
  { id: 'normal', label: 'Normal', css: '100%' },
  { id: 'large', label: 'Large', css: '115%' },
  { id: 'larger', label: 'Larger', css: '130%' },
];

const KEY = 'geosim.settings';

function readSettings(): Settings {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    const r = (typeof parsed === 'object' && parsed !== null ? parsed : {}) as Record<string, unknown>;
    const textSize = TEXT_SIZES.find((s) => s.id === r['textSize'])?.id ?? 'normal';
    return { textSize, showHistorical: r['showHistorical'] === true };
  } catch {
    return { textSize: 'normal', showHistorical: false };
  }
}

function canStore(): boolean {
  try {
    localStorage.setItem('geosim.probe', '1');
    localStorage.removeItem('geosim.probe');
    return true;
  } catch {
    return false;
  }
}

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly _settings = signal<Settings>(readSettings());
  readonly settings = this._settings.asReadonly();
  /** False when the browser refuses localStorage: settings then last for this visit only. */
  readonly persistent = canStore();

  constructor() {
    effect(() => {
      const size = TEXT_SIZES.find((s) => s.id === this.settings().textSize) ?? TEXT_SIZES[0];
      document.documentElement.style.setProperty('--text-size', size?.css ?? '100%');
    });
  }

  update(patch: Partial<Settings>): void {
    const next = { ...this._settings(), ...patch };
    this._settings.set(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Storage refused: the setting still applies for this visit.
    }
  }
}
