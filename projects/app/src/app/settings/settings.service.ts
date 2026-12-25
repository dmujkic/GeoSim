import { Injectable, effect, signal } from '@angular/core';
import type { Language } from '@geosim/engine';
import { LANGUAGES, language } from '../i18n/language';

export type TextSize = 'normal' | 'large' | 'larger';

export interface Settings {
  textSize: TextSize;
  /** Mark the historical option before the player chooses (spec §7.4; off by default). */
  showHistorical: boolean;
  language: Language;
}

export const TEXT_SIZES: { id: TextSize; css: string }[] = [
  { id: 'normal', css: '100%' },
  { id: 'large', css: '115%' },
  { id: 'larger', css: '130%' },
];

const KEY = 'geosim.settings';

function readSettings(): Settings {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    const r = (typeof parsed === 'object' && parsed !== null ? parsed : {}) as Record<string, unknown>;
    const textSize = TEXT_SIZES.find((s) => s.id === r['textSize'])?.id ?? 'normal';
    return { textSize, showHistorical: r['showHistorical'] === true, language: LANGUAGES.find((l) => l.id === r['language'])?.id ?? 'en' };
  } catch {
    return { textSize: 'normal', showHistorical: false, language: 'en' };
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
    language.set(this.settings().language);
    effect(() => (document.documentElement.lang = language()));
    effect(() => {
      const size = TEXT_SIZES.find((s) => s.id === this.settings().textSize) ?? TEXT_SIZES[0];
      document.documentElement.style.setProperty('--text-size', size?.css ?? '100%');
    });
  }

  update(patch: Partial<Settings>): void {
    const next = { ...this._settings(), ...patch };
    this._settings.set(next);
    language.set(next.language);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Storage refused: the setting still applies for this visit.
    }
  }
}
