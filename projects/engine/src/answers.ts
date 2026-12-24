import type { ContentBundle, EventDef, OptionDef, WorldState } from './types';
import { getPhase, nameInText } from './content';
import { findEvent } from './living';
import { relationKey } from './state';

/**
 * A player who plays one country can answer what another one has decided, where it touches them. The answer is a decision like
 * any other: it stands in the save, and what it changes is what the others go by when they decide (`others.ts`).
 */
export type AnswerKind = 'unfriendly' | 'friendly';

const PREFIX = 'answer:';
/** From this change in the relations between the two countries on, a decision touches the player's. */
const TOUCHES = 8;

export function isAnswerId(id: string): boolean {
  return id.startsWith(PREFIX);
}

const answerId = (kind: AnswerKind, role: string, eventId: string) => `${PREFIX}${kind}:${role}:${eventId}`;

/** Which answer the decision of another country calls for, if it touches the player's: worse relations or a war, or better relations. */
export function answerKind(before: WorldState, after: WorldState, decider: string, role: string): AnswerKind | undefined {
  if (decider === role || !after.countries[decider] || !after.countries[role]) return undefined;
  const known = new Set(before.wars.map((w) => w.id));
  if (after.wars.some((w) => !known.has(w.id) && w.end === undefined && w.sides.flat().includes(decider))) return 'unfriendly';
  const key = relationKey(decider, role);
  const change = (after.relations[key] ?? 0) - (before.relations[key] ?? 0);
  return change <= -TOUCHES ? 'unfriendly' : change >= TOUCHES ? 'friendly' : undefined;
}

/** The event in which the player's country answers a decision of another. */
export function answerTo(content: ContentBundle, event: EventDef, kind: AnswerKind, role: string, world: Pick<WorldState, 'flags'> = getPhase(content, event.phase).historicalStart): EventDef {
  const other = event.decider!;
  const info = content.countries.find((c) => c.id === other);
  const name = info ? nameInText(info, world) : other;
  const relations = `relations.${relationKey(other, role)}`;
  const option = (id: string, label: string, description: string, outcomeText: string, effects: Record<string, number>): OptionDef => ({ id, label, description, outcomeText, plausibility: 'speculative', effects });
  const options =
    kind === 'unfriendly'
      ? [
          option('talk', 'Offer talks', 'Propose a meeting, and say nothing in public until then.', `The ambassadors of both countries meet. At home some call it weakness. In the government of ${name} somebody has written down that the offer was made.`, {
            [relations]: 6,
            [`${role}.stability`]: -1,
            'world.tension': -2,
          }),
          option('protest', 'Protest', 'Say in public that this is not accepted, and do nothing further.', `The note is handed over and printed in all the newspapers. ${name.charAt(0).toUpperCase() + name.slice(1)} rejects it.`, {
            [relations]: -4,
            [`${role}.stability`]: 1,
            'world.tension': 1,
          }),
          option('press', 'Cut trade and credit', 'Let them feel it: fewer goods, no loans, no visas.', `Orders are cancelled in both countries, and in both there are factories that notice it. ${name.charAt(0).toUpperCase() + name.slice(1)} has less money than before, and a longer memory.`, {
            [relations]: -12,
            [`${role}.economy`]: -1,
            [`${other}.economy`]: -3,
            [`${other}.stability`]: -1,
            'world.tension': 2,
          }),
        ]
      : [
          option('help', 'Help them', 'Send credit, goods and advisers.', `The first ships are unloaded. The taxpayers at home hear about it, and so does everyone in ${name} who has work again.`, {
            [relations]: 8,
            [`${role}.economy`]: -1,
            [`${other}.economy`]: 3,
            [`${other}.stability`]: 1,
          }),
          option('distance', 'Keep your distance', 'Thank them politely, and promise nothing.', `The thanks are friendly and short. Nobody at home can complain about the cost. In the government of ${name} they had expected more.`, {
            [relations]: -5,
            [`${role}.stability`]: 1,
          }),
        ];
  return {
    id: answerId(kind, role, event.id),
    phase: event.phase,
    type: 'systemic',
    window: event.window,
    decider: role,
    title: `An answer to ${name}: ${event.title}`,
    summary: `How does your country answer?`,
    sources: [],
    review: event.review,
    options,
  };
}

/** Rebuilds the event of an answer from its id. */
export function findAnswer(content: ContentBundle, id: string): EventDef | undefined {
  const [, kind, role, ...rest] = id.split(':');
  const event = findEvent(content, rest.join(':'));
  if (!event?.decider || !role || (kind !== 'unfriendly' && kind !== 'friendly')) return undefined;
  return answerTo(content, event, kind, role);
}
