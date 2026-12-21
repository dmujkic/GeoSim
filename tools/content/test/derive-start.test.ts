import { describe, it, expect } from 'vitest';
import { runBaseline } from '@geosim/engine';
import { loadContent } from '../src/loader';
import { deriveStart } from '../src/derive-start';
import { VALID_FILES, writeContent } from './helpers';

describe('deriveStart', () => {
  it('starts a phase where the previous phase ends on the historical path', async () => {
    const phase2 = VALID_FILES['phases/phase1.yaml']!.replace('id: 1', 'id: 2').replace('start: 1945-09', 'start: 1947-01').replace('end: 1946-12', 'end: 1947-12');
    const { bundle } = await loadContent(await writeContent({ ...VALID_FILES, 'phases/phase2.yaml': phase2 }));
    const end = runBaseline(bundle!, 1);
    const start = deriveStart(bundle!, 2);
    expect(start.flags).toEqual(end.flags);
    expect(start.world).toEqual(end.world);
    expect(start.countries).toEqual(end.countries);
    expect(start.wars.every((w) => !('end' in w))).toBe(true);
  });
});
