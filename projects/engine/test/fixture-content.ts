import type { ContentBundle, EventDef } from '../src/types';
import { makeWorld } from './fixtures';

export function makeEvent(p: Partial<EventDef> & { id: string }): EventDef {
  return {
    type: 'anchor',
    phase: 1,
    window: { from: '1945-09', to: '1946-12' },
    title: p.id,
    summary: `Summary of ${p.id}`,
    sources: [],
    review: { status: 'draft' },
    options: [{ id: 'ok', label: 'OK', description: 'Continue', plausibility: 'real', outcomeText: 'Done', historical: true }],
    ...p,
  };
}

const start = makeWorld();

export const fixtureContent: ContentBundle = {
  version: 'test-1',
  phases: [
    {
      id: 1,
      name: 'Test phase',
      start: '1945-09',
      end: '1946-12',
      historicalStart: { countries: start.countries, world: start.world, flags: [], relations: start.relations, wars: [] },
    },
  ],
  countries: [
    { id: 'USA', name: 'United States' },
    { id: 'SUN', name: 'Soviet Union' },
    { id: 'DEU', name: 'Germany' },
  ],
  flags: ['germany_divided', 'germany_neutral', 'marshall_aid', 'marshall_plan', 'berlin_airlift', 'berlin_convoy', 'nato_early', 'neutral_germany_treaty'].map(
    (id) => ({ id, description: id.replace(/_/g, ' ') }),
  ),
  codex: [],
  events: [
    makeEvent({
      id: 'occupation_policy',
      window: { from: '1945-09', to: '1945-12' },
      decider: 'USA',
      options: [
        {
          id: 'rebuild', label: 'Rebuild Germany', description: 'Restore industry.', historical: true, plausibility: 'real', outcomeText: 'Recovery begins.',
          effects: { 'DEU.economy': 10 }, setFlags: ['germany_divided'], later: [{ in: '6m', setFlags: ['marshall_aid'] }],
        },
        {
          id: 'pastoralize', label: 'Deindustrialize Germany', description: 'The Morgenthau Plan.', plausibility: 'real', outcomeText: 'Industry is dismantled.',
          effects: { 'DEU.economy': -20, 'DEU.stability': -30, 'world.tension': -5 }, setFlags: ['germany_neutral'],
        },
      ],
    }),
    makeEvent({
      id: 'berlin_crisis',
      slot: 'berlin',
      priority: 10,
      window: { from: '1946-03', to: '1946-09' },
      requires: { flag: 'germany_divided' },
      decider: 'USA',
      options: [
        { id: 'airlift', label: 'Airlift', description: 'Fly in supplies.', historical: true, plausibility: 'real', outcomeText: 'Planes land.', effects: { 'world.tension': 5 }, setFlags: ['berlin_airlift'] },
        {
          id: 'convoy', label: 'Armed convoy', description: 'Force the road open.', plausibility: 'real', outcomeText: 'Tension spikes.',
          effects: { 'world.tension': 15 }, setFlags: ['berlin_convoy'], later: [{ in: '3m', setFlags: ['nato_early'] }],
        },
      ],
    }),
    makeEvent({
      id: 'neutrality_talks',
      type: 'variant',
      slot: 'berlin',
      window: { from: '1946-03', to: '1946-09' },
      requires: { flag: 'germany_neutral' },
      decider: 'SUN',
      options: [
        { id: 'accept_neutrality', label: 'Accept', description: 'Sign the treaty.', plausibility: 'speculative', outcomeText: 'Germany is neutral.', effects: { 'world.tension': -10 }, setFlags: ['neutral_germany_treaty'] },
        { id: 'refuse', label: 'Refuse', description: 'Walk away.', plausibility: 'speculative', outcomeText: 'Talks collapse.', effects: { 'world.tension': 10 } },
      ],
    }),
    makeEvent({
      id: 'marshall_echo',
      type: 'echo',
      window: { from: '1946-01', to: '1946-12' },
      requires: { flag: 'marshall_aid' },
      options: [{ id: 'accept', label: 'Accept aid', description: 'Take the aid.', historical: true, plausibility: 'real', outcomeText: 'Aid arrives.', effects: { 'DEU.economy': 15 }, setFlags: ['marshall_plan'] }],
    }),
    makeEvent({
      id: 'stability_crisis_deu',
      type: 'systemic',
      requires: { var: 'DEU.stability', lte: 20 },
      decider: 'USA',
      options: [
        { id: 'send_aid', label: 'Send aid', description: 'Emergency aid.', plausibility: 'speculative', outcomeText: 'Order returns.', effects: { 'DEU.stability': 15, 'USA.economy': -5 } },
        { id: 'ignore', label: 'Ignore', description: 'Do nothing.', plausibility: 'speculative', outcomeText: 'Unrest grows.', effects: { 'DEU.freedom': -10 } },
      ],
    }),
  ],
};
