import type { WorldState } from '../src/types';

export function makeWorld(overrides: Partial<WorldState> = {}): WorldState {
  return {
    date: '1945-09',
    phase: 1,
    countries: {
      USA: { stability: 80, economy: 85, military: 90, freedom: 80, alignment: 'west', alignmentStrength: 100, government: 'democracy', population: 140, nuclear: true },
      SUN: { stability: 70, economy: 40, military: 95, freedom: 10, alignment: 'east', alignmentStrength: 100, government: 'communist', population: 170, nuclear: false },
      DEU: { stability: 40, economy: 20, military: 0, freedom: 30, alignment: 'nonaligned', alignmentStrength: 0, government: 'occupied', population: 65, nuclear: false },
    },
    world: { tension: 30, nuclearRisk: 20, decolonization: 10 },
    flags: [],
    flagSources: {},
    relations: { 'SUN:USA': 20 },
    wars: [],
    pending: [],
    log: [],
    firedEvents: [],
    firedSlots: [],
    ...overrides,
  };
}
