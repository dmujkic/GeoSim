import type { CodexEntry } from './types';

/** A piece of event text: plain, or a mention of an encyclopedia entry. */
export interface TextSegment {
  text: string;
  entryId?: string;
}

/** Names an entry is linked from: its title, the title without a trailing "(…)", and its aliases. */
export function codexLinkNames(entry: CodexEntry): string[] {
  const short = entry.title.replace(/\s*\([^)]*\)$/, '');
  return [...new Set([entry.title, short, ...(entry.aliases ?? [])])];
}

const WORD = /[\p{L}\p{N}]/u;

/**
 * Splits text into plain parts and links to encyclopedia entries. Only whole words match, the longest
 * name wins where names overlap, and each entry is linked at its first mention only.
 */
export function linkCodexTerms(text: string, entries: CodexEntry[]): TextSegment[] {
  const names = entries
    .flatMap((entry) => codexLinkNames(entry).map((name) => ({ name, id: entry.id })))
    .sort((a, b) => b.name.length - a.name.length);
  const segments: TextSegment[] = [];
  const linked = new Set<string>();
  let plain = '';
  let i = 0;
  while (i < text.length) {
    const atWordStart = i === 0 || !WORD.test(text[i - 1]!);
    const match = atWordStart ? names.find(({ name }) => text.startsWith(name, i) && !WORD.test(text[i + name.length] ?? '')) : undefined;
    if (match && linked.has(match.id)) {
      // A later mention stays plain, and no shorter name inside it is linked either.
      plain += match.name;
      i += match.name.length;
    } else if (match) {
      if (plain) segments.push({ text: plain });
      segments.push({ text: match.name, entryId: match.id });
      linked.add(match.id);
      plain = '';
      i += match.name.length;
    } else {
      plain += text[i];
      i++;
    }
  }
  if (plain) segments.push({ text: plain });
  return segments;
}
