import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { ContentBundle } from '@geosim/engine';
import type { Issue } from './issues';
import { loadContent } from './loader';
import { validateContent } from './validate';

export interface CliOptions {
  contentDir: string;
  outFile: string;
  log?: (line: string) => void;
}

export function filterForProduction(b: ContentBundle): ContentBundle {
  return { ...b, events: b.events.filter((e) => e.review.status === 'ai-verified') };
}

export function formatIssue(i: Issue): string {
  const where = [i.file, i.eventId].filter(Boolean).join(' ');
  return `${i.level.toUpperCase()}${where ? ` [${where}]` : ''}: ${i.message}`;
}

export async function runCli(argv: string[], opts: CliOptions): Promise<number> {
  const log = opts.log ?? console.log;
  const [command, ...flags] = argv;
  if ((command !== 'check' && command !== 'build') || flags.some((f) => f !== '--production')) {
    log('Usage: content <check|build> [--production]');
    return 2;
  }

  const { bundle, issues } = await loadContent(opts.contentDir);
  const content = bundle && flags.includes('--production') ? filterForProduction(bundle) : bundle;
  const all: Issue[] = [...issues, ...(content ? validateContent(content) : [])];

  for (const issue of all) log(formatIssue(issue));
  const errorCount = all.filter((i) => i.level === 'error').length;
  log(`${errorCount} error(s), ${all.length - errorCount} warning(s)`);
  if (errorCount > 0 || !content) return 1;

  if (command === 'build') {
    await mkdir(dirname(opts.outFile), { recursive: true });
    await writeFile(opts.outFile, JSON.stringify(content));
    log(`Wrote ${content.events.length} events (content ${content.version}) to ${opts.outFile}`);
  }
  return 0;
}
