import type { ContentBundle, WorldState } from '@geosim/engine';

export interface ValueChange {
  label: string;
  delta: number;
}

const WORLD_LABELS = { tension: 'Tension', nuclearRisk: 'Nuclear risk', decolonization: 'Decolonization' } as const;
const COUNTRY_LABELS = {
  stability: 'stability',
  economy: 'economy',
  military: 'military',
  freedom: 'freedom',
  alignmentStrength: 'alignment strength',
} as const;

export function valueChanges(before: WorldState, after: WorldState, content: ContentBundle): ValueChange[] {
  const name = (id: string) => content.countries.find((c) => c.id === id)?.name ?? id;
  const out: ValueChange[] = [];

  for (const key of Object.keys(WORLD_LABELS) as (keyof typeof WORLD_LABELS)[]) {
    const delta = after.world[key] - before.world[key];
    if (delta !== 0) out.push({ label: WORLD_LABELS[key], delta });
  }

  for (const [id, now] of Object.entries(after.countries)) {
    const then = before.countries[id];
    if (!then) continue;
    for (const key of Object.keys(COUNTRY_LABELS) as (keyof typeof COUNTRY_LABELS)[]) {
      const delta = now[key] - then[key];
      if (delta !== 0) out.push({ label: `${name(id)} ${COUNTRY_LABELS[key]}`, delta });
    }
  }

  const keys = [...new Set([...Object.keys(before.relations), ...Object.keys(after.relations)])].sort();
  for (const key of keys) {
    const delta = (after.relations[key] ?? 0) - (before.relations[key] ?? 0);
    if (delta === 0) continue;
    const [a = '', b = ''] = key.split(':');
    out.push({ label: `${name(a)}–${name(b)} relations`, delta });
  }

  return out;
}
