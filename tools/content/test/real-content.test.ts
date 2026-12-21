import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { createWorld, findNextEvent, choose, endPhase, type ContentBundle } from '@geosim/engine';
import { loadContent } from '../src/loader';

const root = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));

describe('the real content', () => {
  it('maps only units that exist in the phase 1 map file', async () => {
    const { bundle } = await loadContent(root('content'));
    const topo = JSON.parse(await readFile(root('projects/app/public/map/borders-1945-1949.topo.json'), 'utf8')) as {
      objects: { borders: { geometries: { properties: { gwcode: number } }[] } };
    };
    const known = new Set(topo.objects.borders.geometries.map((g) => g.properties?.gwcode));
    const missing = [...new Set((bundle?.mapUnits ?? []).map((u) => u.gwcode))].filter((g) => !known.has(g));
    expect(bundle?.mapUnits?.length).toBeGreaterThan(0);
    expect(missing).toEqual([]);
  });

  // The validator only explores single deviations from history. This plays many mixed paths
  // (a fixed pseudo-random sequence, so it is repeatable) to catch effects that only break in
  // combination, such as a war that is ended or added to before it was started.
  it('survives many mixed playthroughs of every phase', async () => {
    const { bundle } = await loadContent(root('content'));
    const content = bundle as ContentBundle;
    let seed = 7;
    const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (const phase of content.phases) {
      for (let i = 0; i < 500; i++) {
        let w = createWorld(content, phase.id);
        for (let step = 0; step < 200; step++) {
          const n = findNextEvent(w, content);
          if (!n) break;
          const option = n.event.options[Math.floor(next() * n.event.options.length)]!;
          w = choose(n.world, n.event, option.id);
        }
        expect(() => endPhase(w, content)).not.toThrow();
      }
    }
  });
});
