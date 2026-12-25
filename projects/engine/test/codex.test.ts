import { describe, it, expect } from 'vitest';
import { codexLinkNames, linkCodexTerms, type CodexEntry } from '../src';

const entries: CodexEntry[] = [
  { id: 'harry_truman', title: 'Harry S. Truman', kind: 'person', body: '.', aliases: ['Truman'] },
  { id: 'truman_doctrine', title: 'Truman Doctrine', kind: 'term', body: '.' },
  { id: 'scap', title: 'Supreme Commander for the Allied Powers (SCAP)', kind: 'organization', body: '.', aliases: ['SCAP'] },
  { id: 'ho', title: 'Hồ Chí Minh', kind: 'person', body: '.' },
];

describe('codexLinkNames', () => {
  it('uses the title, the title without a trailing parenthesis, and the aliases', () => {
    expect(codexLinkNames(entries[2]!)).toEqual(['Supreme Commander for the Allied Powers (SCAP)', 'Supreme Commander for the Allied Powers', 'SCAP']);
    expect(codexLinkNames(entries[0]!)).toEqual(['Harry S. Truman', 'Truman']);
  });
});

describe('linkCodexTerms', () => {
  it('links the first mention of each entry, preferring the longest name', () => {
    expect(linkCodexTerms('Truman proclaimed the Truman Doctrine; Truman again.', entries)).toEqual([
      { text: 'Truman', entryId: 'harry_truman' },
      { text: ' proclaimed the ' },
      { text: 'Truman Doctrine', entryId: 'truman_doctrine' },
      { text: '; Truman again.' },
    ]);
  });

  it('does not link a shorter name inside a repeated longer one', () => {
    expect(linkCodexTerms('The Truman Doctrine. The Truman Doctrine.', entries)).toEqual([
      { text: 'The ' },
      { text: 'Truman Doctrine', entryId: 'truman_doctrine' },
      { text: '. The Truman Doctrine.' },
    ]);
  });

  it('matches whole words only, including non-ASCII names', () => {
    expect(linkCodexTerms('Trumanesque. Hồ Chí Minh spoke.', entries)).toEqual([{ text: 'Trumanesque. ' }, { text: 'Hồ Chí Minh', entryId: 'ho' }, { text: ' spoke.' }]);
  });

  it('returns the text unchanged when nothing matches', () => {
    expect(linkCodexTerms('Nothing here.', entries)).toEqual([{ text: 'Nothing here.' }]);
    expect(linkCodexTerms('', entries)).toEqual([]);
  });
});

describe('linkCodexTerms with endings', () => {
  it('finds a name in every case where the alias allows it', () => {
    const stalin: CodexEntry = { id: 'stalin', title: 'Josif Staljin', kind: 'person', body: '', aliases: ['Staljin~'] };
    expect(linkCodexTerms('Pred Staljinom stoji karta. Staljingrad je daleko.', [stalin])).toEqual([{ text: 'Pred ' }, { text: 'Staljinom', entryId: 'stalin' }, { text: ' stoji karta. Staljingrad je daleko.' }]);
  });
});
