import type { ContentBundle, EventDef, PhaseDef } from './types';
import { EngineError } from './state';

export function getPhase(content: ContentBundle, id: number): PhaseDef {
  const phase = content.phases.find((p) => p.id === id);
  if (!phase) throw new EngineError(`Unknown phase ${id}`);
  return phase;
}

export function getEvent(content: ContentBundle, id: string): EventDef {
  const event = content.events.find((e) => e.id === id);
  if (!event) throw new EngineError(`Unknown event "${id}"`);
  return event;
}
