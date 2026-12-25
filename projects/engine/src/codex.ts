import type { CodexEntry } from './types';

/** A piece of event text: plain, or a mention of an encyclopedia entry. */
export interface TextSegment {
  text: string;
  entryId?: string;
}

/**
 * Names an entry is linked from: its title, the title without a trailing "(…)", and its aliases. An alias that ends in "~" stands
 * for a word with any ending of up to three letters, for languages with cases: "Staljin~" is also "Staljina" and "Staljinom".
 */
export function codexLinkNames(entry: CodexEntry): string[] {
  const short = entry.title.replace(/\s*\([^)]*\)$/, '');
  return [...new Set([entry.title, short, ...(entry.aliases ?? [])])];
}

const WORD = /[\p{L}\p{N}]/u;
const ENDING = /\p{Ll}/u;

/**
 * Splits text into plain parts and links to encyclopedia entries. Only whole words match, the longest
 * name wins where names overlap, and each entry is linked at its first mention only.
 */
export function linkCodexTerms(text: string, entries: CodexEntry[]): TextSegment[] {
  const names = entries
    .flatMap((entry) => codexLinkNames(entry).map((name) => ({ name, id: entry.id })))
    .sort((a, b) => b.name.length - a.name.length);
  /** How much of the text at `at` is this name, as whole words; 0 if it is not there. */
  const length = (name: string, at: number): number => {
    const open = name.endsWith('~');
    const stem = open ? name.slice(0, -1) : name;
    if (!text.startsWith(stem, at)) return 0;
    let end = at + stem.length;
    while (open && end < at + stem.length + 3 && ENDING.test(text[end] ?? '')) end++;
    return WORD.test(text[end] ?? '') ? 0 : end - at;
  };
  const segments: TextSegment[] = [];
  const linked = new Set<string>();
  let plain = '';
  let i = 0;
  while (i < text.length) {
    const atWordStart = i === 0 || !WORD.test(text[i - 1]!);
    const match = atWordStart ? names.find(({ name }) => length(name, i) > 0) : undefined;
    const found = match ? text.slice(i, i + length(match.name, i)) : '';
    if (match && linked.has(match.id)) {
      // A later mention stays plain, and no shorter name inside it is linked either.
      plain += found;
      i += found.length;
    } else if (match) {
      if (plain) segments.push({ text: plain });
      segments.push({ text: found, entryId: match.id });
      linked.add(match.id);
      plain = '';
      i += found.length;
    } else {
      plain += text[i];
      i++;
    }
  }
  if (plain) segments.push({ text: plain });
  return segments;
}
