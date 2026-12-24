import { bindingsOf, choose, createWorld, endPhase, findNextEvent, historicalOption, livingId, optionAvailable, parsePath, isNumericPath, evaluate, instantiate, governmentKind, type Condition, type ContentBundle, type Effect, type EventDef, type WorldState } from '@geosim/engine';
import type { Issue } from './issues';

/** The content as history knows it: without the events that can happen to any country, and without the yearly rules. */
export function withoutTemplates(content: ContentBundle): ContentBundle {
  const { templates: _templates, ...rest } = content;
  return rest;
}

const effectsOf = (event: EventDef): Effect[] => event.options.flatMap((o) => [o, ...(o.later ?? []), ...(o.branches ?? []).flatMap((b) => [b, ...(b.later ?? [])])]);

/** Fills every template in for every country it may happen to, and checks what comes out. */
export function validateTemplates(b: ContentBundle): Issue[] {
  const issues: Issue[] = [];
  const flags = new Set(b.flags.map((f) => f.id));
  const codex = new Set(b.codex.map((c) => c.id));
  const seen = new Set<string>();
  for (const template of b.templates ?? []) {
    const error = (message: string) => issues.push({ level: 'error', eventId: template.id, message });
    if (seen.has(template.id) || b.events.some((e) => e.id === template.id)) error('Duplicate id');
    seen.add(template.id);
    if (!template.sources.length) error('A living event needs sources for the real cases it is modelled on');
    if (new Set(template.options.map((o) => o.id)).size !== template.options.length) error('Duplicate option ids');
    (template.codexLinks ?? []).forEach((id) => codex.has(id) || error(`Unknown codex entry "${id}"`));
    for (const binding of bindingsOf(template)) {
      for (const id of Object.values(binding)) if (!b.countries.find((c) => c.id === id)?.capital) error(`${id} needs a capital in countries.yaml`);
      for (let phase = template.phases[0]; phase <= template.phases[1]; phase++) {
        const start = b.phases.find((p) => p.id === phase);
        if (!start) {
          error(`Unknown phase ${phase}`);
          break;
        }
        if (Object.values(binding).some((id) => !start.historicalStart.countries[id])) continue;
        const where = livingId(template, binding, phase);
        const world = createWorld(b, phase);
        // As in a world in which history had the country on either side, so that every placeholder has a value.
        for (const old of ['west', 'east'] as const) {
          const history: WorldState = { ...world, countries: { ...world.countries, [binding.c]: { ...world.countries[binding.c]!, alignment: old } } };
          let event: EventDef;
          try {
            event = instantiate(b, template, binding, world, history);
          } catch (e) {
            error(`${where}: ${(e as Error).message}`);
            continue;
          }
          if ([event.title, event.summary, event.whatHappened, ...Object.values(event.context ?? {}).flat(), ...event.options.flatMap((o) => [o.label, o.description, o.outcomeText, o.plausibilityNote])].some((t) => /[{}]/.test(t ?? ''))) error(`${where}: a placeholder is left in the text`);
          const condition = (c: Condition | undefined): void => {
            if (!c) return;
            if ('all' in c) c.all.forEach(condition);
            else if ('any' in c) c.any.forEach(condition);
            else if ('not' in c) condition(c.not);
            else if ('flag' in c) {
              if (!flags.has(c.flag)) error(`${where}: unknown flag "${c.flag}"`);
            } else parsePath(c.var);
          };
          try {
            condition(event.requires);
            evaluate(event.requires, world);
            for (const effect of effectsOf(event)) {
              for (const path of Object.keys(effect.effects ?? {})) if (!isNumericPath(parsePath(path))) error(`${where}: "${path}" is not a numeric value`);
              for (const flag of [...(effect.setFlags ?? []), ...(effect.clearFlags ?? [])]) if (!flags.has(flag)) error(`${where}: unknown flag "${flag}"`);
              for (const patch of Object.values(effect.setCountry ?? {})) if (patch.government && governmentKind(patch.government) === 'none') error(`${where}: "${patch.government}" is not a government of its own`);
            }
            for (const o of event.options) if (optionAvailable(world, o)) choose(world, event, o.id);
          } catch (e) {
            error(`${where}: ${(e as Error).message}`);
          }
        }
      }
    }
  }
  return issues;
}

/** A small repeatable generator, so that the same games are played on every machine. */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface LivingGames {
  games: number;
  /** Living events by template id. */
  fired: Map<string, number>;
  issues: Issue[];
}

/**
 * Plays whole games in which the world lives, which exploring every path cannot do: history once, where nothing living may
 * happen, and `games` others that stray from it.
 */
const SIDES = new Set<string>(['west', 'east', 'nonaligned']);

export function playLiving(content: ContentBundle, games: number, seed = 1): LivingGames {
  const issues: Issue[] = [];
  const fired = new Map<string, number>();
  const last = Math.max(...content.phases.map((p) => p.id));
  const play = (pick: (event: EventDef, world: WorldState) => string, name: string, strictHistory: boolean) => {
    let world = createWorld(content, 1);
    try {
      for (;;) {
        const next = findNextEvent(world, content);
        if (!next) {
          world = endPhase(world, content);
          for (const [id, c] of Object.entries(world.countries)) {
            if (!SIDES.has(c.alignment)) issues.push({ level: 'error', message: `${name}: ${id} stands on an unknown side, "${c.alignment}"` });
          }
          if (world.phase === last) return;
          world = createWorld(content, world.phase + 1, world);
          continue;
        }
        if (next.event.id.includes('~')) {
          const id = next.event.id.split('~')[0]!;
          fired.set(id, (fired.get(id) ?? 0) + 1);
          if (strictHistory) issues.push({ level: 'error', eventId: next.event.id, message: 'A living event comes up on the historical path' });
        }
        world = choose(next.world, next.event, pick(next.event, next.world));
      }
    } catch (e) {
      issues.push({ level: 'error', message: `${name} failed: ${(e as Error).message}` });
    }
  };
  play((event) => historicalOption(event).id, 'History in a living world', true);
  const rnd = random(seed);
  for (let game = 0; game < games; game++) {
    const history = [0.75, 0.45, 0][game % 3]!;
    play((event, world) => {
      const open = event.options.filter((o) => optionAvailable(world, o));
      const historical = open.find((o) => o.historical);
      return (historical && rnd() < history ? historical : open[Math.floor(rnd() * open.length)]!).id;
    }, `Living game ${game + 1}`, false);
  }
  return { games, fired, issues };
}
