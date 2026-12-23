import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import type { ContentBundle } from '@geosim/engine';
import { explorePhase } from './explore';

export type Explorations = Map<number, ReturnType<typeof explorePhase>>;

/**
 * Explores every phase, on as many threads as the machine has (at most four). Late phases take longest, because each
 * starts from the ends of the ones before, so each of the last ones gets a thread of its own and the rest share one.
 * The results are the same as those of `explorePhase` one after another.
 */
export async function exploreAll(content: ContentBundle, threads = Math.min(4, availableParallelism())): Promise<Explorations> {
  const ids = content.phases.map((p) => p.id).sort((a, b) => a - b);
  if (threads < 2 || ids.length < 2) return new Map(ids.map((id) => [id, explorePhase(content, id)]));
  const alone = ids.slice(-(threads - 1));
  const groups = [ids.slice(0, ids.length - alone.length), ...alone.map((id) => [id])].filter((g) => g.length > 0);
  const parts = await Promise.all(groups.map((phases) => new Promise<[number, ReturnType<typeof explorePhase>][]>((resolve, reject) => {
    const worker = new Worker(new URL('./explore-worker.ts', import.meta.url), { workerData: { content, phases } });
    worker.once('message', resolve);
    worker.once('error', reject);
    worker.once('exit', (code) => code !== 0 && reject(new Error(`Exploring phases ${phases.join(', ')} stopped with code ${code}`)));
  })));
  return new Map(parts.flat());
}
