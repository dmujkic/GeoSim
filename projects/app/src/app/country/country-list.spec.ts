import { TestBed } from '@angular/core/testing';
import { testContent } from '../../testing/test-content';
import { CountryList } from './country-list';

describe('CountryList', () => {
  it('lists countries by name and picks one', async () => {
    const fixture = TestBed.createComponent(CountryList);
    fixture.componentRef.setInput('countries', testContent.countries);
    const picked: string[] = [];
    fixture.componentInstance.selected.subscribe((id) => picked.push(id));
    await fixture.whenStable();
    const buttons = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')];
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(['Germany', 'Soviet Union', 'United States']);
    buttons[1]!.click();
    expect(picked).toEqual(['SUN']);
  });
});
