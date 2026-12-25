import type { ContentBundle, WorldState } from '@geosim/engine';
import { t } from '../i18n/language';

export interface ValueChange {
  label: string;
  delta: number;
}

const WORLD_KEYS = ['tension', 'nuclearRisk', 'decolonization'] as const;
const COUNTRY_KEYS = ['stability', 'economy', 'military', 'freedom', 'alignmentStrength'] as const;

export function valueChanges(before: WorldState, after: WorldState, content: ContentBundle): ValueChange[] {
  const name = (id: string) => content.countries.find((c) => c.id === id)?.name ?? id;
  const out: ValueChange[] = [];

  for (const key of WORLD_KEYS) {
    const delta = after.world[key] - before.world[key];
    if (delta !== 0) out.push({ label: t().changes.world[key], delta });
  }

  for (const [id, now] of Object.entries(after.countries)) {
    const then = before.countries[id];
    if (!then) continue;
    for (const key of COUNTRY_KEYS) {
      const delta = now[key] - then[key];
      if (delta !== 0) out.push({ label: t().changes.ofCountry(name(id), key), delta });
    }
  }

  const keys = [...new Set([...Object.keys(before.relations), ...Object.keys(after.relations)])].sort();
  for (const key of keys) {
    const delta = (after.relations[key] ?? 0) - (before.relations[key] ?? 0);
    if (delta === 0) continue;
    const [a = '', b = ''] = key.split(':');
    out.push({ label: t().changes.relations(name(a), name(b)), delta });
  }

  return out;
}
