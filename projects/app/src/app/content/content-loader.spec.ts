import { testContent } from '../../testing/test-content';
import { loadContent } from './content-loader';

describe('loadContent', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('loads the content bundle', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(testContent))));
    expect((await loadContent('content.json')).version).toBe('test-1');
  });

  it('reports a failed download', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 404 })));
    await expect(loadContent('content.json')).rejects.toThrow('Could not load the game content (404)');
  });
});
