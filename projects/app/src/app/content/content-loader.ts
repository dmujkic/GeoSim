import type { ContentBundle } from '@geosim/engine';
import { CONTENT_URL } from '../config';
import { language, t } from '../i18n/language';

export async function loadContent(url = CONTENT_URL[language()]): Promise<ContentBundle> {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(t().app.contentFailed(res.status));
  return (await res.json()) as ContentBundle;
}
