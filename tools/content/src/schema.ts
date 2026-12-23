import { z } from 'zod';
import type { Condition, EventDef, PhaseDef, CodexEntry, MapUnit } from '@geosim/engine';

const ym = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'must be YYYY-MM');
const code = z.string().regex(/^[A-Z]{3}$/, 'must be a 3-letter country code');
const id = z.string().regex(/^[a-z0-9_]+$/, 'must be lower_snake_case');
const text = z.string().min(1);
const pct = z.number().min(0).max(100);
const alignment = z.enum(['west', 'east', 'nonaligned']);
const sides = z.tuple([z.array(code).min(1), z.array(code).min(1)]);

export const conditionSchema: z.ZodType<Condition> = z.lazy(() =>
  z.union([
    z.strictObject({ all: z.array(conditionSchema).min(1) }),
    z.strictObject({ any: z.array(conditionSchema).min(1) }),
    z.strictObject({ not: conditionSchema }),
    z.strictObject({ flag: id }),
    z
      .strictObject({
        var: z.string(),
        gte: z.number().optional(),
        lte: z.number().optional(),
        eq: z.union([z.number(), z.string(), z.boolean()]).optional(),
      })
      .refine((v) => v.gte !== undefined || v.lte !== undefined || v.eq !== undefined, 'a "var" condition needs gte, lte or eq'),
  ]),
);

const effectShape = {
  effects: z.record(z.string(), z.number()).optional(),
  setFlags: z.array(id).optional(),
  clearFlags: z.array(id).optional(),
  setCountry: z
    .record(
      code,
      z.strictObject({ alignment: alignment.optional(), alignmentStrength: pct.optional(), government: text.optional(), nuclear: z.boolean().optional(), population: z.number().positive().optional() }),
    )
    .optional(),
  startWar: z.strictObject({ id, sides, casualties: z.number().min(0).optional() }).optional(),
  endWar: id.optional(),
  addCasualties: z.record(id, z.number().min(0)).optional(),
};

const sourceSchema = z.strictObject({ citation: text, url: z.url().optional(), accessed: z.string().optional() });

const laterSchema = z.strictObject({ in: z.string().regex(/^\d+(m|y)$/, 'must look like 12m or 2y'), ...effectShape });

const optionSchema = z.strictObject({
  id,
  label: text,
  description: text,
  proposedBy: text.optional(),
  historical: z.boolean().optional(),
  plausibility: z.enum(['real', 'speculative']),
  plausibilityNote: text.optional(),
  outcomeText: text,
  later: z.array(laterSchema).optional(),
  requires: conditionSchema.optional(),
  unavailableNote: text.optional(),
  branches: z.array(z.strictObject({ if: conditionSchema, outcomeText: text.optional(), later: z.array(laterSchema).optional(), ...effectShape })).min(1).optional(),
  ...effectShape,
});

export const eventSchema = z.strictObject({
  id,
  slot: id.optional(),
  type: z.enum(['anchor', 'variant', 'echo', 'systemic']),
  window: z.strictObject({ from: ym, to: ym }),
  priority: z.number().int().optional(),
  location: z.strictObject({ country: code.optional(), point: z.tuple([z.number(), z.number()]).optional() }).optional(),
  decider: code.optional(),
  requires: conditionSchema.optional(),
  title: text,
  summary: text,
  context: z.strictObject({ whyNow: text, actors: z.array(text).min(1), background: text.optional() }).optional(),
  inYourWorld: z.array(z.strictObject({ if: conditionSchema, text })).min(1).optional(),
  historiansDebate: text.optional(),
  whatHappened: text.optional(),
  sources: z.array(sourceSchema),
  codexLinks: z.array(id).optional(),
  review: z.strictObject({ status: z.enum(['draft', 'ai-verified']), checkedAt: z.string().optional(), notes: z.string().optional() }),
  options: z.array(optionSchema).min(1),
  regardless: z.array(id).min(1).optional(),
});

export const eventFileSchema = z.strictObject({ events: z.array(eventSchema).min(1) });

const countryState = z.strictObject({
  stability: pct,
  economy: pct,
  military: pct,
  freedom: pct,
  alignment,
  alignmentStrength: pct,
  government: text,
  population: z.number().positive(),
  nuclear: z.boolean(),
});

export const phaseSchema = z.strictObject({
  id: z.number().int().min(1),
  name: text,
  start: ym,
  end: ym,
  historicalStart: z.strictObject({
    countries: z.record(code, countryState),
    world: z.strictObject({ tension: pct, nuclearRisk: pct, decolonization: pct }),
    flags: z.array(id),
    relations: z.record(z.string().regex(/^[A-Z]{3}:[A-Z]{3}$/, 'must look like SUN:USA'), z.number().min(-100).max(100)),
    wars: z.array(z.strictObject({ id, sides, start: ym, end: ym.optional(), casualties: z.number().min(0) })),
  }),
  transition: z.strictObject({ ...effectShape, conditional: z.array(z.strictObject({ if: conditionSchema, ...effectShape })).min(1).optional() }).optional(),
  epilogue: z.array(z.strictObject({ title: text, texts: z.array(z.strictObject({ if: conditionSchema, text })).min(1) })).min(1).optional(),
});

export const manifestSchema = z.strictObject({ version: text });
export const countriesFileSchema = z.strictObject({ countries: z.array(z.strictObject({ id: code, name: text, renamed: z.array(z.strictObject({ ifFlag: id, name: text })).min(1).optional(), fromPhase: z.number().int().min(1).optional() })).min(1) });
export const flagsFileSchema = z.strictObject({ flags: z.array(z.strictObject({ id, description: text, fact: z.boolean().optional(), mentions: z.array(text).min(1).optional() })) });
export const codexEntrySchema = z.strictObject({
  id,
  title: text,
  kind: z.enum(['person', 'term', 'organization', 'place']),
  body: text,
  aliases: z.array(text).optional(),
  sources: z.array(sourceSchema).optional(),
});

export const mapUnitsFileSchema = z.strictObject({
  units: z.array(
    z.strictObject({ gwcode: z.number().int().positive(), country: code.optional(), from: ym.optional(), to: ym.optional(), name: text.optional(), ifFlag: id.optional(), shapeAt: ym.optional() }),
  ),
});

// Compile-time checks that the schemas match the engine's types.
export const _eventMatches = (e: z.infer<typeof eventSchema>): Omit<EventDef, 'phase'> => e;
export const _phaseMatches = (p: z.infer<typeof phaseSchema>): PhaseDef => p;
export const _codexMatches = (c: z.infer<typeof codexEntrySchema>): CodexEntry => c;
export const _mapUnitMatches = (u: z.infer<typeof mapUnitsFileSchema>['units'][number]): MapUnit => u;
