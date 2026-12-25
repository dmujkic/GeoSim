import { signal } from '@angular/core';
import type { Language } from '@geosim/engine';
import { en, type Texts } from './en';
import { hr } from './hr';

/** The languages a player can choose, each under its own name. */
export const LANGUAGES: { id: Language; name: string }[] = [
  { id: 'en', name: 'English' },
  { id: 'hr', name: 'Hrvatski' },
];

const TEXTS: Record<Language, Texts> = { en, hr };

/** The language of the app; set by the settings. */
export const language = signal<Language>('en');

/** The app's words in the present language. Read in a template or a `computed`, it follows a change. */
export const t = (): Texts => TEXTS[language()];
