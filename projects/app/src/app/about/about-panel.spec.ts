import { TestBed } from '@angular/core/testing';
import { AboutPanel } from './about-panel';

describe('AboutPanel', () => {
  it('explains the research, cites the map data in full, and links to error reports', async () => {
    const fixture = TestBed.createComponent(AboutPanel);
    fixture.componentRef.setInput('contentVersion', '0.1.0');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect([...el.querySelectorAll('h3')].map((h) => h.textContent)).toEqual(['About GeoSim', 'About our research', 'Map data', 'Found a mistake?']);
    expect(el.textContent).toContain('separate AI fact-check pass');
    expect(el.textContent).toContain('not an independent reviewer');
    expect(el.textContent).toContain('checked by a separate AI agent');
    expect(el.textContent).toContain('content version 0.1.0');
    expect(el.textContent).toContain('Schvitz, Guy, Seraina Rüegger, Luc Girardin, Lars-Erik Cederman, Nils Weidmann, and Kristian Skrede Gleditsch. 2022.');
    expect(el.textContent).toContain('Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)');
    const hrefs = [...el.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toContain('https://icr.ethz.ch/data/cshapes/');
    expect(hrefs).toContain('https://creativecommons.org/licenses/by-nc-sa/4.0/');
    expect(hrefs).toContain('map/NOTICE.md');
    expect(hrefs.some((h) => h?.startsWith('https://github.com/dmujkic/GeoSim/issues/new?template=content-error.yml'))).toBe(true);
  });
});
