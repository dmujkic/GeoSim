import type { ContentBundle, EventDef, Language, OptionDef, WorldState } from './types';
import { getPhase, nameInCase, nameInText } from './content';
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

type AnswerId = 'talk' | 'protest' | 'press' | 'help' | 'distance';
/** Label, description and outcome of each answer, and what stands above them. */
type AnswerWords = Record<AnswerId, [label: string, description: string, outcome: string]> & { title(event: string): string; summary: string };

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The answers in each language, for a country by its name and by its genitive. */
const SAY: Record<Language, (name: string, of: string) => AnswerWords> = {
  en: (name) => ({
    title: (event) => `An answer to ${name}: ${event}`,
    summary: 'How does your country answer?',
    talk: ['Offer talks', 'Propose a meeting, and say nothing in public until then.', `The ambassadors of both countries meet. At home some call it weakness. In the government of ${name} somebody has written down that the offer was made.`],
    protest: ['Protest', 'Say in public that this is not accepted, and do nothing further.', `The note is handed over and printed in all the newspapers. ${capitalized(name)} rejects it.`],
    press: ['Cut trade and credit', 'Let them feel it: fewer goods, no loans, no visas.', `Orders are cancelled in both countries, and in both there are factories that notice it. ${capitalized(name)} has less money than before, and a longer memory.`],
    help: ['Help them', 'Send credit, goods and advisers.', `The first ships are unloaded. The taxpayers at home hear about it, and so does everyone in ${name} who has work again.`],
    distance: ['Keep your distance', 'Thank them politely, and promise nothing.', `The thanks are friendly and short. Nobody at home can complain about the cost. In the government of ${name} they had expected more.`],
  }),
  hr: (name, of) => ({
    title: (event) => `Odgovor (${name}): ${event}`,
    summary: 'Kako odgovara tvoja zemlja?',
    talk: ['Ponudi razgovore', 'Predloži sastanak, a do tada u javnosti ne govori ništa.', `Sastaju se veleposlanici dviju zemalja. Kod kuće to neki zovu slabošću. U vladi ${of} netko je zabilježio da je ponuda stigla.`],
    protest: ['Prosvjeduj', 'Javno reci da to ne prihvaćaš i ne čini ništa više.', `Nota je uručena i objavljena u svim novinama. Vlada ${of} odbacuje je.`],
    press: ['Obustavi trgovinu i zajmove', 'Neka osjete posljedice: manje robe, bez zajmova, bez viza.', `U objema se zemljama otkazuju narudžbe i u objema ima tvornica koje to osjećaju. Vlada ${of} ima manje novca nego prije i neće to zaboraviti.`],
    help: ['Pomozi im', 'Pošalji zajmove, robu i savjetnike.', `Iskrcavaju se prvi brodovi. Za to čuju porezni obveznici kod kuće, ali i svi oni koji zbog pomoći ponovno imaju posao.`],
    distance: ['Drži se po strani', 'Uljudno zahvali i ništa ne obećaj.', `Zahvala je srdačna i kratka. Kod kuće se nitko ne može žaliti na troškove. U vladi ${of} očekivali su više.`],
  }),
};

/** The event in which the player's country answers a decision of another. */
export function answerTo(content: ContentBundle, event: EventDef, kind: AnswerKind, role: string, world: Pick<WorldState, 'flags'> = getPhase(content, event.phase).historicalStart): EventDef {
  const other = event.decider!;
  const info = content.countries.find((c) => c.id === other);
  const name = info ? nameInText(info, world) : other;
  const relations = `relations.${relationKey(other, role)}`;
  const words = SAY[content.language ?? 'en'](name, info ? nameInCase(info, world, 'g') : other);
  const make = (id: AnswerId, effects: Record<string, number>): OptionDef => {
    const [label, description, outcomeText] = words[id];
    return { id, label, description, outcomeText, plausibility: 'speculative', effects };
  };
  const options =
    kind === 'unfriendly'
      ? [
          make('talk', { [relations]: 6, [`${role}.stability`]: -1, 'world.tension': -2 }),
          make('protest', { [relations]: -4, [`${role}.stability`]: 1, 'world.tension': 1 }),
          make('press', { [relations]: -12, [`${role}.economy`]: -1, [`${other}.economy`]: -3, [`${other}.stability`]: -1, 'world.tension': 2 }),
        ]
      : [
          make('help', { [relations]: 8, [`${role}.economy`]: -1, [`${other}.economy`]: 3, [`${other}.stability`]: 1 }),
          make('distance', { [relations]: -5, [`${role}.stability`]: 1 }),
        ];
  return {
    id: answerId(kind, role, event.id),
    phase: event.phase,
    type: 'systemic',
    window: event.window,
    decider: role,
    title: words.title(event.title),
    summary: words.summary,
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
