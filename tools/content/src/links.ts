import type { ContentBundle } from '@geosim/engine';

export type LinkStatus =
  /** The page answered. */
  | 'ok'
  /** The page is gone: 404, 410, no such host, or sent to the site's front page. */
  | 'dead'
  /** The site did not say: it refuses automated reads, is rate limiting, or is down. Look by hand if it stays. */
  | 'unclear';

export interface LinkResult {
  url: string;
  status: LinkStatus;
  detail: string;
  /** Events and encyclopedia entries that cite it. */
  citedBy: string[];
}

export interface LinkCheckOptions {
  fetch?: typeof fetch;
  /** Pause between two requests to the same site. */
  delayMs?: number;
  timeoutMs?: number;
}

/** Every source URL, with the events and encyclopedia entries that cite it. */
export function collectLinks(b: ContentBundle): Map<string, string[]> {
  const links = new Map<string, string[]>();
  for (const item of [...b.events, ...b.codex]) {
    for (const url of new Set((item.sources ?? []).flatMap((s) => (s.url ? [s.url] : [])))) {
      links.set(url, [...(links.get(url) ?? []), item.id]);
    }
  }
  return links;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function checkOnce(url: string, get: typeof fetch, timeoutMs: number): Promise<{ status: LinkStatus; detail: string }> {
  try {
    const res = await get(url, { redirect: 'follow', signal: AbortSignal.timeout(timeoutMs), headers: { 'user-agent': 'link-checker/1.0' } });
    await res.body?.cancel();
    if (res.status === 404 || res.status === 410) return { status: 'dead', detail: String(res.status) };
    if (!res.ok) return { status: 'unclear', detail: String(res.status) };
    // Some sites answer for a removed page by sending the reader to the front page.
    if (res.url && new URL(res.url).pathname === '/' && new URL(url).pathname !== '/') return { status: 'dead', detail: `redirects to the front page ${res.url}` };
    return { status: 'ok', detail: String(res.status) };
  } catch (e) {
    const cause = (e as Error & { cause?: { code?: string } }).cause?.code;
    return { status: cause === 'ENOTFOUND' ? 'dead' : 'unclear', detail: cause ?? (e as Error).message };
  }
}

/** Opens every link: sites in parallel, but one request at a time per site. What is not "ok" is tried once more. */
export async function checkLinks(links: Map<string, string[]>, { fetch: get = fetch, delayMs = 1000, timeoutMs = 20_000 }: LinkCheckOptions = {}): Promise<LinkResult[]> {
  const bySite = new Map<string, string[]>();
  for (const url of links.keys()) {
    const site = new URL(url).host;
    bySite.set(site, [...(bySite.get(site) ?? []), url]);
  }
  const results = await Promise.all(
    [...bySite.values()].map(async (urls) => {
      const done: LinkResult[] = [];
      for (const url of urls) {
        let result = await checkOnce(url, get, timeoutMs);
        if (result.status !== 'ok') {
          await wait(delayMs * 10);
          result = await checkOnce(url, get, timeoutMs);
        }
        done.push({ url, ...result, citedBy: links.get(url) ?? [] });
        await wait(delayMs);
      }
      return done;
    }),
  );
  return results.flat();
}

/** The report as Markdown (shown on the workflow run's page). */
export function formatLinkReport(results: LinkResult[]): string {
  const of = (status: LinkStatus) => results.filter((r) => r.status === status);
  const section = (title: string, rows: LinkResult[]) => (rows.length ? [`### ${title}`, '', ...rows.map((r) => `- ${r.url} (${r.detail}), cited by ${r.citedBy.join(', ')}`), ''] : []);
  return [
    '## Source links',
    '',
    `${results.length} links: ${of('ok').length} fine, ${of('dead').length} dead, ${of('unclear').length} unclear.`,
    '',
    ...section('Dead: find the page again or another source', of('dead')),
    ...section('Unclear: the site refused or did not answer', of('unclear')),
  ].join('\n');
}
