import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { bindingsOf, choose, createWorld, findNextEvent, getPhase, historicalOption, instantiate, type ContentBundle } from '@geosim/engine';
import { loadContent } from '../src/loader';
import { fingerprint, loadTranslation, textsOf, translate, type Translation } from '../src/translate';

const contentDir = fileURLToPath(new URL('../../../content/', import.meta.url));
const { bundle } = await loadContent(contentDir);
const content = bundle!;
const { translation, issues } = (await loadTranslation(contentDir, 'hr'))!;

describe('translate', () => {
  const event = content.events[0]!;
  const key = `event/${event.id}/title`;

  it('uses a text made from the present English, and leaves every other in English', () => {
    const made: Translation = { [key]: [fingerprint(event.title), 'Naslov'], [`event/${event.id}/summary`]: ['00000000', 'Zastarjelo'] };
    const result = translate(content, made, 'hr');
    const translated = result.content.events.find((e) => e.id === event.id)!;
    expect([translated.title, translated.summary]).toEqual(['Naslov', event.summary]);
    expect(result.open.filter((o) => o.stale).map((o) => o.key)).toEqual([`event/${event.id}/summary`]);
    expect(result.content.untranslatedPhases).toContain(event.phase);
    expect(content.events.find((e) => e.id === event.id)!.title).toBe(event.title);
  });

  it('gives a name its cases', () => {
    const made: Translation = { 'country/POL/name': [fingerprint('Poland'), 'Poljska | Poljske | Poljskoj | Poljsku | Poljskom'] };
    expect(translate(content, made, 'hr').content.countries.find((c) => c.id === 'POL')).toMatchObject({ name: 'Poljska', forms: { g: 'Poljske', d: 'Poljskoj', a: 'Poljsku', i: 'Poljskom' } });
  });

  it('reports a short text with fewer sentences, and unknown placeholders', () => {
    const told = content.events.find((e) => (e.inShort?.match(/[.] /g)?.length ?? 0) > 0)!;
    const template = content.templates![0]!;
    const made: Translation = { [`event/${told.id}/short`]: [fingerprint(told.inShort!), 'Jedna rečenica.'], [`template/${template.id}/title`]: [fingerprint(template.title), '{zemlja}'] };
    expect(translate(content, made, 'hr').issues.filter((i) => i.level === 'error')).toHaveLength(2);
  });
});

describe('the Croatian content', () => {
  const hr = translate(content, translation, 'hr');

  it('is well formed', () => {
    expect([...issues, ...hr.issues.filter((i) => i.level === 'error')]).toEqual([]);
  });

  it('has every name, and every living event', () => {
    expect(hr.open.filter((o) => /^(country|war|government|template)\/|^phase\/\d+\/name/.test(o.key)).map((o) => o.key)).toEqual([]);
  });

  it('makes the same worlds as the English one', () => {
    const play = (c: ContentBundle) => {
      let w = createWorld(c, 1);
      for (let next = findNextEvent(w, c); next; next = findNextEvent(w, c)) w = choose(next.world, next.event, historicalOption(next.event).id);
      return w;
    };
    expect(play(hr.content)).toEqual(play(content));
  });

  it('fills every living event in for every country', () => {
    for (const template of hr.content.templates!) {
      for (const binding of bindingsOf(template)) {
        const ids = Object.values(binding);
        const phase = [...Array(8).keys()].map((i) => i + 1).find((p) => p >= template.phases[0] && p <= template.phases[1] && ids.every((id) => getPhase(hr.content, p).historicalStart.countries[id]));
        if (!phase) continue;
        const world = createWorld(hr.content, phase);
        const old = { ...world, countries: { ...world.countries, [binding.c]: { ...world.countries[binding.c]!, alignment: 'east' as const } } };
        expect(JSON.stringify(instantiate(hr.content, template, binding, world, old))).not.toMatch(/[{]\w+(:\w)?[}]/);
      }
    }
  });

  it('knows its texts by unique keys', () => {
    const keys = [...textsOf(structuredClone(content))].map((t) => t.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
