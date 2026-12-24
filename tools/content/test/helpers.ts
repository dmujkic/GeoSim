import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

export async function writeContent(files: Record<string, string>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'geosim-content-'));
  for (const [path, text] of Object.entries(files)) {
    const full = join(dir, path);
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, text);
  }
  return dir;
}

export const VALID_FILES: Record<string, string> = {
  'manifest.yaml': 'version: 0.0.1-test\n',
  'countries.yaml': `countries:
  - { id: USA, name: United States }
  - { id: SUN, name: Soviet Union }
  - { id: DEU, name: Germany }
`,
  'flags.yaml': `flags:
  - { id: germany_divided, description: Germany is divided into Western and Soviet-run states }
  - { id: germany_neutral, description: Germany is unified and neutral }
  - { id: berlin_airlift, description: The Western powers supplied Berlin by air }
  - { id: berlin_convoy, description: The Western powers forced an armed convoy to Berlin }
  - { id: neutral_germany_treaty, description: A treaty guarantees a neutral Germany }
  - { id: never_set, description: A flag that no event sets }
`,
  'phases/phase1.yaml': `id: 1
name: Test phase
start: 1945-09
end: 1946-12
historicalStart:
  world: { tension: 30, nuclearRisk: 20, decolonization: 10 }
  flags: []
  relations: { "SUN:USA": 20 }
  wars: []
  countries:
    USA: { stability: 80, economy: 85, military: 90, freedom: 80, alignment: west, alignmentStrength: 100, government: democracy, population: 140, nuclear: true }
    SUN: { stability: 70, economy: 40, military: 95, freedom: 10, alignment: east, alignmentStrength: 100, government: communist, population: 170, nuclear: false }
    DEU: { stability: 40, economy: 20, military: 0, freedom: 30, alignment: nonaligned, alignmentStrength: 0, government: occupied, population: 65, nuclear: false }
`,
  'events/phase1/occupation_policy.yaml': `events:
  - id: occupation_policy
    type: anchor
    window: { from: 1945-09, to: 1945-12 }
    decider: USA
    location: { country: DEU, point: [10.4, 51.1] }
    title: The future of occupied Germany
    summary: The Allies must decide whether to rebuild Germany or strip its industry.
    context:
      whyNow: Germany surrendered in May 1945 and is divided into four occupation zones.
      actors: [Harry Truman, Henry Morgenthau Jr., James Byrnes]
    inShort: In 1946 something happened.
    whatHappened: The United States moved toward rebuilding the western zones.
    sources:
      - { citation: Test source A }
      - { citation: Test source B }
    review: { status: ai-verified }
    options:
      - id: rebuild
        label: Rebuild Germany
        description: Restore German industry under Allied supervision.
        historical: true
        plausibility: real
        outcomeText: German recovery begins in the western zones.
        effects: { DEU.economy: 10 }
        setFlags: [germany_divided]
      - id: pastoralize
        label: Deindustrialize Germany
        description: Dismantle heavy industry, as the Morgenthau Plan proposed.
        proposedBy: Henry Morgenthau Jr.
        plausibility: real
        outcomeText: The economy collapses further, but the Allies stay united.
        effects: { DEU.economy: -20, world.tension: -5 }
        setFlags: [germany_neutral]
`,
  'events/phase1/berlin_crisis.yaml': `events:
  - id: berlin_crisis
    slot: berlin
    type: anchor
    priority: 10
    window: { from: 1946-03, to: 1946-09 }
    requires: { flag: germany_divided }
    decider: USA
    title: Berlin is cut off
    summary: Soviet forces block road and rail access to West Berlin.
    context:
      whyNow: A new currency in the western zones alarms Moscow.
      actors: [Harry Truman, Joseph Stalin, Lucius Clay]
    inShort: In 1946 something happened.
    whatHappened: The Western powers supplied the city by air.
    sources:
      - { citation: Test source C }
      - { citation: Test source D }
    review: { status: draft }
    options:
      - id: airlift
        label: Organize an airlift
        description: Supply the city by air.
        historical: true
        plausibility: real
        outcomeText: Planes land in Berlin around the clock.
        effects: { world.tension: 5 }
        setFlags: [berlin_airlift]
      - id: convoy
        label: Force an armed convoy through
        description: Send an armed column down the autobahn.
        proposedBy: Lucius Clay
        plausibility: real
        outcomeText: Soviet troops block the convoy and tension spikes.
        effects: { world.tension: 15 }
        setFlags: [berlin_convoy]
  - id: neutrality_talks
    slot: berlin
    type: variant
    window: { from: 1946-03, to: 1946-09 }
    requires: { flag: germany_neutral }
    decider: SUN
    title: Talks on a neutral Germany
    summary: Moscow proposes a unified, neutral Germany.
    context:
      whyNow: With German industry dismantled, a neutral Germany seems possible.
      actors: [Joseph Stalin, Harry Truman]
    whatHappened: This did not happen; Germany was divided.
    sources:
      - { citation: Test source E }
    review: { status: draft }
    options:
      - id: accept_neutrality
        label: Accept neutrality
        description: Sign a treaty for a neutral Germany.
        plausibility: speculative
        outcomeText: Germany becomes neutral.
        effects: { world.tension: -10 }
        setFlags: [neutral_germany_treaty]
      - id: refuse
        label: Refuse
        description: Reject the proposal.
        plausibility: speculative
        outcomeText: Talks collapse.
        effects: { world.tension: 10 }
`,
  'codex/containment.yaml': `id: containment
title: Containment
kind: term
body: The US strategy of preventing the spread of Soviet influence.
`,
};
