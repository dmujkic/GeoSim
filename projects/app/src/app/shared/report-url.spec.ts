import { reportErrorUrl } from './report-url';

describe('reportErrorUrl', () => {
  it('opens the content-error issue form, pre-filled', () => {
    const url = new URL(reportErrorUrl('0.1.0', { id: 'berlin_blockade', title: 'Berlin Blockade' }));
    expect(`${url.origin}${url.pathname}`).toBe('https://github.com/dmujkic/GeoSim/issues/new');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      template: 'content-error.yml',
      title: 'Content error: Berlin Blockade',
      'content-version': '0.1.0',
      event: 'berlin_blockade',
    });
  });

  it('keeps characters that mean something in URLs inside their value', () => {
    const url = new URL(reportErrorUrl('1.0 & beta', { id: 'q&a', title: 'Q&A #1: 50% "off" / + more?' }));
    expect(url.searchParams.get('title')).toBe('Content error: Q&A #1: 50% "off" / + more?');
    expect(url.searchParams.get('event')).toBe('q&a');
    expect(url.searchParams.get('content-version')).toBe('1.0 & beta');
    expect(url.hash).toBe('');
  });

  it('works without an event', () => {
    const url = new URL(reportErrorUrl('0.1.0'));
    expect(url.searchParams.get('title')).toBe('Content error');
    expect(url.searchParams.has('event')).toBe(false);
  });
});
