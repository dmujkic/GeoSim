// Plays random games and prints how many events they get, which anchors they miss and why, and the worlds they end in:
//   npm run content:simulate -- --history=85 --phase=6 --flags=germany_neutral_1952,grishin_leader
// Options: --games=200, --history=<percent, or several: 85,70,45>, --seed=1, --phase=<details for this phase only>,
// --from=/--to= (count only events in these months), --flags= (split the games by these flags).
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { isYearMonth } from '@geosim/engine';
import { loadContent } from './loader';
import { formatSimulation, simulate } from './simulate';

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const text = { type: 'string' } as const;
const { values } = parseArgs({ options: { games: text, history: text, seed: text, phase: text, from: text, to: text, flags: text } });
const number = (name: string, value: string, min: number, max: number): number => {
  const n = Number(value);
  return value.trim() !== '' && Number.isInteger(n) && n >= min && n <= max ? n : fail(`--${name} must be a whole number from ${min} to ${max}`);
};
const games = number('games', values.games ?? '200', 1, 100_000);
const seed = number('seed', values.seed ?? '1', 0, 2 ** 31);
const shares = (values.history ?? '85').split(',').map((s) => number('history', s, 0, 100) / 100);
const phase = values.phase === undefined ? undefined : number('phase', values.phase, 1, 99);
for (const name of ['from', 'to'] as const) if (values[name] !== undefined && !isYearMonth(values[name])) fail(`--${name} must be a month such as 1992-01`);
const flags = values.flags?.split(',') ?? [];

const { bundle, issues } = await loadContent(fileURLToPath(new URL('../../../content/', import.meta.url)));
if (!bundle) fail(issues.map((i) => `${i.file ?? ''}: ${i.message}`).join('\n'));
for (const f of flags) if (!bundle.flags.some((x) => x.id === f)) fail(`Unknown flag "${f}"`);
if (phase !== undefined && !bundle.phases.some((p) => p.id === phase)) fail(`There is no phase ${phase}`);

for (const history of shares) {
  const opts = { games, history, seed, from: values.from, to: values.to, flags };
  console.log(`${formatSimulation(simulate(bundle, opts), opts, phase)}\n`);
}
