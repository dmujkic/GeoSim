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
