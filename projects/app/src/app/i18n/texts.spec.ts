import { formatYearMonth, inYearMonth } from '../shared/format';
import { en } from './en';
import { counted, hr } from './hr';
import { language } from './language';

describe('the languages of the app', () => {
  afterEach(() => language.set('en'));

  it('says months as each language does', () => {
    expect([formatYearMonth('1948-06'), inYearMonth('1948-06')]).toEqual(['June 1948', 'June 1948']);
    language.set('hr');
    expect([formatYearMonth('1948-06'), inYearMonth('1948-06')]).toEqual(['lipanj 1948.', 'lipnju 1948.']);
  });

  it('counts in Croatian', () => {
    const say = (n: number) => counted(n, 'odluka', 'odluke', 'odluka');
    expect([1, 2, 5, 11, 12, 21, 22, 112].map(say)).toEqual(['1 odluka', '2 odluke', '5 odluka', '11 odluka', '12 odluka', '21 odluka', '22 odluke', '112 odluka']);
  });

  it('leaves nothing of the app in English', () => {
    // Words that are the same in both, or empty in English on purpose.
    const same = new Set<string>([]);
    const compare = (a: unknown, b: unknown, path: string): string[] => {
      if (typeof a === 'string') return a !== '' && a === b && !same.has(path) ? [path] : [];
      if (typeof a === 'object' && a !== null) return Object.entries(a).flatMap(([k, v]) => compare(v, (b as Record<string, unknown>)[k], `${path}.${k}`));
      return [];
    };
    expect(compare(en, hr, '')).toEqual(['.event.decide.1']);
  });
});
