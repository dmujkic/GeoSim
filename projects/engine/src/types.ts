import type { YearMonth } from './time';

export type Alignment = 'west' | 'east' | 'nonaligned';

export interface CountryState {
  stability: number;
  economy: number;
  military: number;
  freedom: number;
  alignment: Alignment;
  alignmentStrength: number;
  government: string;
  population: number; // millions
  nuclear: boolean;
}

export interface WorldValues {
  tension: number;
  nuclearRisk: number;
  decolonization: number;
}

export interface War {
  id: string;
  sides: [string[], string[]];
  start: YearMonth;
  end?: YearMonth;
  casualties: number;
}

export interface FlagSource {
  eventId: string;
  optionId: string;
  setAt: YearMonth;
}

export interface CountryPatch {
  alignment?: Alignment;
  alignmentStrength?: number;
  government?: string;
  nuclear?: boolean;
  /** Millions. Only for a change of borders (a union that survives or shrinks); otherwise populations follow the phase file. */
  population?: number;
}

export interface Effect {
  /** Value path → delta, e.g. { "world.tension": 5, "DEU.economy": -10 } */
  effects?: Record<string, number>;
  setFlags?: string[];
  clearFlags?: string[];
  setCountry?: Record<string, CountryPatch>;
  startWar?: { id: string; sides: [string[], string[]]; casualties?: number };
  endWar?: string;
  addCasualties?: Record<string, number>;
}

export interface LaterEffect extends Effect {
  /** Delay such as "12m" or "2y" */
  in: string;
}

export interface PendingEffect {
  due: YearMonth;
  effect: Effect;
  eventId: string;
  optionId: string;
}

export interface LogEntry {
  date: YearMonth;
  eventId: string;
  optionId: string;
  /** Index of the option's outcome branch that applied, if any. */
  branch?: number;
}

export interface WorldState {
  date: YearMonth;
  phase: number;
  countries: Record<string, CountryState>;
  world: WorldValues;
  flags: string[]; // sorted, unique
  flagSources: Record<string, FlagSource>;
  relations: Record<string, number>; // key from relationKey()
  wars: War[];
  pending: PendingEffect[];
  log: LogEntry[];
  firedEvents: string[];
  firedSlots: string[];
}

export type Condition =
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition }
  | { flag: string }
  | { var: string; gte?: number; lte?: number; eq?: number | string | boolean };

export type EventType = 'anchor' | 'variant' | 'echo' | 'systemic';
export type Plausibility = 'real' | 'speculative';

export interface Source {
  citation: string;
  url?: string;
  accessed?: string;
}

/**
 * A different result of an option in a world that differs from history: when `if` holds as the decision
 * is made (before the option's own effects), its effects are added to the option's and its text replaces
 * the option's outcome text. The first matching branch applies.
 */
export interface OutcomeBranch extends Effect {
  if: Condition;
  outcomeText?: string;
  later?: LaterEffect[];
}

export interface OptionDef extends Effect {
  id: string;
  label: string;
  description: string;
  proposedBy?: string;
  historical?: boolean;
  plausibility: Plausibility;
  plausibilityNote?: string;
  outcomeText: string;
  later?: LaterEffect[];
  /** The option can only be chosen when this holds; otherwise it is shown with `unavailableNote`. */
  requires?: Condition;
  unavailableNote?: string;
  branches?: OutcomeBranch[];
}

export interface EventContext {
  whyNow: string;
  actors: string[];
  background?: string;
}

export interface ReviewInfo {
  status: 'draft' | 'ai-verified';
  checkedAt?: string;
  notes?: string;
}

/** A line of context shown only in worlds where `if` holds, telling the player how an earlier choice shaped this moment. */
export interface WorldNote {
  if: Condition;
  text: string;
}

export interface EventDef {
  id: string;
  phase: number;
  slot?: string;
  type: EventType;
  window: { from: YearMonth; to: YearMonth };
  priority?: number;
  location?: { country?: string; point?: [number, number] };
  decider?: string;
  requires?: Condition;
  title: string;
  summary: string;
  context?: EventContext;
  /** Lines shown with the summary in the worlds where their condition holds (all that hold are shown). */
  inYourWorld?: WorldNote[];
  historiansDebate?: string;
  /** What history did, in one or two sentences that stand on their own; told where the event does not come in the player's world. */
  inShort?: string;
  /** Earlier events that led to this one (at most three); an event of history names only events of history. */
  before?: string[];
  /** Which three of the events that name this one in `before` to tell after it, where there are more. */
  ledTo?: string[];
  whatHappened?: string;
  sources: Source[];
  codexLinks?: string[];
  review: ReviewInfo;
  options: OptionDef[];
  /**
   * Fact flags (see FlagDef.fact) this event's text and options do not depend on, so it may fire in a
   * world where a choice undid them. The validator requires every other undone fact to be handled.
   */
  regardless?: string[];
  /** The player's decision that led to this event (living events only, see `TemplateDef`). */
  because?: Cause;
}

/** A decision of the player's, named where the world shows what came of it. */
export interface Cause {
  eventId: string;
  eventTitle: string;
  optionLabel: string;
  date: YearMonth;
}

/** Holds when a value is past a limit *and* at least `off` further than in real history at the same date, or simply another one (`differs`). */
export interface TemplateTrigger {
  var: string;
  lte?: number;
  gte?: number;
  off?: number;
  differs?: boolean;
}

/**
 * An event that can happen to any country it fits (or any two), written once and filled in: `{country}`, `{capital}`,
 * `{other}`, `{otherCapital}`, `{oldCapital}` (of the power it leaned on in history), `{rivalCapital}`; in conditions and
 * effects the codes `{c}`, `{d}`, `{o}` and `{r}`. It comes up only in a world that the player has made different.
 */
export interface TemplateDef extends Omit<EventDef, 'phase' | 'type' | 'window' | 'location' | 'slot' | 'priority' | 'regardless' | 'because'> {
  /** The first and last phase it can happen in. */
  phases: [number, number];
  countries?: string[];
  pairs?: [string, string][];
  /** All must hold. The first names the value whose main cause is shown to the player. */
  because: [TemplateTrigger, ...TemplateTrigger[]];
  /** Only for a country that is not at war (for a pair: not in one war together). */
  inPeace?: boolean;
  /** How often per phase (default once). */
  limit?: number;
  /** Other titles and summaries for some worlds; the first that fits is used. */
  versions?: { if: Condition; title?: string; summary?: string }[];
}

export interface WorldInit {
  countries: Record<string, CountryState>;
  world: WorldValues;
  flags: string[];
  relations: Record<string, number>;
  wars: War[];
}

export interface PhaseDef {
  id: number;
  name: string;
  start: YearMonth;
  end: YearMonth;
  historicalStart: WorldInit;
  /**
   * Real changes between the previous phase and this one that the previous phase has no events for.
   * Applied only when a world continues from the previous phase; `historicalStart` already includes them.
   */
  transition?: Transition;
  /** What became of the player's late choices, for the report after this phase (`epilogue`). */
  epilogue?: EpilogueTopic[];
}

/** One subject of the closing passage. The first text whose `if` holds is shown; in a world like history none is. */
export interface EpilogueTopic {
  title: string;
  texts: { if: Condition; text: string }[];
}

/** A phase transition: effects for every continued world, plus parts that apply only where their condition holds. */
export interface Transition extends Effect {
  /** Each part applies where its `if` holds, judged on the world before the transition (e.g. a change history had but a player's world may not). */
  conditional?: (Effect & { if: Condition })[];
}

export interface FlagDef {
  id: string;
  description: string;
  /**
   * A historical fact later events may take for granted (a state exists, a war ended, an alliance was
   * founded). Choices that undo it clear or never set it. The validator then checks every later event whose
   * text uses one of `mentions` (and every later event, if `mentions` is empty): it must require the fact
   * (or its absence), or list it under `regardless`.
   */
  fact?: boolean;
  /**
   * A value of the world that loses its cause while this flag is set (the risk of nuclear war where nobody has the bomb): events
   * that know nothing of the flag cannot raise it. Those that require the flag can, and every event can lower it.
   */
  mutes?: 'world.tension' | 'world.nuclearRisk';
  /** Words that show a text takes the fact for granted, e.g. "NATO" for the founding of NATO. Matched exactly, case included, as whole words. */
  mentions?: string[];
}

/** How a name stands in a sentence of a language with cases: genitive, dative or locative, accusative, instrumental. */
export interface NameForms {
  g: string;
  d: string;
  a: string;
  i: string;
}

export interface Capital {
  name: string;
  point: [number, number];
  forms?: NameForms;
}

export interface CountryInfo {
  id: string;
  name: string;
  /** Names it goes by in worlds with a flag (a united Germany is no longer "West Germany"); the first that applies wins. A new capital may come with the name. */
  renamed?: { ifFlag: string; name: string; forms?: NameForms; capital?: Capital }[];
  /** Only in a translation (see `ContentBundle.language`). */
  forms?: NameForms;
  /** Flags of worlds in which it has become a part of another country. */
  goneWith?: string[];
  /** Its seat of government, for events that can happen to any country. */
  capital?: Capital;
  /** The first phase in which the country exists (default 1). */
  fromPhase?: number;
  /** A player can choose to decide for this country alone, because it has enough decisions of its own in every phase. */
  playable?: boolean;
  /** What a player should know before choosing it, in one sentence. */
  playNote?: string;
}

export interface CodexEntry {
  id: string;
  title: string;
  kind: 'person' | 'term' | 'organization' | 'place';
  body: string;
  /** Other names the entry is linked from in event text, e.g. "Truman" for "Harry S. Truman". */
  aliases?: string[];
  sources?: Source[];
}

/** Links a CShapes map unit (Gleditsch–Ward code) to a game country, optionally for part of the time. */
export interface MapUnit {
  gwcode: number;
  /** Left out on an entry with `ifFlag` that draws the unit as outside the game (e.g. a state that became independent). */
  country?: string;
  from?: YearMonth;
  to?: YearMonth;
  /** Name shown on the map instead of the map data's own name, e.g. "Soviet occupation zone". */
  name?: string;
  /**
   * The entry applies only in worlds with this flag (e.g. a colony drawn as its own country only once it is
   * independent). The first entry that matches the date and the world wins, so put it before the fallback.
   */
  ifFlag?: string;
  /**
   * Draw the unit with the borders it had in this month, for a state that in this world outlives the date
   * the map data ends it (e.g. a South Vietnam that holds out after April 1975).
   */
  shapeAt?: YearMonth;
}

export type Language = 'en' | 'hr';

export interface ContentBundle {
  version: string;
  /** The language of the texts; without it, English. Ids, conditions and the world's own values are the same in every language. */
  language?: Language;
  /** In a translation: the kinds of government, by what the world calls them. */
  governments?: Record<string, string>;
  /** In a translation: names on the map, by the name in the map data. */
  placeNames?: Record<string, string>;
  /** In a translation: phases with events whose texts are still in English. */
  untranslatedPhases?: number[];
  phases: PhaseDef[];
  events: EventDef[];
  /** Events that can happen to any country. Without them the world has no yearly rules either. */
  templates?: TemplateDef[];
  flags: FlagDef[];
  countries: CountryInfo[];
  codex: CodexEntry[];
  mapUnits?: MapUnit[];
  /** What the wars are called and where they are drawn. */
  wars?: WarInfo[];
}

export interface WarInfo {
  id: string;
  /** As it stands in the middle of a sentence: "the war in Korea". */
  name: string;
  /** Longitude and latitude. */
  point: [number, number];
  /** A war that the content keeps as a fact and not as a war with sides: it goes on while the world has this flag. */
  flag?: string;
}
