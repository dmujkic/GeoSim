import type { Condition, WorldState } from './types';
import { getValue, hasFlag, EngineError } from './state';

export function evaluate(cond: Condition | undefined, world: WorldState): boolean {
  if (!cond) return true;
  if ('all' in cond) return cond.all.every((c) => evaluate(c, world));
  if ('any' in cond) return cond.any.some((c) => evaluate(c, world));
  if ('not' in cond) return !evaluate(cond.not, world);
  if ('flag' in cond) return hasFlag(world, cond.flag);
  if ('var' in cond) {
    const v = getValue(world, cond.var);
    if (cond.eq !== undefined && v !== cond.eq) return false;
    if (cond.gte !== undefined && !(typeof v === 'number' && v >= cond.gte)) return false;
    if (cond.lte !== undefined && !(typeof v === 'number' && v <= cond.lte)) return false;
    return true;
  }
  throw new EngineError(`Unknown condition: ${JSON.stringify(cond)}`);
}

/** How specific a condition is: the number of leaf checks (an "any" counts as its least specific branch). */
export function specificity(cond: Condition | undefined): number {
  if (!cond) return 0;
  if ('all' in cond) return cond.all.reduce((n, c) => n + specificity(c), 0);
  if ('any' in cond) return cond.any.length ? Math.min(...cond.any.map(specificity)) : 0;
  if ('not' in cond) return specificity(cond.not);
  return 1;
}
