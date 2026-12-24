import { describe, expect, it } from 'vitest';
import { familySize, familyTree, eventsAhead, ruledOut } from '../src/family';
import { createWorld, replay, type Choice, type Step } from '../src/game';
import { fixtureContent } from './fixture-content';

function play(choices: Choice[]): Step[] {
  const steps: Step[] = [];
  const r = replay(fixtureContent, createWorld(fixtureContent, 1), choices, false, (s) => steps.push(s));
  expect(r.error).toBeUndefined();
  return steps;
}
const history: Choice[] = [
  { eventId: 'occupation_policy', optionId: 'rebuild' },
  { eventId: 'berlin_crisis', optionId: 'airlift' },
  { eventId: 'marshall_echo', optionId: 'accept' },
];
const neutral: Choice[] = [
  { eventId: 'occupation_policy', optionId: 'pastoralize' },
  { eventId: 'stability_crisis_deu', optionId: 'send_aid' },
  { eventId: 'neutrality_talks', optionId: 'refuse' },
];

describe('eventsAhead', () => {
  it('lists what comes if history is followed, with its date', () => {
    expect([...eventsAhead(fixtureContent, createWorld(fixtureContent, 1))]).toEqual([
      ['occupation_policy', '1945-09'],
      ['berlin_crisis', '1946-03'],
      ['marshall_echo', '1946-03'],
    ]);
  });

  it('leaves out systemic events, which hang on values and not on one decision', () => {
    const [first] = play(neutral);
    expect([...eventsAhead(fixtureContent, first!.after).keys()]).toEqual(['neutrality_talks']);
  });
});

describe('ruledOut', () => {
  it('names the events of history that a decision has closed off, in order of date', () => {
    const [first, , third] = play(neutral);
    expect(ruledOut(fixtureContent, first!).map((p) => p.eventId)).toEqual(['berlin_crisis', 'marshall_echo']);
    expect(ruledOut(fixtureContent, third!)).toEqual([]);
  });

  it('is empty where the player follows history', () => {
    for (const step of play(history)) expect(ruledOut(fixtureContent, step)).toEqual([]);
  });
});

describe('familyTree', () => {
  it('puts an event that history never had under the decision that led to it', () => {
    const tree = familyTree(fixtureContent, play(neutral));
    expect(tree).toHaveLength(1);
    expect(tree[0]).toMatchObject({
      eventId: 'occupation_policy',
      own: false,
      prevented: [{ eventId: 'berlin_crisis' }, { eventId: 'marshall_echo' }],
      children: [{ eventId: 'neutrality_talks', optionLabel: 'Refuse', own: true, children: [] }],
    });
    expect(familySize(tree[0]!)).toBe(3);
  });

  it('is empty for a player who follows history', () => {
    expect(familyTree(fixtureContent, play(history))).toEqual([]);
  });
});
