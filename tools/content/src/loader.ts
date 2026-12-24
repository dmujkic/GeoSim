import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import { compareIds, type ContentBundle, type EventDef, type PhaseDef, type CodexEntry, type MapUnit, type TemplateDef } from '@geosim/engine';
import type { Issue } from './issues';
import { manifestSchema, countriesFileSchema, flagsFileSchema, phaseSchema, eventFileSchema, codexEntrySchema, mapUnitsFileSchema, templateFileSchema, warsFileSchema } from './schema';

async function listYaml(dir: string): Promise<string[]> {
  try {
    return (await readdir(dir)).filter((f) => f.endsWith('.yaml')).sort();
  } catch {
    return [];
  }
}

async function listDirs(dir: string): Promise<string[]> {
  try {
    return (await readdir(dir, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  } catch {
    return [];
  }
}

export async function loadContent(dir: string): Promise<{ bundle: ContentBundle | null; issues: Issue[] }> {
  const issues: Issue[] = [];

  async function read<T>(file: string, schema: z.ZodType<T>): Promise<T | undefined> {
    let raw: unknown;
    try {
      raw = parse(await readFile(join(dir, file), 'utf8'));
    } catch (e) {
      const err = e as NodeJS.ErrnoException;
      issues.push({ level: 'error', file, message: err.code === 'ENOENT' ? 'File is missing' : `YAML error: ${err.message}` });
      return undefined;
    }
    const result = schema.safeParse(raw);
    if (!result.success) {
      issues.push({ level: 'error', file, message: z.prettifyError(result.error) });
      return undefined;
    }
    return result.data;
  }

  const manifest = await read('manifest.yaml', manifestSchema);
  const countries = await read('countries.yaml', countriesFileSchema);
  const flags = await read('flags.yaml', flagsFileSchema);

  const phases: PhaseDef[] = [];
  for (const f of await listYaml(join(dir, 'phases'))) {
    const phase = await read(`phases/${f}`, phaseSchema);
    if (phase) phases.push(phase);
  }
  phases.sort((a, b) => a.id - b.id);

  const events: EventDef[] = [];
  for (const sub of await listDirs(join(dir, 'events'))) {
    const m = /^phase(\d+)$/.exec(sub);
    if (!m) {
      issues.push({ level: 'error', file: `events/${sub}`, message: 'Event folders must be named phase<N>' });
      continue;
    }
    for (const f of await listYaml(join(dir, 'events', sub))) {
      const file = await read(`events/${sub}/${f}`, eventFileSchema);
      for (const e of file?.events ?? []) events.push({ ...e, phase: Number(m[1]) });
    }
  }
  events.sort((a, b) => compareIds(a.id, b.id));

  const codex: CodexEntry[] = [];
  for (const f of await listYaml(join(dir, 'codex'))) {
    const entry = await read(`codex/${f}`, codexEntrySchema);
    if (entry) codex.push(entry);
  }

  const templates: TemplateDef[] = [];
  for (const f of await listYaml(join(dir, 'templates'))) templates.push(...((await read(`templates/${f}`, templateFileSchema))?.templates ?? []));
  templates.sort((a, b) => compareIds(a.id, b.id));

  let mapUnits: MapUnit[] = [];
  if ((await listYaml(dir)).includes('map-units.yaml')) {
    mapUnits = (await read('map-units.yaml', mapUnitsFileSchema))?.units ?? [];
  }

  const wars = (await listYaml(dir)).includes('wars.yaml') ? (await read('wars.yaml', warsFileSchema))?.wars : undefined;

  if (issues.length > 0 || !manifest || !countries || !flags) return { bundle: null, issues };
  return {
    bundle: { version: manifest.version, phases, events, ...(templates.length ? { templates } : {}), flags: flags.flags, countries: countries.countries, codex, mapUnits, ...(wars ? { wars } : {}) },
    issues,
  };
}
