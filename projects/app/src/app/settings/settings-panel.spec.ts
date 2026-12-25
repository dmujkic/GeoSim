import { TestBed } from '@angular/core/testing';
import { SettingsPanel } from './settings-panel';
import { SettingsService } from './settings.service';

describe('SettingsPanel', () => {
  beforeEach(() => localStorage.clear());

  it('changes the text size and the historical-option setting', async () => {
    const fixture = TestBed.createComponent(SettingsPanel);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const settings = TestBed.inject(SettingsService);

    const radios = [...el.querySelectorAll<HTMLInputElement>('input[name="text-size"]')];
    expect(radios.map((r) => r.parentElement?.textContent?.trim())).toEqual(['Normal', 'Large', 'Larger']);
    expect(radios[0]?.checked).toBe(true);
    radios[1]!.click();
    await fixture.whenStable();
    expect(settings.settings().textSize).toBe('large');

    const box = el.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    expect(box.checked).toBe(false);
    box.click();
    await fixture.whenStable();
    expect(settings.settings().showHistorical).toBe(true);
    expect(el.textContent).not.toContain('does not keep settings');
  });
});
