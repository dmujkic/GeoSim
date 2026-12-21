import { TestBed } from '@angular/core/testing';
import { createWorld } from '@geosim/engine';
import { testContent } from '../../testing/test-content';
import { countryDetails } from './country-details';
import { CountryPanel } from './country-panel';

describe('CountryPanel', () => {
  async function setup(id: string) {
    const fixture = TestBed.createComponent(CountryPanel);
    fixture.componentRef.setInput('details', countryDetails(testContent, createWorld(testContent, 1), id));
    let back = 0;
    fixture.componentInstance.back.subscribe(() => back++);
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, back: () => back };
  }

  it('lists the values with their scale', async () => {
    const { el } = await setup('SUN');
    const rows = [...el.querySelectorAll('dt')].map((dt) => `${dt.textContent?.trim()}: ${dt.nextElementSibling?.textContent?.trim()}`);
    expect(rows).toEqual([
      'Bloc: East (100/100)',
      'Government: communist',
      'Stability: 70/100',
      'Economy: 40/100',
      'Military: 95/100',
      'Freedom: 10/100',
      'Population: 170 million',
      'Nuclear weapons: No',
    ]);
    expect(el.textContent).toContain('No decided events involve this country yet.');
  });

  it('explains untracked countries and goes back to the list', async () => {
    const { el, back } = await setup('XYZ');
    expect(el.textContent).toContain('GeoSim does not track values for this country yet.');
    ([...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'All countries') as HTMLButtonElement).click();
    expect(back()).toBe(1);
  });
});
