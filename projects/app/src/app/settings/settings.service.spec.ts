import { TestBed } from '@angular/core/testing';
import { language } from '../i18n/language';
import { SettingsService } from './settings.service';

describe('SettingsService', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('starts with normal text and the historical option hidden', () => {
    const settings = TestBed.inject(SettingsService);
    expect(settings.settings()).toEqual({ textSize: 'normal', showHistorical: false, language: 'en' });
    expect(settings.persistent).toBe(true);
  });

  it('remembers changes and applies the text size to the page', () => {
    const settings = TestBed.inject(SettingsService);
    settings.update({ textSize: 'larger', showHistorical: true });
    TestBed.tick();
    expect(document.documentElement.style.getPropertyValue('--text-size')).toBe('130%');
    expect(JSON.parse(localStorage.getItem('geosim.settings')!)).toEqual({ textSize: 'larger', showHistorical: true, language: 'en' });

    TestBed.resetTestingModule();
    expect(TestBed.inject(SettingsService).settings()).toEqual({ textSize: 'larger', showHistorical: true, language: 'en' });
  });

  it('remembers the language, and sets it for the page', () => {
    TestBed.inject(SettingsService).update({ language: 'hr' });
    TestBed.tick();
    expect(document.documentElement.lang).toBe('hr');
    language.set('en');
    TestBed.resetTestingModule();
    TestBed.inject(SettingsService);
    expect(language()).toBe('hr');
    language.set('en');
  });

  it('ignores stored values it does not understand', () => {
    localStorage.setItem('geosim.settings', JSON.stringify({ textSize: 'huge', showHistorical: 'yes' }));
    expect(TestBed.inject(SettingsService).settings()).toEqual({ textSize: 'normal', showHistorical: false, language: 'en' });
    localStorage.setItem('geosim.settings', '{broken');
    TestBed.resetTestingModule();
    expect(TestBed.inject(SettingsService).settings()).toEqual({ textSize: 'normal', showHistorical: false, language: 'en' });
  });

  it('keeps working for this visit when the browser refuses storage', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    const settings = TestBed.inject(SettingsService);
    expect(settings.persistent).toBe(false);
    settings.update({ showHistorical: true });
    expect(settings.settings().showHistorical).toBe(true);
  });
});
