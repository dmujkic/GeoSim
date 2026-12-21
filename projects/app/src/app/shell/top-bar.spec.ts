import { TestBed } from '@angular/core/testing';
import { TopBar } from './top-bar';

describe('TopBar', () => {
  it('shows the date, phase, tension and divergence', async () => {
    const fixture = TestBed.createComponent(TopBar);
    fixture.componentRef.setInput('date', '1948-06');
    fixture.componentRef.setInput('phaseName', 'The postwar settlement');
    fixture.componentRef.setInput('tension', 42);
    fixture.componentRef.setInput('divergence', 12);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.date')?.textContent).toBe('June 1948');
    expect(el.textContent).toContain('The postwar settlement');
    expect(el.querySelector('meter')?.hasAttribute('aria-valuenow')).toBe(false);
    expect(el.querySelector('.tension-value')?.textContent).toBe('42/100');
    expect(el.textContent).toContain('Divergence 12%');
  });

  it('shows progress through the phase', async () => {
    const fixture = TestBed.createComponent(TopBar);
    fixture.componentRef.setInput('date', '1948-06');
    fixture.componentRef.setInput('phaseName', 'The postwar settlement');
    fixture.componentRef.setInput('tension', 42);
    fixture.componentRef.setInput('divergence', 12);
    fixture.componentRef.setInput('progress', { decided: 16, withHistory: 15, followedHistory: 13, remaining: 9, monthsDone: 33, monthsTotal: 51 });
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const bar = el.querySelector('progress.phase-progress') as HTMLProgressElement;
    expect(bar.value).toBe(33);
    expect(bar.max).toBe(51);
    expect(bar.getAttribute('aria-label')).toBe('Phase progress: month 34 of 52');
    expect(el.querySelector('.decisions')?.textContent?.trim()).toBe('16 decided · about 9 to go');
    expect(el.querySelector('.followed')?.textContent?.trim()).toBe('Followed history 13 of 15');
  });

  it('hides the history count before any decision with a historical option', async () => {
    const fixture = TestBed.createComponent(TopBar);
    fixture.componentRef.setInput('date', '1945-09');
    fixture.componentRef.setInput('phaseName', 'The postwar settlement');
    fixture.componentRef.setInput('tension', 25);
    fixture.componentRef.setInput('divergence', 0);
    fixture.componentRef.setInput('progress', { decided: 0, withHistory: 0, followedHistory: 0, remaining: 25, monthsDone: 0, monthsTotal: 51 });
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.decisions')?.textContent?.trim()).toBe('0 decided · about 25 to go');
    expect(el.querySelector('.followed')).toBeNull();
  });

  it('opens menu items', async () => {
    const fixture = TestBed.createComponent(TopBar);
    fixture.componentRef.setInput('date', '1948-06');
    fixture.componentRef.setInput('phaseName', 'The postwar settlement');
    fixture.componentRef.setInput('tension', 42);
    fixture.componentRef.setInput('divergence', 12);
    const opened: string[] = [];
    fixture.componentInstance.opened.subscribe((item) => opened.push(item));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('nav')?.getAttribute('aria-label')).toBe('Game menu');
    ([...el.querySelectorAll('nav button')].find((b) => b.textContent?.trim() === 'Settings') as HTMLButtonElement).click();
    expect(opened).toEqual(['settings']);
  });
});
