import type { Texts } from './en';

/** Croatian counts in three forms: 1 odluka, 2 odluke, 5 odluka; 11 to 14 go with the last. */
export function counted(n: number, one: string, few: string, many: string): string {
  const [tens, last] = [n % 100, n % 10];
  return `${n} ${tens >= 11 && tens <= 14 ? many : last === 1 ? one : last >= 2 && last <= 4 ? few : many}`;
}
const decisions = (n: number) => counted(n, 'odluka', 'odluke', 'odluka');
const IN_MONTH = ['siječnju', 'veljači', 'ožujku', 'travnju', 'svibnju', 'lipnju', 'srpnju', 'kolovozu', 'rujnu', 'listopadu', 'studenome', 'prosincu'];
const VALUES = { stability: 'stabilnost', economy: 'gospodarstvo', military: 'vojska', freedom: 'sloboda', alignmentStrength: 'vezanost uz blok' };

/** The player is addressed as "ti", in forms that do not tell a man from a woman. */
export const hr: Texts = {
  months: ['siječanj', 'veljača', 'ožujak', 'travanj', 'svibanj', 'lipanj', 'srpanj', 'kolovoz', 'rujan', 'listopad', 'studeni', 'prosinac'],
  month: (name, year) => `${name} ${year}.`,
  inMonth: (month, year) => `${IN_MONTH[month] ?? ''} ${year}.`.trim(),
  quote: (text) => `„${text}”`,
  blocs: { west: 'Zapad', east: 'Istok', nonaligned: 'Neutralni / nesvrstani' },

  common: {
    settings: 'Postavke',
    cancel: 'Odustani',
    continue: 'Nastavi',
    reportError: 'Prijavi pogrešku',
    whyNow: 'Zašto baš sada?',
    background: 'Pozadina',
    whatHappened: 'Što se stvarno dogodilo',
    debate: 'O čemu se povjesničari spore',
    sources: 'Izvori',
    inYourWorld: 'U tvojem svijetu',
    notKeeping: 'Ovaj preglednik ne čuva spremljene igre.',
  },

  app: {
    couldNotStart: 'GeoSim se nije mogao pokrenuti',
    loading: 'Učitavanje…',
    mapFailed: (error) => `Karta se nije mogla učitati (${error}).`,
    retry: 'Pokušaj ponovno',
    comingUp: 'Uskoro:',
    borders: 'Granice: CShapes 2.0 (ETH Zürich), CC BY-NC-SA 4.0',
    mapLicence: 'Podaci o karti i licencija',
    languageFailed: 'Jezik se nije mogao promijeniti',
    phaseNotStarted: 'Ova se faza nije mogla pokrenuti',
    notExported: 'Ova se vremenska crta nije mogla izvesti',
    notImported: 'Ova se datoteka nije mogla uvesti',
    contentFailed: (status) => `Sadržaj igre nije se mogao učitati (${status})`,
    mapStatus: (status) => `Karta se nije mogla učitati (${status})`,
    mapDamaged: 'Datoteka s kartom je oštećena',
  },

  menu: { start: 'Početni zaslon', family: 'Obiteljsko stablo', countries: 'Zemlje', codex: 'Enciklopedija', settings: 'Postavke', about: 'O igri' },

  top: {
    progress: (month, of) => `Napredak faze: ${month}. mjesec od ${of}`,
    tension: 'Napetost',
    divergence: (percent) => `Odstupanje ${percent} %`,
    decided: (decided, remaining) => `Donesene odluke: ${decided} · preostalo oko ${remaining}`,
    followed: (followed, of) => `Kao u povijesti: ${followed} od ${of}`,
    menu: 'Izbornik igre',
  },

  start: {
    intro: 'Rat je završio. Kako dolazi koja kriza ranoga Hladnog rata, donosiš odluku umjesto onoga tko se s njom doista suočio: slijedi povijest ili kreni jednim od putova kojima se nije pošlo. Svaki događaj objašnjava zašto je do njega došlo, a na kraju svake faze tvoj se svijet uspoređuje sa stvarnim.',
    notPersistent: 'Ovaj preglednik ne čuva spremljene igre (to se zna dogoditi u privatnom načinu rada). Svejedno možeš igrati; ako želiš sačuvati svoj svijet, izvezi vremensku crtu iz izvještaja o fazi.',
    who: 'Za koga odlučuješ?',
    every: 'Za sve zemlje.',
    everyHow: 'Donosiš svaku odluku, bez obzira na to tko se s njom doista suočio.',
    oneHow: 'Ostale zemlje odlučuju same. Čitaš što čine i možeš odgovoriti kad se to tiče tvoje zemlje.',
    roleHint: 'To vrijedi za novi svijet. Svijet koji nastavljaš zadržava svoj izbor.',
    phase: (id, name) => `${id}. faza: ${name}`,
    notReady: 'Za ovu fazu još nema događaja. Navrati uskoro.',
    otherLanguage: 'Događaji ove faze zasad su na engleskom; prijevod je u izradi.',
    begin: (first, month) => `${first ? 'Počni' : 'Počni od stvarne povijesti'} u ${month}`,
    continueWorld: 'Nastavi moj svijet',
    finishFirst: (id) => `Kad završiš ${id}. fazu, ovdje možeš nastaviti vlastiti svijet.`,
    import: 'Uvezi datoteku s vremenskom crtom',
    more: 'Više',
    research: 'O našem istraživanju',
  },

  settings: {
    language: 'Jezik',
    textSize: 'Veličina teksta',
    sizes: { normal: 'Uobičajena', large: 'Velika', larger: 'Još veća' },
    showHistorical: 'Pokaži mi prije odluke što je izabrala povijest',
    showHistoricalHint: 'Inače je isključeno, pa odlučuješ ne znajući što se stvarno dogodilo.',
    notPersistent: 'Ovaj preglednik ne čuva postavke, pa vrijede dok ne zatvoriš stranicu.',
  },

  about: {
    title: 'O igri GeoSim',
    what: 'GeoSim je besplatna, nekomercijalna igra u kojoj se uči kako je oblikovan poslijeratni svijet. Donosiš odluke umjesto ljudi koji su se s pojedinom krizom doista suočili, vidiš što se stvarno dogodilo i uspoređuješ svoj svijet s poviješću.',
    research: 'O našem istraživanju',
    researchHow:
      'Svaki događaj istražuje i piše model umjetne inteligencije na temelju navedenih izvora: službenih povijesti poput one Ureda povjesničara američkog State Departmenta, dokumenata UN-a i arhiva, znanstvenih radova i pouzdanih enciklopedija. Zatim se u zasebnoj provjeri, koju također obavlja umjetna inteligencija, svaki izvor ponovno otvara i provjerava se svaka tvrdnja. Tvrdnje bez potpore u izvorima ispravljaju se ili brišu, a one o kojima se povjesničari ne slažu prelaze u odjeljak „O čemu se povjesničari spore”. Na ovu stranicu dospijevaju samo događaji koji prođu tu provjeru. Obavljaju je zasebni agenti umjetne inteligencije koji vide samo nacrte i njihove izvore, a svaki se ispravak ponovno provjerava na isti način.',
    researchSources: (version) =>
      `Uz svaki događaj navedeni su izvori. Mogućnosti s oznakom „Što da” nagađanja su; o ostalima se u ono vrijeme doista raspravljalo. Gdje se raspravljalo samo o jednoj, događaj to kaže i ne označava je. Kad se prijavi pogreška, ispravak se provjerava na isti način i objavljuje kao nova inačica sadržaja. Igraš inačicu sadržaja ${version}.`,
    translation: 'Hrvatski prijevod izradio je model umjetne inteligencije iz engleskog izvornika. Izvori su navedeni na jeziku na kojem su objavljeni. Ako ti neka rečenica zvuči čudno ili je netočna, prijavi je.',
    map: 'Podaci o karti',
    mapFrom: ['Granice zemalja preuzete su iz skupa podataka ', ' istraživačke skupine International Conflict Research s ETH-a Zürich:'],
    licence: 'Licencija: Creative Commons Imenovanje-Nekomercijalno-Dijeli pod istim uvjetima 4.0 međunarodna (CC BY-NC-SA 4.0), ',
    mapHow: ' GeoSim za svaku fazu izrađuje zasebnu kartu: zadržava samo jedinice koje postoje u toj fazi (od rujna 1945. nadalje), datume svodi na mjesece, čuva samo oznaku, naziv i datume te pojednostavnjuje oblike. Izvedene karte dijele se pod istom licencijom; pogledaj ',
    mapNotice: 'obavijest o podacima karte',
    mistake: 'Našla se pogreška?',
    mistakeHow: '(otvara obrazac na GitHubu; potreban je besplatan GitHub račun).',
  },

  dialogs: {
    family: 'Obiteljsko stablo tvojega svijeta',
    familyEmpty: 'Tvoj svijet zasad ide putem povijesti. Kad neka odluka promijeni ono što slijedi, pojavit će se ovdje.',
    restore: 'S ovom spremljenom igrom nešto nije u redu',
    restoreReplay: 'Želiš li nastaviti od posljednjega ispravnog mjesta ili početi iznova?',
    restoreAgain: 'Ovu fazu možeš ponovno početi od početka.',
    replay: 'Nastavi od posljednjega ispravnog mjesta',
    fresh: 'Počni iznova',
    conflict: 'Ova vremenska crta već postoji',
    conflictHow: (phases) =>
      `Tvoja spremljena igra (${phases.length === 1 ? `${phases[0]}. faza` : `${phases.slice(0, -1).map((p) => `${p}.`).join(', ')} i ${phases[phases.length - 1]}. faza`}) sadrži druge odluke nego datoteka. Ako je zamijeniš, te su odluke zauvijek izgubljene.`,
    keepBoth: 'Zadrži obje',
    replace: 'Zamijeni moju',
    ok: 'U redu',
    close: 'Zatvori',
  },

  codex: {
    kinds: {
      person: { many: 'Osobe', one: 'Osoba' },
      term: { many: 'Pojmovi', one: 'Pojam' },
      organization: { many: 'Organizacije', one: 'Organizacija' },
      place: { many: 'Mjesta', one: 'Mjesto' },
    },
    all: '← Sve natuknice',
    empty: 'U enciklopediji još nema natuknica.',
    open: (text, title) => `${text}: otvori „${title}” u enciklopediji`,
  },

  country: {
    bloc: 'Blok',
    government: 'Vlast',
    stability: 'Stabilnost',
    economy: 'Gospodarstvo',
    military: 'Vojska',
    freedom: 'Sloboda',
    population: 'Stanovništvo',
    millions: (n) => `${String(n).replace('.', ',')} mil.`,
    nuclear: 'Nuklearno oružje',
    yes: 'Da',
    no: 'Ne',
    untracked: 'GeoSim za ovu zemlju još ne prati vrijednosti.',
    recent: 'Nedavni događaji',
    none: 'Još nema odluka koje se tiču ove zemlje.',
    all: 'Sve zemlje',
  },

  changes: {
    world: { tension: 'Napetost', nuclearRisk: 'Opasnost od nuklearnog rata', decolonization: 'Dekolonizacija' },
    ofCountry: (name, value) => `${name}, ${VALUES[value]}:`,
    relations: (a, b) => `Odnosi ${a} – ${b}:`,
  },

  map: { label: 'Karta svijeta', locator: 'Gdje se to događa', other: 'Ostalo', war: 'Rat', trouble: 'Pred raspadom' },

  event: {
    draft: 'Nacrt',
    decideAs: 'Odlučuješ kao:',
    back: 'Natrag na kartu',
    readFull: 'Pročitaj cijeli kontekst',
    meanwhile: 'U međuvremenu',
    moreChanges: (n) => `I još ${counted(n, 'promjena', 'promjene', 'promjena')}.`,
    becauseTag: (byOthers) => (byOthers ? 'Kako je do toga došlo' : 'Zbog tvoje odluke'),
    because: (year, by, option, event) => `${by ? `Odluka iz ${year}. (${by})` : `Tvoja odluka iz ${year}.`}: „${option}” (${event}). U stvarnoj povijesti do ovoga nije došlo.`,
    earlier: 'Kako je došlo do ovoga',
    earlierDecision: (month, title, ends, decision) => `${month}, ${title}${ends ? '' : ':'} „${decision}”.`,
    inCodex: 'U enciklopediji:',
    people: 'Ključne osobe',
    options: 'Tvoje mogućnosti',
    onlyOne: 'Prema našim izvorima u ono se vrijeme ozbiljno razmatrala samo jedna od ovih mogućnosti. Ne kažemo koja, jer bi to odalo što je izabrala povijest.',
    historical: 'Povijesna odluka',
    whatIf: 'Što da',
    closed: 'U tvojem svijetu to nije moguće:',
    proposedBy: 'Tko je to predlagao:',
    peek: 'Zaviri što je izabrala povijest',
    decide: ['Tvoja odluka: ', '?'],
    noUndo: 'Ova se odluka ne može poništiti.',
    confirm: 'Potvrdi',
  },

  reports: {
    title: 'U međuvremenu u svijetu',
    more: 'Pročitaj više o tome',
    others: 'Što se još moglo učiniti',
    answer: 'Ovo se tiče tvoje zemlje. Tvoj odgovor:',
    pass: 'Prijeđi preko toga',
  },

  result: {
    chose: 'Tvoja odluka',
    news: 'Što se promijenilo u svijetu',
    closed: (n) => `Povijest ovdje kreće drugim putem. Kako sada stoje stvari, izostat će ${counted(n, 'povijesni događaj', 'povijesna događaja', 'povijesnih događaja')}.`,
    wentOn: 'Kako je to teklo u povijesti',
    readOn: (year) => `Čitaj dalje, od ${year}.`,
    later: 'Što je iz toga poslije proizašlo u povijesti',
  },

  family: {
    how: 'Koja je odluka dovela do koje. Pod svakom piše kako je to teklo u povijesti i što se umjesto toga dogodilo u tvojem svijetu.',
    drawing: 'Crta se obiteljsko stablo tvojega svijeta…',
    inHistory: 'U povijesti',
    readOn: (from, to) => `Čitaj dalje o povijesti: ${from === to ? `${from}.` : `od ${from}. do ${to}.`}`,
    ahead: 'Što je povijest još donijela, a kako sada stoje stvari neće doći',
    line: (month, title, ends, option) => `${month}, ${title}${ends ? '' : ':'} „${option}”`,
    size: (came, never) =>
      [came ? `novi događaji: ${came}` : '', never ? `izostali povijesni događaji: ${never}` : ''].filter(Boolean).join(', '),
  },

  report: {
    title: (phase) => `${phase}: tvoj svijet i povijest`,
    divergence: (percent) => `Odstupanje od povijesti: ${percent} %`,
    columns: { indicator: 'Pokazatelj', yours: 'Tvoj svijet', history: 'Povijest', compared: 'U usporedbi s poviješću' },
    indicators: { peace: 'Mir', prosperity: 'Blagostanje', stability: 'Stabilnost', freedom: 'Sloboda', nuclearRisk: 'Opasnost od nuklearnog rata (manje je bolje)' },
    verdicts: { better: '▲ bolje', worse: '▼ lošije', same: '= jednako' },
    lives: 'Gdje se život najviše promijenio',
    values: { stability: 'stabilnost', economy: 'gospodarstvo', military: 'vojska', freedom: 'sloboda' },
    historyHad: (value) => `(povijest ${value})`,
    ownWay: 'Gdje je tvoj svijet krenuo svojim putem',
    youChose: (month, chosen, historical) => `${month}: tvoja odluka „${chosen}”; odluka povijesti „${historical}”`,
    otherChose: (month, country, chosen, historical) => `${month}, ${country}: odluka „${chosen}”; u povijesti „${historical}”`,
    missing: (fact) => `Čega u tvojem svijetu nema: ${fact}`,
    gained: (fact, cause) => `Novo u tvojem svijetu: ${fact}${cause ? `, zbog odluke „${cause.option}” (${cause.month})` : ''}`,
    exactly: (role) => (role ? 'Tvoj je svijet točno slijedio povijest.' : 'Sve tvoje odluke bile su kao u povijesti.'),
    exportToKeep: 'Ovaj preglednik ne čuva spremljene igre. Izvezi vremensku crtu ako želiš sačuvati ovaj svijet.',
    worldIn: (month) => (month ? `Tvoj svijet, ${month}` : 'Tvoj svijet na kraju'),
    lookBack: (years) => `Pogled unatrag: ${years}`,
    summary: (made, different, onlyHere) => {
      if (different === 0 && onlyHere === 0) return `Donesene odluke: ${made}, i svaka je bila kao u povijesti. To je svijet koji su ljudi doista stvorili.`;
      return `Donesene odluke: ${made}. Drukčije nego u povijesti: ${different}.${onlyHere ? ` U događajima kojih u povijesti nije bilo: ${onlyHere}.` : ''}`;
    },
    marks: 'Pod svakom fazom stoje odluke koje su ostavile najdublji trag u tvojem svijetu.',
    phase: (made, different, onlyHere) =>
      different === 0 && onlyHere === 0 ? `${decisions(made)}, sve kao u povijesti.` : `${decisions(made)}; drukčije nego u povijesti: ${different}${onlyHere ? `; u događajima kojih u povijesti nije bilo: ${onlyHere}` : ''}.`,
    turning: (month, title, chosen, historical) => `${month}, ${title}: „${chosen}” umjesto „${historical}”`,
    nobodyKnew: 'Nitko od ljudi koji su se doista suočili s ovim odlukama nije znao kako će završiti. Povijest je ono što su izabrali, a ne jedino što se moglo dogoditi.',
    gameEnd: 'To je bila posljednja faza: igra ovdje završava. Odigraj je ponovno ili počni iznova od bilo koje faze i isprobaj drugi put.',
    continueTo: (phase) => `Nastavi sa svojim svijetom: ${phase}`,
    replay: 'Ponovi ovu fazu',
    export: 'Izvezi moju vremensku crtu',
    start: 'Početni zaslon',
  },

  saves: {
    title: 'Tvoje spremljene igre',
    delete: 'Izbriši',
    keep: 'Zadrži',
    export: 'Izvezi',
    resume: 'Nastavi',
    view: 'Pogledaj izvještaj',
    resumeNamed: (finished, title) => `${finished ? 'Pogledaj izvještaj' : 'Nastavi'}: ${title}`,
    exportNamed: (title) => `Izvezi: ${title}`,
    deleteNamed: (title) => `Izbriši: ${title}`,
    confirm: (n) => `Zauvijek izbrisati ovu spremljenu igru?${n === 0 ? '' : ` Na nju se ${n === 1 ? 'nastavlja' : 'nastavljaju'} ${counted(n, 'igra', 'igre', 'igara')} iz kasnijih faza i više se neće moći otvoriti.`}`,
    name: (phase, name, role) => `${phase}. faza: ${name}${role ? ` (${role})` : ''}`,
    state: (month, made) => `${month ?? 'Završeno'} · ${decisions(made)}`,
    version: (version) => ` · izrađeno s inačicom sadržaja ${version}`,
    phase: (id) => `${id}. faza`,
    earlierDeleted: 'Ranija faza na koju se ova igra nastavlja izbrisana je',
    gone: 'Ova spremljena igra više ne postoji',
    circular: 'Ova se spremljena igra nastavlja sama na sebe',
    noMatch: 'Ova spremljena igra više ne odgovara sadržaju igre',
    fit: (applied, of) => `Odluke koje se još uklapaju: ${applied} od ${of}.`,
    otherVersion: (was, is, fit) => `Ova je igra spremljena s inačicom sadržaja ${was}, a sada se koristi ${is}. ${fit}`,
    doesNotMatch: (fit) => `Ova spremljena igra ne odgovara sadržaju igre. ${fit}`,
    cannotRebuild: (why) => `Ova se spremljena igra ne može obnoviti: ${why}`,
    onlyFinished: 'Nastaviti se može samo završena faza',
  },
};
