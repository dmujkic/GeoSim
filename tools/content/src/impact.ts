import type { Condition, ContentBundle, EventDef, OptionDef } from '@geosim/engine';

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

/**
 * Options that change no later event: no flag they set or clear differently from the historical option
 * (or, for events without one, at all) is read by another event or a map unit. Such a choice moves numbers
 * only; nothing later fires, closes or reads differently because of it.
 */
export function choicesWithoutConsequence(b: ContentBundle): { event: EventDef; option: OptionDef }[] {
  const readers = new Map<string, Set<string>>();
  for (const e of b.events) for (const f of eventReads(e)) (readers.get(f) ?? readers.set(f, new Set()).get(f)!).add(e.id);
  for (const u of b.mapUnits ?? []) if (u.ifFlag) (readers.get(u.ifFlag) ?? readers.set(u.ifFlag, new Set()).get(u.ifFlag)!).add('(map)');
  const out: { event: EventDef; option: OptionDef }[] = [];
  for (const e of b.events) {
    const h = e.options.find((o) => o.historical);
    for (const o of e.options) {
      if (o === h) continue;
      const hs = new Set(h ? set(h) : []);
      const os = new Set(set(o));
      const differing = [...os].filter((f) => !hs.has(f)).concat([...hs].filter((f) => !os.has(f)), cleared(o), h ? cleared(h) : []);
      if (!differing.some((f) => [...(readers.get(f) ?? [])].some((r) => r !== e.id))) out.push({ event: e, option: o });
    }
  }
  return out;
}
