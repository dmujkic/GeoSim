import type { ContentBundle } from '@geosim/engine';
import { CONTENT_URL } from '../config';

export async function loadContent(url = CONTENT_URL): Promise<ContentBundle> {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Could not load the game content (${res.status})`);
  return (await res.json()) as ContentBundle;
}
