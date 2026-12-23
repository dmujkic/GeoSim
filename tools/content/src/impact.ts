import { compareYM, type Condition, type ContentBundle, type EventDef, type OptionDef } from '@geosim/engine';

/** Flags a condition reads. */
function flagsRead(c: Condition | undefined, out: Set<string>): Set<string> {
  if (!c) return out;
  if ('all' in c) c.all.forEach((x) => flagsRead(x, out));
  else if ('any' in c) c.any.forEach((x) => flagsRead(x, out));
  else if ('not' in c) flagsRead(c.not, out);
  else if ('flag' in c) out.add(c.flag);
  return out;
}

/** Flags an event reads: to fire, to open options, to pick branches and to show "In your world" notes. */
export function eventReads(e: EventDef): Set<string> {
  const out = flagsRead(e.requires, new Set());
  for (const n of e.inYourWorld ?? []) flagsRead(n.if, out);
  for (const o of e.options) {
    flagsRead(o.requires, out);
    for (const br of o.branches ?? []) flagsRead(br.if, out);
  }
  return out;
}

const set = (o: OptionDef) => [...(o.setFlags ?? []), ...(o.later ?? []).flatMap((l) => l.setFlags ?? []), ...(o.branches ?? []).flatMap((b) => b.setFlags ?? [])];
const cleared = (o: OptionDef) => [...(o.clearFlags ?? []), ...(o.later ?? []).flatMap((l) => l.clearFlags ?? []), ...(o.branches ?? []).flatMap((b) => b.clearFlags ?? [])];

/** Flags in one list and not the other. */
const diff = (a: string[], b: string[]) => {
  const sa = new Set(a);
  const sb = new Set(b);
  return [...sa].filter((f) => !sb.has(f)).concat([...sb].filter((f) => !sa.has(f)));
};

/**
 * Options that change no later event: no flag they set or clear differently from the historical option
 * (or, for events without one, at all) is read by another event that can still come (its window ends on or
 * after the option's window starts), by a map unit shown from then on or by the epilogue of the last phase. Such a choice moves numbers only;
 * nothing later fires, closes or reads differently because of it. Events with a single option offer no choice
 * and are skipped. Pass the bundle that will ship: under `--production` the draft events are already left
 * out, so readers that exist only in drafts do not count.
 */
export function choicesWithoutConsequence(b: ContentBundle): { event: EventDef; option: OptionDef }[] {
  const readers = new Map<string, { id: string; to: string }[]>();
  const add = (flag: string, id: string, to: string) => (readers.get(flag) ?? readers.set(flag, []).get(flag)!).push({ id, to });
  for (const e of b.events) for (const f of eventReads(e)) add(f, e.id, e.window.to);
  for (const u of b.mapUnits ?? []) if (u.ifFlag) add(u.ifFlag, '(map)', u.to ?? '9999-12');
  for (const p of b.phases) for (const topic of p.epilogue ?? []) for (const t of topic.texts) for (const f of flagsRead(t.if, new Set())) add(f, '(epilogue)', p.end);
  const out: { event: EventDef; option: OptionDef }[] = [];
  for (const e of b.events) {
    if (e.options.length < 2) continue; // a single option is no choice
    const h = e.options.find((o) => o.historical);
    for (const o of e.options) {
      if (o === h) continue;
      const differing = [...diff(set(o), h ? set(h) : []), ...diff(cleared(o), h ? cleared(h) : [])];
      const readLater = (f: string) => (readers.get(f) ?? []).some((r) => r.id !== e.id && compareYM(r.to, e.window.from) >= 0);
      if (!differing.some(readLater)) out.push({ event: e, option: o });
    }
  }
  return out;
}
