import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import type { ContentBundle } from '@geosim/engine';
import type { Issue } from './issues';
import { loadContent } from './loader';
import { exploreAll } from './explore-all';
import { withoutTemplates } from './templates';
import { loadTranslation, translate, type Translated } from './translate';
import { validateExplorations, validateLiving, validateStructure } from './validate';

export interface CliOptions {
  contentDir: string;
  outFile: string;
  /** Directory that a relative --out= path is resolved against. Defaults to process.cwd(). */
  cwd?: string;
  log?: (line: string) => void;
}

const USAGE = 'Usage: content <check|build> [--production] [--out=<file>]';

export function filterForProduction(b: ContentBundle): ContentBundle {
  return {
    ...b,
    events: b.events.filter((e) => e.review.status === 'ai-verified'),
    ...(b.templates ? { templates: b.templates.filter((t) => t.review.status === 'ai-verified') } : {}),
  };
}

export function formatIssue(i: Issue): string {
  const where = [i.file, i.eventId].filter(Boolean).join(' ');
  return `${i.level.toUpperCase()}${where ? ` [${where}]` : ''}: ${i.message}`;
}

export async function runCli(argv: string[], opts: CliOptions): Promise<number> {
  const log = opts.log ?? console.log;
  const [command, ...flags] = argv;
  const outFlag = flags.find((f) => f.startsWith('--out='));
  const unknown = flags.filter((f) => f !== '--production' && !f.startsWith('--out='));
  if ((command !== 'check' && command !== 'build') || unknown.length > 0 || outFlag === '--out=') {
    log(USAGE);
    return 2;
  }
  const outFile = outFlag ? resolve(opts.cwd ?? process.cwd(), outFlag.slice('--out='.length)) : opts.outFile;

  const { bundle, issues } = await loadContent(opts.contentDir);
  const content = bundle && flags.includes('--production') ? filterForProduction(bundle) : bundle;
  const all: Issue[] = [...issues, ...(content ? validateStructure(content) : [])];
  if (content && !all.some((i) => i.level === 'error')) {
    const explorations = exploreAll(withoutTemplates(content));
    all.push(...validateLiving(content));
    all.push(...validateExplorations(content, await explorations));
  }

  let croatian: Translated | undefined;
  const loaded = content && (await loadTranslation(opts.contentDir, 'hr'));
  if (content && loaded) {
    croatian = translate(content, loaded.translation, 'hr');
    all.push(...loaded.issues, ...croatian.issues.filter((i) => command === 'check' || i.level === 'error'));
  }

  for (const issue of all) log(formatIssue(issue));
  const errorCount = all.filter((i) => i.level === 'error').length;
  log(`${errorCount} error(s), ${all.length - errorCount} warning(s)`);
  if (errorCount > 0 || !content) return 1;
  if (croatian) {
    const { total, open } = croatian;
    log(`Croatian: ${total - open.length} of ${total} texts, ${open.filter((o) => o.stale).length} of an older English text; the rest is shown in English`);
  }

  if (command === 'build') {
    await mkdir(dirname(outFile), { recursive: true });
    await writeFile(outFile, JSON.stringify(content));
    if (croatian) await writeFile(outFile.replace(/(\.json)?$/, '.hr.json'), JSON.stringify(croatian.content));
    log(`Wrote ${content.events.length} events (content ${content.version}) to ${outFile}`);
  }
  return 0;
}
