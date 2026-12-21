import type { Page } from '@playwright/test';
import type { ContentBundle } from '@geosim/engine';

/**
 * A fixed bundle for the UI-mechanics tests, so they do not change when the real content does.
 * One draft event in June 1948 with three options, two of them real.
 */
export const fixtureContent: ContentBundle = {
  version: 'e2e-fixture',
  phases: [
    {
      id: 1,
      name: 'The postwar settlement',
      start: '1945-09',
      end: '1949-12',
      historicalStart: {
        world: { tension: 25, nuclearRisk: 15, decolonization: 10 },
        flags: ['occupation_zones'],
        relations: { 'SUN:USA': 30 },
        wars: [],
        countries: {
          USA: { stability: 80, economy: 90, military: 90, freedom: 75, alignment: 'west', alignmentStrength: 100, government: 'democracy', population: 140, nuclear: true },
          SUN: { stability: 65, economy: 35, military: 95, freedom: 5, alignment: 'east', alignmentStrength: 100, government: 'communist', population: 170, nuclear: false },
          DEU: { stability: 20, economy: 10, military: 0, freedom: 20, alignment: 'west', alignmentStrength: 20, government: 'occupied', population: 46, nuclear: false },
        },
      },
    },
  ],
  countries: [
    { id: 'USA', name: 'United States' },
    { id: 'SUN', name: 'Soviet Union' },
    { id: 'DEU', name: 'West Germany' },
  ],
  flags: [
    { id: 'occupation_zones', description: 'Germany is divided into occupation zones' },
    { id: 'berlin_airlift', description: 'The Western powers supplied West Berlin by air' },
    { id: 'berlin_convoy', description: 'The Western powers tried to force an armed convoy into Berlin' },
    { id: 'berlin_withdrawal', description: 'The Western powers withdrew from Berlin' },
  ],
  codex: [{ id: 'harry_truman', title: 'Harry S. Truman', kind: 'person', body: 'President of the United States from 1945 to 1953.' }],
  mapUnits: [
    { gwcode: 2, country: 'USA' },
    { gwcode: 365, country: 'SUN' },
    { gwcode: 260, country: 'DEU' },
  ],
  events: [
    {
      id: 'berlin_blockade',
      phase: 1,
      slot: 'berlin_crisis_1948',
      type: 'anchor',
      window: { from: '1948-06', to: '1948-07' },
      location: { country: 'DEU', point: [13.4, 52.5] },
      decider: 'USA',
      requires: { flag: 'occupation_zones' },
      title: 'Berlin Blockade',
      summary: 'The Soviet Union has cut all road, rail and canal access to West Berlin.',
      context: { whyNow: 'A new currency in the western zones alarms Moscow.', actors: ['Harry S. Truman', 'Joseph Stalin'] },
      whatHappened: 'The Western powers supplied the city by air.',
      sources: [{ citation: 'Fixture source A' }, { citation: 'Fixture source B', url: 'https://example.org/b' }],
      codexLinks: ['harry_truman'],
      review: { status: 'draft' },
      options: [
        {
          id: 'airlift', label: 'Organize an airlift', description: 'Supply the city by air.', historical: true, plausibility: 'real',
          outcomeText: 'Cargo planes begin landing.', effects: { 'world.tension': 5 }, setFlags: ['berlin_airlift'],
        },
        {
          id: 'convoy', label: 'Force an armed convoy through', description: 'Send an armed column down the autobahn.', proposedBy: 'Lucius D. Clay',
          plausibility: 'real', outcomeText: 'Tension soars.', effects: { 'world.tension': 15 }, setFlags: ['berlin_convoy'],
        },
        {
          id: 'withdraw', label: 'Negotiate a withdrawal from Berlin', description: 'Leave the city.', plausibility: 'speculative',
          outcomeText: 'The Western powers leave Berlin.', effects: { 'world.tension': -5 }, setFlags: ['berlin_withdrawal'],
        },
      ],
    },
  ],
};

/** Serve the fixture instead of the real content. Call before the first page.goto. */
export async function useFixtureContent(page: Page): Promise<void> {
  await page.route('**/content/content.json', (route) => route.fulfill({ json: fixtureContent }));
}
