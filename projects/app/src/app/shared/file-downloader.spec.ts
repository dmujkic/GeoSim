import { TestBed } from '@angular/core/testing';
import { FileDownloader } from './file-downloader';

describe('FileDownloader', () => {
  afterEach(() => vi.restoreAllMocks());

  it('downloads text through a temporary link', () => {
    const clicked: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(this);
    });
    const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
    TestBed.inject(FileDownloader).save('timeline.json', '{"a":1}');
    expect(createUrl).toHaveBeenCalledOnce();
    expect(clicked.map((a) => [a.download, a.getAttribute('href')])).toEqual([['timeline.json', 'blob:test']]);
    expect(document.querySelector('a[download]')).toBeNull();
  });
});
