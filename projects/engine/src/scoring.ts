import type { WorldState } from './types';
import { clamp } from './state';

export type IndicatorKey = 'peace' | 'prosperity' | 'stability' | 'freedom' | 'nuclearRisk';
export const INDICATOR_KEYS: readonly IndicatorKey[] = ['peace', 'prosperity', 'stability', 'freedom', 'nuclearRisk'];
export const LOWER_IS_BETTER: readonly IndicatorKey[] = ['nuclearRisk'];
export type Indicators = Record<IndicatorKey, number>;

export interface IndicatorComparison {
  key: IndicatorKey;
  player: number;
  history: number;
  verdict: 'better' | 'worse' | 'same';
}

function weighted(world: WorldState, key: 'economy' | 'stability' | 'freedom'): number {
  let total = 0;
  let sum = 0;
  for (const c of Object.values(world.countries)) {
    total += c.population;
    sum += c[key] * c.population;
  }
  return total ? sum / total : 0;
}

const score = (v: number) => Math.round(clamp(v, 0, 100));

export function indicators(world: WorldState): Indicators {
  const activeWars = world.wars.filter((w) => w.end === undefined).length;
  const casualties = world.wars.reduce((s, w) => s + w.casualties, 0);
  const nuclearPowers = Object.values(world.countries).filter((c) => c.nuclear).length;
  return {
    peace: score(100 - 0.5 * world.world.tension - Math.min(40, casualties / 1_000_000) - 5 * activeWars),
    prosperity: score(weighted(world, 'economy')),
    stability: score(weighted(world, 'stability') - 3 * activeWars),
    freedom: score(weighted(world, 'freedom')),
    nuclearRisk: score(0.7 * world.world.nuclearRisk + 6 * nuclearPowers),
  };
}

export function compareIndicators(player: Indicators, history: Indicators): IndicatorComparison[] {
  return INDICATOR_KEYS.map((key) => {
    const diff = player[key] - history[key];
    const signed = LOWER_IS_BETTER.includes(key) ? -diff : diff;
    return { key, player: player[key], history: history[key], verdict: signed === 0 ? 'same' : signed > 0 ? 'better' : 'worse' };
  });
}
