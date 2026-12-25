import type { Alignment, CodexEntry, IndicatorKey } from '@geosim/engine';

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;
const decisions = (n: number) => count(n, 'decision');
type CountryValue = 'stability' | 'economy' | 'military' | 'freedom' | 'alignmentStrength';
const VALUES: Record<CountryValue, string> = { stability: 'stability', economy: 'economy', military: 'military', freedom: 'freedom', alignmentStrength: 'alignment strength' };
const BLOCS: Record<Alignment, string> = { west: 'West', east: 'East', nonaligned: 'Neutral / unaligned' };
const INDICATORS: Record<IndicatorKey, string> = { peace: 'Peace', prosperity: 'Prosperity', stability: 'Stability', freedom: 'Freedom', nuclearRisk: 'Nuclear risk (lower is better)' };
const KINDS: Record<CodexEntry['kind'], { many: string; one: string }> = {
  person: { many: 'People', one: 'Person' },
  term: { many: 'Terms', one: 'Term' },
  organization: { many: 'Organizations', one: 'Organization' },
  place: { many: 'Places', one: 'Place' },
};

/** Every word the app itself says. The texts of the game are in the content. Other languages have the same shape (`Texts`). */
export const en = {
  months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  month: (name: string, year: string) => `${name} ${year}`,
  /** Months within a sentence, after "in". */
  inMonth: (month: number, year: string): string => `${en.months[month] ?? ''} ${year}`.trim(),
  quote: (text: string) => `“${text}”`,
  blocs: BLOCS,

  common: {
    settings: 'Settings',
    cancel: 'Cancel',
    continue: 'Continue',
    reportError: 'Report an error',
    whyNow: 'Why now?',
    background: 'Background',
    whatHappened: 'What really happened',
    debate: 'Historians debate',
    sources: 'Sources',
    inYourWorld: 'In your world',
    notKeeping: 'This browser is not keeping saves.',
  },

  app: {
    couldNotStart: 'GeoSim could not start',
    loading: 'Loading…',
    mapFailed: (error: string) => `The map could not be loaded (${error}).`,
    retry: 'Retry',
    comingUp: 'Coming up:',
    borders: 'Borders: CShapes 2.0 (ETH Zürich), CC BY-NC-SA 4.0',
    mapLicence: 'Map data and licence',
    languageFailed: 'The language could not be changed',
    phaseNotStarted: 'This phase could not be started',
    notExported: 'This timeline could not be exported',
    notImported: 'This file could not be imported',
    contentFailed: (status: number) => `Could not load the game content (${status})`,
    mapStatus: (status: number) => `Could not load the map (${status})`,
    mapDamaged: 'The map file is damaged',
  },

  menu: { start: 'Start screen', family: 'Family tree', countries: 'Countries', codex: 'Encyclopedia', settings: 'Settings', about: 'About' },

  top: {
    progress: (month: number, of: number) => `Phase progress: month ${month} of ${of}`,
    tension: 'Tension',
    divergence: (percent: number) => `Divergence ${percent}%`,
    decided: (decided: number, remaining: number) => `${decided} decided · about ${remaining} to go`,
    followed: (followed: number, of: number) => `Followed history ${followed} of ${of}`,
    menu: 'Game menu',
  },

  start: {
    intro: 'The war is over. As each crisis of the early Cold War arrives, you make the decision of whoever really faced it: follow history, or try one of the roads not taken. Every event explains why it happened, and the end of each phase compares your world with the real one.',
    notPersistent: 'This browser is not keeping saves (private browsing can do this). You can still play; export your timeline from the phase report to keep it.',
    who: 'Who do you decide for?',
    every: 'Every country.',
    everyHow: 'You make every decision, whoever really faced it.',
    oneHow: 'The other countries decide for themselves. You read what they do, and can answer when it touches you.',
    roleHint: 'This counts for a new world. A world that you continue keeps its choice.',
    phase: (id: number, name: string) => `Phase ${id}: ${name}`,
    notReady: 'No events are ready for this phase yet. Check back soon.',
    /** Shown where the language of the app is not yet that of the phase's events. */
    otherLanguage: '',
    begin: (first: boolean, month: string) => `${first ? 'Begin' : 'Start from history'} in ${month}`,
    continueWorld: 'Continue my world',
    finishFirst: (id: number) => `Finish phase ${id} to continue your own world here.`,
    import: 'Import a timeline file',
    more: 'More',
    research: 'About our research',
  },

  settings: {
    language: 'Language',
    textSize: 'Text size',
    sizes: { normal: 'Normal', large: 'Large', larger: 'Larger' },
    showHistorical: 'Show which option history took, before I choose',
    showHistoricalHint: 'Off by default, so you decide without knowing what really happened.',
    notPersistent: 'This browser does not keep settings, so they last until you close the page.',
  },

  about: {
    title: 'About GeoSim',
    what: 'GeoSim is a free, non-commercial game for learning how the post-war world was shaped. You make the decisions of the people who really faced each crisis, see what happened instead, and compare your world with history.',
    research: 'About our research',
    researchHow:
      'Every event is researched and drafted by an AI model from cited sources: official histories such as the U.S. State Department\'s Office of the Historian, UN and archive documents, scholarly sources and reputable encyclopedias. A separate AI fact-check pass then opens each source again and checks each claim. Unsupported claims are corrected or removed, and claims historians disagree about move to the "Historians debate" section. Only events that pass this check reach this site. The check is done by separate AI agents that see only the drafts and their sources, and every correction is checked again the same way.',
    researchSources: (version: string) =>
      `Every event lists its sources. Alternatives marked "What if" are speculative; the others were really debated at the time. Where only one was, the event says so and does not mark it. When an error is reported, the correction is checked the same way and released as a new content version. You are playing content version ${version}.`,
    /** How the texts came into this language. */
    translation: '',
    map: 'Map data',
    mapFrom: ['The country borders are derived from ', ' by the International Conflict Research group at ETH Zürich:'],
    licence: 'Licence: Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0), ',
    mapHow: ' GeoSim makes one map per phase, keeping only the units that exist during that phase (from September 1945 onwards), reduces their dates to months, keeps only their code, name and dates, and simplifies the shapes. The derived maps are shared under the same licence; see the ',
    mapNotice: 'map data notice',
    mistake: 'Found a mistake?',
    mistakeHow: '(opens a GitHub issue form; you need a free GitHub account).',
  },

  dialogs: {
    family: 'The family tree of your world',
    familyEmpty: 'So far your world has gone the way of history. When a decision changes what comes, it will stand here.',
    restore: 'This save needs attention',
    restoreReplay: 'Replay from the last valid point, or start fresh?',
    restoreAgain: 'You can start this phase again from the beginning.',
    replay: 'Replay from the last valid point',
    fresh: 'Start fresh',
    conflict: 'You already have this timeline',
    conflictHow: (phases: number[]) =>
      `Your own save of ${phases.length === 1 ? `phase ${phases[0]}` : `phases ${phases.slice(0, -1).join(', ')} and ${phases[phases.length - 1]}`} holds other decisions than the file. Replacing it loses them for good.`,
    keepBoth: 'Keep both',
    replace: 'Replace mine',
    ok: 'OK',
    close: 'Close',
  },

  codex: {
    kinds: KINDS,
    all: '← All entries',
    empty: 'No encyclopedia entries yet.',
    open: (text: string, title: string) => `${text}: open “${title}” in the encyclopedia`,
  },

  country: {
    bloc: 'Bloc',
    government: 'Government',
    stability: 'Stability',
    economy: 'Economy',
    military: 'Military',
    freedom: 'Freedom',
    population: 'Population',
    millions: (n: number) => `${n} million`,
    nuclear: 'Nuclear weapons',
    yes: 'Yes',
    no: 'No',
    untracked: 'GeoSim does not track values for this country yet.',
    recent: 'Recent events',
    none: 'No decided events involve this country yet.',
    all: 'All countries',
  },

  changes: {
    world: { tension: 'Tension', nuclearRisk: 'Nuclear risk', decolonization: 'Decolonization' },
    ofCountry: (name: string, value: CountryValue) => `${name} ${VALUES[value]}`,
    relations: (a: string, b: string) => `${a}–${b} relations`,
  },

  map: {
    label: 'World map',
    locator: 'Where this happens',
    other: 'Other',
    war: 'War',
    trouble: 'Close to falling apart',
  },

  event: {
    draft: 'Draft',
    decideAs: 'You decide as:',
    back: 'Back to the map',
    readFull: 'Read the full context',
    meanwhile: 'Meanwhile',
    moreChanges: (n: number) => `And ${n} more changes.`,
    becauseTag: (byOthers: boolean): string => (byOthers ? 'How it came about' : 'Because of you'),
    because: (year: string, by: string | null, option: string, event: string) => `In ${year} ${by ?? 'you'} decided: “${option}” (${event}). In real history this did not come about.`,
    earlier: 'How it came to this',
    earlierDecision: (month: string, title: string, ends: boolean, decision: string) => `${month}, ${title}${ends ? '' : ':'} “${decision}”.`,
    inCodex: 'In the encyclopedia:',
    people: 'Key people',
    options: 'Your options',
    onlyOne: "Our sources show only one of these options being seriously considered at the time. We don't say which, because that would give history away.",
    historical: 'Historical',
    whatIf: 'What if',
    closed: 'Not possible in your world:',
    proposedBy: 'Proposed by',
    peek: 'Peek at what history chose',
    decide: ['Decide: ', '?'],
    noUndo: "This choice can't be undone.",
    confirm: 'Confirm',
  },

  reports: {
    title: 'Meanwhile in the world',
    more: 'Read more about it',
    others: 'What else could have been done',
    answer: 'This touches your country. Your answer:',
    pass: 'Let it pass',
  },

  result: {
    chose: 'You chose',
    news: 'What changed in the world',
    closed: (n: number) => `History takes another road here. As things stand, ${n === 1 ? 'one event' : `${n} events`} of history will not come.`,
    wentOn: 'How it went on in history',
    readOn: (year: string) => `Read on, from ${year}`,
    later: 'What came of it later in history',
  },

  family: {
    how: 'Which decision led to which. Under each you read how it went on in history, and what your world had instead.',
    drawing: 'Drawing the family tree of your world…',
    inHistory: 'In history',
    readOn: (from: string, to: string) => `Read on in history: ${from === to ? from : `${from} to ${to}`}`,
    ahead: 'What history still had in store, and will not come as things stand',
    line: (month: string, title: string, ends: boolean, option: string) => `${month}, ${title}${ends ? '' : ':'} “${option}”`,
    size: (came: number, never: number) => [came ? `led to ${count(came, 'event')}` : '', never ? `ruled out ${count(never, 'event')} of history` : ''].filter(Boolean).join(', '),
  },

  report: {
    title: (phase: string) => `${phase}: your world vs. history`,
    divergence: (percent: number) => `Divergence from history: ${percent}%`,
    columns: { indicator: 'Indicator', yours: 'Your world', history: 'History', compared: 'Compared with history' },
    indicators: INDICATORS,
    verdicts: { better: '▲ better', worse: '▼ worse', same: '= same' },
    lives: 'Whose lives changed most',
    values: { stability: 'stability', economy: 'economy', military: 'military', freedom: 'freedom' } as Record<string, string>,
    historyHad: (value: number) => `(history ${value})`,
    ownWay: 'Where your world went its own way',
    youChose: (month: string, chosen: string, historical: string) => `${month}: you chose “${chosen}”; history chose “${historical}”`,
    otherChose: (month: string, country: string, chosen: string, historical: string) => `${month}: ${country} chose “${chosen}”; in history it was “${historical}”`,
    missing: (fact: string) => `Missing from your world: ${fact}`,
    gained: (fact: string, cause: { option: string; month: string } | null) => `New in your world: ${fact}${cause ? `, because of “${cause.option}” (${cause.month})` : ''}`,
    exactly: (role: boolean): string => (role ? 'Your world followed history exactly.' : 'You followed history exactly.'),
    exportToKeep: 'This browser is not keeping saves. Export your timeline to keep this world.',
    worldIn: (month: string | null) => `Your world in ${month ?? 'the end'}`,
    lookBack: (years: string) => `Looking back: ${years}`,
    summary: (made: number, different: number, onlyHere: number): string => {
      if (different === 0 && onlyHere === 0) return `You made ${decisions(made)} and followed history every time. This is the world that people really made.`;
      const other = onlyHere === 0 ? '' : ` ${onlyHere === 1 ? 'One was' : `${onlyHere} were`} in events that history never had.`;
      return `You made ${decisions(made)}. ${different === 0 ? 'None' : different} differed from history.${other}`;
    },
    marks: 'Under each phase stand the choices that left the deepest marks on your world.',
    phase: (made: number, different: number, onlyHere: number): string =>
      different === 0 && onlyHere === 0 ? `${decisions(made)}, all as in history.` : `${decisions(made)}, ${different} different from history${onlyHere ? `, ${onlyHere} in events that history never had` : ''}.`,
    turning: (month: string, title: string, chosen: string, historical: string) => `${month}, ${title}: “${chosen}” instead of “${historical}”`,
    nobodyKnew: 'None of the people who really faced these decisions knew how they would end. History is what they chose, not the only thing that could have happened.',
    gameEnd: 'This was the last phase: the game ends here. Replay it, or start again from any phase to try another path.',
    continueTo: (phase: string) => `Continue to ${phase} with my world`,
    replay: 'Replay this phase',
    export: 'Export my timeline',
    start: 'Start screen',
  },

  saves: {
    title: 'Your saves',
    delete: 'Delete',
    keep: 'Keep',
    export: 'Export',
    resume: 'Resume',
    view: 'View report',
    resumeNamed: (finished: boolean, title: string) => `${finished ? 'View the report of' : 'Resume'} ${title}`,
    exportNamed: (title: string) => `Export ${title}`,
    deleteNamed: (title: string) => `Delete ${title}`,
    confirm: (n: number) => `Delete this save for good?${n === 0 ? '' : ` ${n} later-phase save${n === 1 ? '' : 's'} continue${n === 1 ? 's' : ''} from it and will no longer open.`}`,
    name: (phase: number, name: string, role: string | undefined) => `Phase ${phase}: ${name}${role ? `, as ${role}` : ''}`,
    state: (month: string | null, made: number) => `${month ?? 'Finished'} · ${decisions(made)}`,
    version: (version: string) => ` · made with content version ${version}`,
    phase: (id: number) => `Phase ${id}`,
    earlierDeleted: 'The earlier phase this save continues from has been deleted',
    gone: 'This save no longer exists',
    circular: 'This save continues itself',
    noMatch: 'This save no longer matches the game content',
    fit: (applied: number, of: number) => `${applied} of ${of} decisions still fit.`,
    otherVersion: (was: string, is: string, fit: string) => `This save was made with content version ${was}, and the game now uses ${is}. ${fit}`,
    doesNotMatch: (fit: string) => `This save does not match the game content. ${fit}`,
    cannotRebuild: (why: string) => `This save can't be rebuilt: ${why}`,
    onlyFinished: 'Only a finished phase can be continued',
  },
};

export type Texts = typeof en;
