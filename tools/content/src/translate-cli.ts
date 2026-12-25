import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Language } from '@geosim/engine';
import { loadContent } from './loader';
import { fingerprint, loadTranslation, textsOf, translate, type Translation } from './translate';

/**
 * The work of a translator.
 *   todo <prefix> [phase]   prints every text under the prefix that has no translation of the present English: key|text
 *   add <file>              takes lines of the form key|translation into content/translations/<language>
 */
const LANGUAGE: Language = 'hr';
const contentDir = fileURLToPath(new URL('../../../content/', import.meta.url));
const [command, argument = '', phase] = process.argv.slice(2);

const { bundle, issues } = await loadContent(contentDir);
if (!bundle) throw new Error(issues.map((i) => `${i.file}: ${i.message}`).join('\n'));
const texts = new Map([...textsOf(bundle)].map((t) => [t.key, t]));
const translation: Translation = (await loadTranslation(contentDir, LANGUAGE))?.translation ?? {};

const fileOf = (key: string) => {
  const [kind = ''] = key.split('/');
  const of = texts.get(key)?.phase;
  return of !== undefined ? `events-phase${of}` : { codex: 'codex', flag: 'flags', template: 'living-events', phase: 'phases' }[kind] ?? 'names';
};

if (command === 'todo') {
  for (const { key, text } of translate(bundle, translation, LANGUAGE).open) {
    if (key.startsWith(argument) && (phase === undefined || texts.get(key)?.phase === Number(phase))) console.log(`${key}|${text.replace(/\s*\n\s*/g, ' ')}`);
  }
} else if (command === 'add') {
  let added = 0;
  const unknown: string[] = [];
  for (const line of (await readFile(argument, 'utf8')).split('\n')) {
    const at = line.indexOf('|');
    if (at < 0 || line.startsWith('#')) continue;
    const key = line.slice(0, at).trim();
    const text = texts.get(key)?.text ?? (key.startsWith('place/') ? key.slice('place/'.length) : undefined);
    if (text === undefined) unknown.push(key);
    else {
      translation[key] = [fingerprint(text), line.slice(at + 1).trim()];
      added++;
    }
  }
  const files = new Map<string, string[]>();
  const order = new Map([...texts.keys()].map((k, i) => [k, i]));
  for (const key of Object.keys(translation).sort((a, b) => (order.get(a) ?? 1e9) - (order.get(b) ?? 1e9) || a.localeCompare(b))) {
    const file = fileOf(key);
    files.set(file, [...(files.get(file) ?? []), `${JSON.stringify(key)}: ${JSON.stringify(translation[key])}`]);
  }
  const dir = join(contentDir, 'translations', LANGUAGE);
  await mkdir(dir, { recursive: true });
  for (const [file, lines] of files) await writeFile(join(dir, `${file}.yaml`), `${lines.join('\n')}\n`);
  console.log(`${added} added${unknown.length ? `; unknown: ${unknown.join(', ')}` : ''}`);
} else {
  console.log('Usage: translate todo <prefix> [phase] | add <file>');
  process.exitCode = 2;
}
