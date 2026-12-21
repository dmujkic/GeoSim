import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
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
});
