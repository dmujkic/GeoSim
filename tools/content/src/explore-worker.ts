import { parentPort, workerData } from 'node:worker_threads';
import type { ContentBundle } from '@geosim/engine';
import { explorePhase } from './explore';

const { content, phases } = workerData as { content: ContentBundle; phases: number[] };
parentPort!.postMessage(phases.map((id) => [id, explorePhase(content, id)] as const));
