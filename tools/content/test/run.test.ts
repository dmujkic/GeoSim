import { describe, it, expect } from 'vitest';
import { readFile, access } from 'node:fs/promises';
import { join } from 'node:path';
import { runCli, formatIssue } from '../src/run';
import { VALID_FILES, writeContent } from './helpers';

async function setup(files = VALID_FILES) {
  const contentDir = await writeContent(files);
  const lines: string[] = [];
  return { contentDir, outFile: join(contentDir, 'out', 'content.json'), log: (l: string) => lines.push(l), lines };
}

describe('runCli', () => {
  it('checks valid content without writing a file', async () => {
    const opts = await setup();
    expect(await runCli(['check'], opts)).toBe(0);
    // The fixture's warnings: convoy and both neutrality-talks choices change no later event.
    expect(opts.lines.at(-1)).toBe('0 error(s), 3 warning(s)');
    await expect(access(opts.outFile)).rejects.toThrow();
  });

  it('builds all events, or only ai-verified ones with --production', async () => {
    const opts = await setup();
    expect(await runCli(['build'], opts)).toBe(0);
    expect(JSON.parse(await readFile(opts.outFile, 'utf8')).events).toHaveLength(3);
    expect(await runCli(['build', '--production'], opts)).toBe(0);
    const built = JSON.parse(await readFile(opts.outFile, 'utf8'));
    expect(built.version).toBe('0.0.1-test');
    expect(built.events.map((e: { id: string }) => e.id)).toEqual(['occupation_policy']);
  });

  it('fails on invalid content', async () => {
    const opts = await setup({ ...VALID_FILES, 'flags.yaml': 'flags: []\n' });
    expect(await runCli(['check'], opts)).toBe(1);
    expect(opts.lines.some((l) => l.startsWith('ERROR [occupation_policy]: Option "rebuild": unknown flag "germany_divided"'))).toBe(true);
  });

  it('prints usage for unknown commands', async () => {
    const opts = await setup();
    expect(await runCli(['deploy'], opts)).toBe(2);
    expect(opts.lines).toEqual(['Usage: content <check|build> [--production] [--out=<file>]']);
  });

  it('rejects unknown flags without building', async () => {
    const opts = await setup();
    expect(await runCli(['build', '--prodution'], opts)).toBe(2);
    expect(opts.lines).toEqual(['Usage: content <check|build> [--production] [--out=<file>]']);
    await expect(access(opts.outFile)).rejects.toThrow();
  });

  it('writes to --out=, resolved against cwd', async () => {
    const opts = await setup();
    expect(await runCli(['build', '--out=custom/out.json'], { ...opts, cwd: opts.contentDir })).toBe(0);
    expect(JSON.parse(await readFile(join(opts.contentDir, 'custom', 'out.json'), 'utf8')).version).toBe('0.0.1-test');
  });

  it('rejects an empty --out=', async () => {
    const opts = await setup();
    expect(await runCli(['build', '--out='], opts)).toBe(2);
  });
});

describe('formatIssue', () => {
  it('includes the file and event when present', () => {
    expect(formatIssue({ level: 'warning', message: 'm', file: 'f.yaml', eventId: 'e' })).toBe('WARNING [f.yaml e]: m');
    expect(formatIssue({ level: 'error', message: 'm' })).toBe('ERROR: m');
  });
});
