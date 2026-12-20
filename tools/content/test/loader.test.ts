import { describe, it, expect } from 'vitest';
import { loadContent } from '../src/loader';
import { VALID_FILES, writeContent } from './helpers';

describe('loadContent', () => {
  it('loads optional map units', async () => {
    const { bundle, issues } = await loadContent(
      await writeContent({ ...VALID_FILES, 'map-units.yaml': 'units:\n  - { gwcode: 2, country: USA }\n  - { gwcode: 750, country: USA, to: 1947-08 }\n' }),
    );
    expect(issues).toEqual([]);
    expect(bundle?.mapUnits).toEqual([{ gwcode: 2, country: 'USA' }, { gwcode: 750, country: 'USA', to: '1947-08' }]);
  });

  it('defaults map units to an empty list', async () => {
    const { bundle } = await loadContent(await writeContent(VALID_FILES));
    expect(bundle?.mapUnits).toEqual([]);
  });

  it('loads a valid content folder', async () => {
    const { bundle, issues } = await loadContent(await writeContent(VALID_FILES));
    expect(issues).toEqual([]);
    expect(bundle?.version).toBe('0.0.1-test');
    expect(bundle?.phases.map((p) => p.id)).toEqual([1]);
    expect(bundle?.events.map((e) => [e.id, e.phase])).toEqual([
      ['berlin_crisis', 1],
      ['neutrality_talks', 1],
      ['occupation_policy', 1],
    ]);
    expect(bundle?.codex.map((c) => c.id)).toEqual(['containment']);
    expect(bundle?.events.find((e) => e.id === 'occupation_policy')?.options[0]?.effects).toEqual({ 'DEU.economy': 10 });
  });

  it('reports YAML syntax errors with the file name', async () => {
    const { bundle, issues } = await loadContent(await writeContent({ ...VALID_FILES, 'events/phase1/bad.yaml': 'events: [ {' }));
    expect(bundle).toBeNull();
    expect(issues[0]).toMatchObject({ level: 'error', file: 'events/phase1/bad.yaml' });
    expect(issues[0]?.message).toContain('YAML error');
  });

  it('reports schema errors', async () => {
    const broken = VALID_FILES['events/phase1/occupation_policy.yaml']!.replace('    title: The future of occupied Germany\n', '');
    const { bundle, issues } = await loadContent(await writeContent({ ...VALID_FILES, 'events/phase1/occupation_policy.yaml': broken }));
    expect(bundle).toBeNull();
    expect(issues[0]?.file).toBe('events/phase1/occupation_policy.yaml');
    expect(issues[0]?.message).toContain('title');
  });

  it('reports a missing manifest', async () => {
    const { 'manifest.yaml': _omit, ...rest } = VALID_FILES;
    const { bundle, issues } = await loadContent(await writeContent(rest));
    expect(bundle).toBeNull();
    expect(issues[0]).toMatchObject({ file: 'manifest.yaml' });
  });
});
