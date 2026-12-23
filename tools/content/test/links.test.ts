import { describe, it, expect } from 'vitest';
import type { ContentBundle } from '@geosim/engine';
import { checkLinks, collectLinks, formatLinkReport } from '../src/links';

const source = (url?: string) => ({ citation: 'c', ...(url ? { url } : {}) });

const answer = (status: number, url: string) => Object.defineProperty(new Response('x', { status }), 'url', { value: url });

describe('collectLinks', () => {
  it('lists each URL once, with the events and encyclopedia entries citing it', () => {
    const bundle = {
      events: [{ id: 'e1', sources: [source('https://a.org/1'), source('https://a.org/1'), source()] }, { id: 'e2', sources: [source('https://b.org/2')] }],
      codex: [{ id: 'c1', sources: [source('https://a.org/1')] }, { id: 'c2' }],
    } as unknown as ContentBundle;
    expect([...collectLinks(bundle)]).toEqual([['https://a.org/1', ['e1', 'c1']], ['https://b.org/2', ['e2']]]);
  });
});

describe('checkLinks', () => {
  const links = (...urls: string[]) => new Map(urls.map((u) => [u, ['e1']]));
  const run = async (reply: (url: string, attempt: number) => Response, ...urls: string[]) => {
    const calls: string[] = [];
    const get = (async (url: string) => {
      calls.push(url);
      return reply(url, calls.filter((c) => c === url).length);
    }) as unknown as typeof fetch;
    const results = await checkLinks(links(...urls), { fetch: get, delayMs: 0 });
    return { calls, statuses: Object.fromEntries(results.map((r) => [r.url, r.status])) };
  };

  it('tells dead links from sites that only refuse to answer', async () => {
    const status: Record<string, number> = { 'https://a.org/ok': 200, 'https://a.org/gone': 404, 'https://b.org/refused': 403, 'https://c.org/busy': 503 };
    const { statuses } = await run((url) => answer(status[url]!, url), ...Object.keys(status));
    expect(statuses).toEqual({ 'https://a.org/ok': 'ok', 'https://a.org/gone': 'dead', 'https://b.org/refused': 'unclear', 'https://c.org/busy': 'unclear' });
  });

  it('calls a page dead when it only leads to the front page', async () => {
    expect((await run(() => answer(200, 'https://a.org/'), 'https://a.org/article')).statuses).toEqual({ 'https://a.org/article': 'dead' });
  });

  it('treats an unknown host as dead and a dropped connection as unclear', async () => {
    const fail = (code: string): never => {
      throw Object.assign(new TypeError('fetch failed'), { cause: { code } });
    };
    const { statuses } = await run((url) => fail(url.includes('gone') ? 'ENOTFOUND' : 'ECONNRESET'), 'https://gone.org/a', 'https://slow.org/a');
    expect(statuses).toEqual({ 'https://gone.org/a': 'dead', 'https://slow.org/a': 'unclear' });
  });

  it('tries a failing link once more before reporting it', async () => {
    const { calls, statuses } = await run((url, attempt) => answer(attempt === 1 ? 500 : 200, url), 'https://a.org/x');
    expect(calls.length).toBe(2);
    expect(statuses).toEqual({ 'https://a.org/x': 'ok' });
  });

  it('reports what needs work, and where it is cited', () => {
    const report = formatLinkReport([
      { url: 'https://a.org/1', status: 'ok', detail: '200', citedBy: ['e1'] },
      { url: 'https://a.org/2', status: 'dead', detail: '404', citedBy: ['e1', 'c1'] },
    ]);
    expect(report).toContain('2 links: 1 fine, 1 dead, 0 unclear.');
    expect(report).toContain('- https://a.org/2 (404), cited by e1, c1');
    expect(report).not.toContain('https://a.org/1 ');
  });
});
