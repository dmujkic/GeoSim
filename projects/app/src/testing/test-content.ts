import type { ContentBundle, EventDef, PhaseDef } from '@geosim/engine';

const sources = [{ citation: 'Test source A' }, { citation: 'Test source B', url: 'https://example.org/b' }];

export const occupationEvent: EventDef = {
  id: 'occupation_policy',
  codexLinks: ['morgenthau_plan', 'harry_truman'],
  phase: 1,
  type: 'anchor',
  window: { from: '1945-09', to: '1945-12' },
  decider: 'USA',
  location: { country: 'DEU', point: [10.4, 51.1] },
  title: 'The future of occupied Germany',
  summary: 'Rebuild Germany, or strip its industry?',
  context: { whyNow: 'Germany has surrendered.', actors: ['Harry Truman', 'Henry Morgenthau Jr.'], background: 'Germany is split into four zones.' },
  historiansDebate: 'How far Washington planned ahead.',
  inShort: 'In 1945 the United States began to rebuild western Germany.',
  whatHappened: 'The United States moved toward rebuilding the western zones.',
  sources,
  review: { status: 'ai-verified' },
  options: [
    {
      id: 'rebuild', label: 'Rebuild Germany', description: 'Restore industry under Allied supervision.', historical: true,
      plausibility: 'real', outcomeText: 'Recovery begins.', effects: { 'DEU.economy': 10 }, setFlags: ['germany_divided'],
    },
    {
      id: 'pastoralize', label: 'Deindustrialize Germany', description: 'Dismantle heavy industry.', proposedBy: 'Henry Morgenthau Jr.',
      plausibility: 'real', plausibilityNote: 'Seriously debated in 1944.', outcomeText: 'Industry is dismantled.',
      effects: { 'DEU.economy': -20, 'world.tension': -5, 'relations.USA:SUN': 10 }, setFlags: ['germany_neutral'],
    },
  ],
};

export const berlinEvent: EventDef = {
  id: 'berlin_crisis',
  phase: 1,
  type: 'anchor',
  window: { from: '1946-03', to: '1946-09' },
  requires: { flag: 'germany_divided' },
  decider: 'USA',
  location: { country: 'DEU', point: [13.4, 52.5] },
  title: 'Berlin is cut off',
  summary: 'Soviet forces block road and rail access to West Berlin.',
  context: { whyNow: 'A new currency alarms Moscow.', actors: ['Harry Truman', 'Joseph Stalin'] },
  inShort: 'In 1946 Berlin was cut off, and supplied by air.',
  whatHappened: 'The Western powers supplied the city by air.',
  sources,
  review: { status: 'draft' },
  options: [
    {
      id: 'airlift', label: 'Organize an airlift', description: 'Supply the city by air.', historical: true,
      plausibility: 'real', outcomeText: 'Planes land around the clock.', effects: { 'world.tension': 5 }, setFlags: ['berlin_airlift'],
    },
    {
      id: 'convoy', label: 'Force an armed convoy through', description: 'Send an armed column down the autobahn.',
      plausibility: 'speculative', outcomeText: 'Tension soars.', effects: { 'world.tension': 15 }, setFlags: ['berlin_convoy'],
    },
  ],
};

export const aidEvent: EventDef = {
  id: 'aid_question',
  phase: 2,
  type: 'anchor',
  window: { from: '1947-03', to: '1947-06' },
  decider: 'USA',
  location: { country: 'DEU', point: [10.4, 51.1] },
  title: 'Aid for Europe',
  summary: 'Fund the recovery of Western Europe?',
  whatHappened: 'Congress funded the Marshall Plan.',
  sources,
  review: { status: 'ai-verified' },
  options: [
    { id: 'fund', label: 'Fund recovery', description: 'Large grants.', historical: true, plausibility: 'real', outcomeText: 'Aid flows.', effects: { 'DEU.economy': 10 } },
    { id: 'withhold', label: 'Withhold aid', description: 'Keep the money at home.', plausibility: 'real', outcomeText: 'Europe struggles.', effects: { 'DEU.economy': -10, 'world.tension': 5 } },
  ],
};

const historicalStart: PhaseDef['historicalStart'] = {
  world: { tension: 30, nuclearRisk: 20, decolonization: 10 },
  flags: [],
  relations: { 'SUN:USA': 20 },
  wars: [],
  countries: {
    USA: { stability: 80, economy: 85, military: 90, freedom: 80, alignment: 'west', alignmentStrength: 100, government: 'democracy', population: 140, nuclear: true },
    SUN: { stability: 70, economy: 40, military: 95, freedom: 10, alignment: 'east', alignmentStrength: 100, government: 'communist', population: 170, nuclear: false },
    DEU: { stability: 40, economy: 20, military: 0, freedom: 30, alignment: 'nonaligned', alignmentStrength: 0, government: 'occupied', population: 65, nuclear: false },
  },
};

export const testContent: ContentBundle = {
  version: 'test-1',
  phases: [
    { id: 1, name: 'The postwar settlement', start: '1945-09', end: '1946-12', historicalStart },
    { id: 2, name: 'The hot edges', start: '1947-01', end: '1947-12', historicalStart: { ...historicalStart, flags: ['germany_divided'] } },
  ],
  countries: [
    { id: 'USA', name: 'United States' },
    { id: 'SUN', name: 'Soviet Union' },
    { id: 'DEU', name: 'Germany' },
  ],
  flags: [
    { id: 'germany_divided', description: 'Germany is divided' },
    { id: 'germany_neutral', description: 'Germany is neutral' },
    { id: 'berlin_airlift', description: 'Berlin was supplied by air' },
    { id: 'berlin_convoy', description: 'An armed convoy was sent to Berlin' },
  ],
  codex: [
    { id: 'morgenthau_plan', title: 'Morgenthau Plan', kind: 'term', body: 'A 1944 proposal to turn Germany into an agricultural country.', sources: [{ citation: 'Test source A' }] },
    { id: 'harry_truman', title: 'Harry S. Truman', kind: 'person', body: 'President of the United States from 1945 to 1953.', aliases: ['Harry Truman'] },
  ],
  mapUnits: [
    { gwcode: 2, country: 'USA' },
    { gwcode: 365, country: 'SUN' },
    { gwcode: 260, country: 'DEU' },
  ],
  events: [berlinEvent, occupationEvent, aidEvent],
};
