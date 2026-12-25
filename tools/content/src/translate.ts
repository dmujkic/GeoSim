import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from 'yaml';
import { clone, sentences, type Capital, type ContentBundle, type EventDef, type Language, type NameForms, type TemplateDef } from '@geosim/engine';
import type { Issue } from './issues';

/** One text a player can read, under a key that stays the same as long as its place does. */
export interface Text {
  key: string;
  text: string;
  /** The phase of the event it belongs to. */
  phase?: number;
  set(translated: string): void;
}

/** A translated text, with the fingerprint of the English it was made from: when the English changes, it no longer counts. */
export type Entry = [of: string, text: string];
export type Translation = Record<string, Entry>;

export const fingerprint = (text: string): string => createHash('sha1').update(text).digest('hex').slice(0, 8);

/** A name with its cases: "Poljska | Poljske | Poljskoj | Poljsku | Poljskom" (nominative, genitive, dative, accusative, instrumental). */
function cases(translated: string): { name: string; forms?: NameForms } {
  const [name = '', g, d, a, i] = translated.split('|').map((x) => x.trim());
  return g && d && a && i ? { name, forms: { g, d, a, i } } : { name };
}

type Told = EventDef | TemplateDef;

function* eventTexts(e: Told, at: string, phase?: number): Generator<Text> {
  const one = (key: string, text: string | undefined, set: (t: string) => void): Text[] => (text ? [{ key: `${at}/${key}`, text, set, ...(phase === undefined ? {} : { phase }) }] : []);
  yield* one('title', e.title, (t) => (e.title = t));
  yield* one('summary', e.summary, (t) => (e.summary = t));
  for (const [i, v] of ('versions' in e ? (e.versions ?? []) : []).entries()) {
    yield* one(`version.${i}.title`, v.title, (t) => (v.title = t));
    yield* one(`version.${i}.summary`, v.summary, (t) => (v.summary = t));
  }
  const context = e.context;
  if (context) {
    yield* one('why', context.whyNow, (t) => (context.whyNow = t));
    for (const [i, a] of context.actors.entries()) yield* one(`actor.${i}`, a, (t) => (context.actors[i] = t));
    yield* one('background', context.background, (t) => (context.background = t));
  }
  for (const [i, n] of (e.inYourWorld ?? []).entries()) yield* one(`note.${i}`, n.text, (t) => (n.text = t));
  for (const o of e.options) {
    yield* one(`${o.id}.label`, o.label, (t) => (o.label = t));
    yield* one(`${o.id}.how`, o.description, (t) => (o.description = t));
    yield* one(`${o.id}.by`, o.proposedBy, (t) => (o.proposedBy = t));
    yield* one(`${o.id}.real`, o.plausibilityNote, (t) => (o.plausibilityNote = t));
    yield* one(`${o.id}.closed`, o.unavailableNote, (t) => (o.unavailableNote = t));
    yield* one(`${o.id}.out`, o.outcomeText, (t) => (o.outcomeText = t));
    for (const [i, b] of (o.branches ?? []).entries()) yield* one(`${o.id}.out.${i}`, b.outcomeText, (t) => (b.outcomeText = t));
  }
  yield* one('happened', e.whatHappened, (t) => (e.whatHappened = t));
  yield* one('short', e.inShort, (t) => (e.inShort = t));
  yield* one('debate', e.historiansDebate, (t) => (e.historiansDebate = t));
}

/** Every kind of government the content knows. They are part of the world's state, so only their display is translated. */
function governments(value: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(value)) value.forEach((v) => governments(v, found));
  else if (typeof value === 'object' && value !== null) for (const [k, v] of Object.entries(value)) (k === 'government' && typeof v === 'string' ? found.add(v) : governments(v, found));
  return found;
}

/** Every text of the content that a player can read. `set` changes the bundle handed in. */
export function* textsOf(b: ContentBundle): Generator<Text> {
  for (const c of b.countries) {
    const capital = (key: string, of: Capital | undefined): Text[] => (of ? [{ key, text: of.name, set: (t) => Object.assign(of, cases(t)) }] : []);
    yield { key: `country/${c.id}/name`, text: c.name, set: (t) => Object.assign(c, cases(t)) };
    yield* capital(`country/${c.id}/capital`, c.capital);
    for (const [i, r] of (c.renamed ?? []).entries()) {
      yield { key: `country/${c.id}/renamed.${i}`, text: r.name, set: (t) => Object.assign(r, cases(t)) };
      yield* capital(`country/${c.id}/renamed.${i}.capital`, r.capital);
    }
    if (c.playNote) yield { key: `country/${c.id}/playNote`, text: c.playNote, set: (t) => (c.playNote = t) };
  }
  for (const w of b.wars ?? []) yield { key: `war/${w.id}`, text: w.name, set: (t) => (w.name = t) };
  for (const g of [...governments([b.phases, b.events, b.templates])].sort()) yield { key: `government/${g}`, text: g, set: (t) => ((b.governments ??= {})[g] = t) };
  for (const p of b.phases) {
    yield { key: `phase/${p.id}/name`, text: p.name, set: (t) => (p.name = t) };
    for (const [i, topic] of (p.epilogue ?? []).entries()) {
      yield { key: `phase/${p.id}/epilogue.${i}`, text: topic.title, set: (t) => (topic.title = t) };
      for (const [j, x] of topic.texts.entries()) yield { key: `phase/${p.id}/epilogue.${i}.${j}`, text: x.text, set: (t) => (x.text = t) };
    }
  }
  for (const t of b.templates ?? []) yield* eventTexts(t, `template/${t.id}`);
  for (const c of b.codex) {
    yield { key: `codex/${c.id}/title`, text: c.title, set: (t) => (c.title = t) };
    yield { key: `codex/${c.id}/body`, text: c.body, set: (t) => (c.body = t) };
    // The names it is linked from, as they stand in the translated texts (see `codexLinkNames`).
    yield { key: `codex/${c.id}/names`, text: [c.title, ...(c.aliases ?? [])].join(' | '), set: (t) => (c.aliases = t.split('|').map((x) => x.trim()).filter(Boolean)) };
  }
  for (const f of b.flags) yield { key: `flag/${f.id}`, text: f.description, set: (t) => (f.description = t) };
  for (const e of [...b.events].sort((x, y) => x.phase - y.phase || x.window.from.localeCompare(y.window.from) || x.id.localeCompare(y.id))) yield* eventTexts(e, `event/${e.id}`, e.phase);
}

export interface Translated {
  content: ContentBundle;
  total: number;
  /** Texts without a translation, or with one of an older English text; they stay in English. */
  open: { key: string; text: string; stale: boolean }[];
  issues: Issue[];
}

const placeholders = (text: string) => [...new Set([...text.matchAll(/\{(\w+)(?::\w)?\}/g)].map((m) => m[1]!))].sort().join();
const numbers = (text: string) => new Set((text.match(/\d+/g) ?? []).filter((n) => n.length > 1));

/** What can be checked about a translation without knowing the language. */
function check({ key, text }: Pick<Text, 'key' | 'text'>, translated: string, language: Language, issues: Issue[]): void {
  const say = (level: Issue['level'], message: string) => issues.push({ level, file: `translations/${language}`, message: `${key}: ${message}` });
  if (!translated.trim()) say('error', 'is empty');
  if (/\{/.test(text + translated)) {
    if ([...translated.matchAll(/\{[^}]*\}/g)].some((m) => !/^\{\w+(:[gdai])?\}$/.test(m[0]))) say('error', 'has a malformed placeholder');
    const known = new Set(['country', 'capital', 'other', 'otherCapital', 'oldCapital', 'rivalCapital']);
    for (const p of placeholders(translated).split(',')) if (p && !known.has(p)) say('error', `has the unknown placeholder {${p}}`);
    if (/\{(o|r|oldCapital|rivalCapital)\b/.test(translated) && !/\{(o|r|oldCapital|rivalCapital)\b/.test(text)) say('error', 'names the old power where the English does not');
  }
  if (key.startsWith('event/') || key.startsWith('codex/')) {
    const [was, is] = [numbers(text), numbers(translated)];
    const lost = [...was].filter((n) => !is.has(n));
    const added = [...is].filter((n) => !was.has(n));
    if (lost.length || added.length) say('warning', `other numbers than the English:${lost.length ? ` without ${lost.join(', ')}` : ''}${added.length ? ` with ${added.join(', ')}` : ''}`);
  }
  // A short text is cut by sentences, so that it does not tell what is still to come (`toldBy`).
  if (key.endsWith('/short') && sentences(text).length > sentences(translated, language).length) say('error', 'has fewer sentences than the English; none may end with a number');
}

/** The content in another language: the same worlds and ids, with every text for which there is a translation of the present English. */
export function translate(source: ContentBundle, translation: Translation, language: Language): Translated {
  const content: ContentBundle = { ...clone(source), language };
  const issues: Issue[] = [];
  const open: Translated['open'] = [];
  const known = new Set<string>();
  const english = new Set<number>();
  let total = 0;
  // All of them first: some are made from others, which `set` changes.
  for (const t of [...textsOf(content)]) {
    total++;
    known.add(t.key);
    const entry = translation[t.key];
    if (entry && entry[0] === fingerprint(t.text)) {
      check(t, entry[1], language, issues);
      t.set(entry[1]);
      continue;
    }
    open.push({ key: t.key, text: t.text, stale: entry !== undefined });
    if (t.phase !== undefined) english.add(t.phase);
  }
  for (const [key, entry] of Object.entries(translation)) {
    if (key.startsWith('place/')) (content.placeNames ??= {})[key.slice('place/'.length)] = entry[1];
    else if (!known.has(key)) issues.push({ level: 'warning', file: `translations/${language}`, message: `${key}: the content has no such text any more` });
  }
  if (english.size) content.untranslatedPhases = [...english].sort((a, b) => a - b);
  return { content, total, open, issues };
}

/** Reads `translations/<language>/*.yaml`; undefined if there is no such folder. */
export async function loadTranslation(contentDir: string, language: Language): Promise<{ translation: Translation; issues: Issue[] } | undefined> {
  const dir = join(contentDir, 'translations', language);
  let files: string[];
  try {
    files = (await readdir(dir)).filter((f) => f.endsWith('.yaml')).sort();
  } catch {
    return undefined;
  }
  const translation: Translation = {};
  const issues: Issue[] = [];
  for (const f of files) {
    const file = `translations/${language}/${f}`;
    const error = (message: string) => issues.push({ level: 'error', file, message });
    try {
      for (const [key, entry] of Object.entries((parse(await readFile(join(dir, f), 'utf8')) ?? {}) as Record<string, unknown>)) {
        if (!Array.isArray(entry) || entry.length !== 2 || entry.some((x) => typeof x !== 'string')) error(`${key}: must be [fingerprint, text]`);
        else if (translation[key]) error(`${key}: is there twice`);
        else translation[key] = entry as Entry;
      }
    } catch (e) {
      error(`YAML error: ${(e as Error).message}`);
    }
  }
  return { translation, issues };
}
