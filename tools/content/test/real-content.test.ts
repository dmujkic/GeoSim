import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { compareYM, createWorld, findNextEvent, choose, endPhase, runBaseline, optionAvailable, type ContentBundle } from '@geosim/engine';
import { playLiving, withoutTemplates } from '../src/templates';
import { loadContent } from '../src/loader';

const root = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));

describe('the real content', () => {
  it('maps only units that exist in the map file of each phase they apply to', async () => {
    const { bundle } = await loadContent(root('content'));
    expect(bundle?.mapUnits?.length).toBeGreaterThan(0);
    for (const phase of bundle!.phases) {
      const file = `projects/app/public/map/borders-${phase.start.slice(0, 4)}-${phase.end.slice(0, 4)}.topo.json`;
      const topo = JSON.parse(await readFile(root(file), 'utf8')) as {
        objects: { borders: { geometries: { properties: { gwcode: number; from: string; to: string } }[] } };
      };
      const known = topo.objects.borders.geometries.map((g) => g.properties);
      // A map unit entry applies to the phase when its dates overlap the phase.
      const entries = (bundle!.mapUnits ?? []).filter(
        (u) => compareYM(u.from ?? '0000-01', phase.end) <= 0 && compareYM(phase.start, u.to ?? '9999-12') <= 0,
      );
      // An entry with `shapeAt` draws the unit of that month; one without a country (drawn as "Other") may draw nothing.
      const missing = entries.filter((u) => {
        if (u.country === undefined) return false;
        const [lo, hi] = u.shapeAt ? [u.shapeAt, u.shapeAt] : [u.from ?? '0000-01', u.to ?? '9999-12'];
        return !known.some((k) => k.gwcode === u.gwcode && compareYM(k.from, hi) <= 0 && compareYM(lo, k.to) <= 0);
      });
      expect(missing.map((u) => `${u.gwcode} in ${file}`)).toEqual([]);
    }
  });

  it('starts every later phase from history exactly where continuing a historical world would', async () => {
    const { bundle } = await loadContent(root('content'));
    const content = bundle as ContentBundle;
    for (const phase of content.phases.filter((p) => p.id > 1)) {
      const fromHistory = createWorld(content, phase.id);
      const continued = createWorld(content, phase.id, endPhase(runBaseline(content, phase.id - 1), content));
      expect(continued.countries).toEqual(fromHistory.countries);
      expect(continued.world).toEqual(fromHistory.world);
      expect(continued.relations).toEqual(fromHistory.relations);
      expect([...continued.flags].sort()).toEqual([...fromHistory.flags].sort());
      const active = (w: typeof continued) => w.wars.filter((x) => x.end === undefined).map((x) => x.id).sort();
      expect(active(continued)).toEqual(active(fromHistory));
      expect(continued.pending).toEqual([]);
    }
  });

  // The validator only explores single deviations from history. This plays many mixed paths
  // (a fixed pseudo-random sequence, so it is repeatable) to catch effects that only break in
  // combination, such as a war that is ended or added to before it was started.
  it('survives many mixed playthroughs of every phase', async () => {
    const { bundle } = await loadContent(root('content'));
    const content = withoutTemplates(bundle as ContentBundle); // the living world is played below
    let seed = 7;
    const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (const phase of content.phases) {
      for (let i = 0; i < 500; i++) {
        let w = createWorld(content, phase.id);
        for (let step = 0; step < 200; step++) {
          const n = findNextEvent(w, content);
          if (!n) break;
          const open = n.event.options.filter((o) => optionAvailable(n.world, o));
          const option = open[Math.floor(next() * open.length)]!;
          w = choose(n.world, n.event, option.id);
        }
        expect(() => endPhase(w, content)).not.toThrow();
      }
    }
  }, 60_000); // 500 paths per phase; several seconds on CI

  it('lets China attack Vietnam in 1979 only if Vietnam marched into Cambodia, and has another event for the other worlds', async () => {
    const { bundle } = await loadContent(root('content'));
    const content = bundle as ContentBundle;
    const titles = (pick: string) => {
      let world = createWorld(content, 5);
      const met: string[] = [];
      for (let next = findNextEvent(world, content); next; next = findNextEvent(world, content)) {
        met.push(next.event.id);
        const id = next.event.id === 'cambodia_1978' ? pick : (next.event.options.find((o) => o.historical) ?? next.event.options.find((o) => optionAvailable(next!.world, o))!).id;
        world = choose(next.world, next.event, id);
      }
      return met;
    };
    expect(titles('march_in')).toContain('sino_vietnamese_war');
    expect(titles('march_in')).not.toContain('boats_1979');
    for (const other of ['hold_the_border', 'ask_the_world']) {
      expect(titles(other)).toContain('cambodia_1978');
      expect(titles(other)).not.toContain('sino_vietnamese_war');
      expect(titles(other)).toContain('boats_1979');
    }
  });

  it("counts history's wars and friendships roughly as they were", async () => {
    const { bundle } = await loadContent(root('content'));
    const content = bundle as ContentBundle;
    const dead: Record<string, number> = {};
    const relations: Record<number, Record<string, number>> = {};
    let world: ReturnType<typeof createWorld> | undefined;
    for (let phase = 1; phase <= 8; phase++) {
      world = createWorld(content, phase, world);
      for (let next = findNextEvent(world, content); next; next = findNextEvent(world, content)) {
        const { event } = next;
        world = choose(next.world, event, (event.options.find((o) => o.historical) ?? event.options.find((o) => optionAvailable(next!.world, o))!).id);
      }
      world = endPhase(world, content);
      for (const w of world.wars) dead[w.id] = w.casualties;
      relations[phase] = world.relations;
    }
    expect(dead['korean_war']).toBeGreaterThan(1_500_000);
    expect(dead['vietnam_war']).toBeGreaterThan(1_000_000);
    expect(dead['first_indochina_war']).toBeGreaterThan(400_000);
    expect(dead['algerian_war']).toBeGreaterThan(300_000);
    expect(dead['soviet_afghan_war']).toBeGreaterThan(500_000);
    // Colder in 2011 than when the Union ended, and not colder than after the missiles in Cuba.
    expect(relations[8]!['SUN:USA']).toBeLessThan(relations[6]!['SUN:USA']!);
    expect(relations[8]!['SUN:USA']).toBeGreaterThan(relations[3]!['SUN:USA']!);
    for (const ally of ['DEU:USA', 'JPN:USA', 'KOR:USA', 'GBR:USA']) expect(relations[8]![ally]).toBeGreaterThan(20);
    expect(relations[8]!['PRK:USA']).toBeLessThan(-40);
  });

  it("lets the answers to Moscow's moves come only if Moscow made them, and has another event if not", async () => {
    const { bundle } = await loadContent(root('content'));
    const content = bundle as ContentBundle;
    const met = (phase: number, choices: Record<string, string>) => {
      let world = createWorld(content, phase);
      const ids: string[] = [];
      for (let next = findNextEvent(world, content); next; next = findNextEvent(world, content)) {
        const { event } = next;
        ids.push(event.id);
        const id = choices[event.id] ?? (event.options.find((o) => o.historical) ?? event.options.find((o) => optionAvailable(next!.world, o))!).id;
        world = choose(next.world, event, id);
      }
      return ids;
    };
    for (const [phase, move, option, answer, instead] of [
      [1, 'soviet_troops_iran_1946', 'leave_on_time', 'iran_crisis', 'iran_alone_1946'],
      [1, 'tito_charged_1948', 'swallow_it', 'tito_stalin_split', 'tito_unpunished_1948'],
      [1, 'berlin_road_1948', 'change_the_money', 'berlin_blockade', 'berlin_two_moneys_1948'],
      [1, 'stalin_bomb_1946', 'bread_first', 'soviet_bomb', 'monopoly_1949'],
      [2, 'kim_request_1950', 'refuse_again', 'korean_war', 'korea_quiet_1950'],
      [3, 'sputnik_moscow_1957', 'the_warhead_only', 'sputnik', 'first_in_orbit_1958'],
      [5, 'horn_1977', 'stay_with_somalia', 'ogaden_war', 'horn_without_moscow_1978'],
      [8, 'georgia_moscow_2008', 'not_through_the_tunnel', 'georgia_2008', 'tbilisi_after_2008'],
    ] as const) {
      const history = met(phase, {});
      expect(history.indexOf(move)).toBeGreaterThanOrEqual(0);
      expect(history.indexOf(answer)).toBeGreaterThan(history.indexOf(move));
      expect(history).not.toContain(instead);
      const other = met(phase, { [move]: option });
      expect(other).not.toContain(answer);
      expect(other.indexOf(instead)).toBeGreaterThan(other.indexOf(move));
    }
  });

  it('lives: whole games meet every kind of event that can happen to any country, and history meets none', async () => {
    const { bundle } = await loadContent(root('content'));
    // The rarest kind comes up in about one random game in six, so it takes this many to meet all of them.
    const { fired, issues } = playLiving(bundle as ContentBundle, 90, 3);
    expect(issues).toEqual([]);
    expect([...fired.keys()].sort()).toEqual((bundle as ContentBundle).templates!.map((t) => t.id));
  }, 60_000);
});
