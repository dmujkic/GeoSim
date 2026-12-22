import { describe, it, expect, beforeAll } from 'vitest';
import type { ContentBundle, EventDef } from '@geosim/engine';
import { loadContent } from '../src/loader';
import { choicesWithoutConsequence } from '../src/impact';
import { filterForProduction } from '../src/run';
import { VALID_FILES, writeContent } from './helpers';

let base: ContentBundle;

beforeAll(async () => {
  const { bundle } = await loadContent(await writeContent(VALID_FILES));
  if (!bundle) throw new Error('fixture content failed to load');
  base = bundle;
});

const edit = (fn: (b: ContentBundle) => void): ContentBundle => {
  const b = structuredClone(base);
  fn(b);
  return b;
};
const event = (b: ContentBundle, id: string): EventDef => {
  const e = b.events.find((x) => x.id === id);
  if (!e) throw new Error(id);
  return e;
};
const silent = (b: ContentBundle) => choicesWithoutConsequence(b).map((x) => `${x.event.id}:${x.option.id}`);

describe('choicesWithoutConsequence', () => {
  it('lists the fixture choices nothing later reads', () => {
    expect(silent(base)).toEqual(['berlin_crisis:convoy', 'neutrality_talks:accept_neutrality', 'neutrality_talks:refuse']);
  });

  it('counts a later note, but not one in an event whose window ended before the choice', () => {
    const later = edit((b) => {
      event(b, 'neutrality_talks').inYourWorld = [{ if: { flag: 'berlin_convoy' }, text: 'The convoy is remembered.' }];
    });
    expect(silent(later)).not.toContain('berlin_crisis:convoy');
    const earlier = edit((b) => {
      event(b, 'occupation_policy').inYourWorld = [{ if: { flag: 'berlin_convoy' }, text: 'Too early to remember.' }];
    });
    expect(silent(earlier)).toContain('berlin_crisis:convoy');
  });

  it('skips events with a single option, which offer no choice', () => {
    const b = edit((b) => {
      event(b, 'berlin_crisis').options.splice(0, 1);
    });
    expect(silent(b)).not.toContain('berlin_crisis:convoy');
  });

  it('counts an outcome branch that reads the flag', () => {
    const b = edit((b) => {
      event(b, 'neutrality_talks').options[1]!.branches = [{ if: { flag: 'berlin_convoy' }, outcomeText: 'After the convoy, talks collapse faster.' }];
    });
    expect(silent(b)).not.toContain('berlin_crisis:convoy');
  });

  it('counts a map unit that reads the flag', () => {
    const b = edit((b) => {
      b.mapUnits = [{ gwcode: 255, country: 'DEU', ifFlag: 'berlin_convoy' }];
    });
    expect(silent(b)).not.toContain('berlin_crisis:convoy');
  });

  it('compares cleared flags with the historical option, like set flags', () => {
    const same = edit((b) => {
      for (const o of event(b, 'berlin_crisis').options) o.clearFlags = ['germany_neutral'];
    });
    expect(silent(same)).toContain('berlin_crisis:convoy');
    const different = edit((b) => {
      event(b, 'berlin_crisis').options[1]!.clearFlags = ['germany_neutral'];
    });
    expect(silent(different)).not.toContain('berlin_crisis:convoy');
  });

  it('leaves out readers that exist only in draft events under --production', () => {
    // pastoralize sets germany_neutral, which only the draft neutrality_talks reads.
    expect(silent(base)).not.toContain('occupation_policy:pastoralize');
    expect(silent(filterForProduction(base))).toContain('occupation_policy:pastoralize');
  });
});
