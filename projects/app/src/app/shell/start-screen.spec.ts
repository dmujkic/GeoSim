import { TestBed } from '@angular/core/testing';
import { StartScreen } from './start-screen';

describe('StartScreen', () => {
  it('starts the phase', async () => {
    const fixture = TestBed.createComponent(StartScreen);
    fixture.componentRef.setInput('phaseName', 'The postwar settlement');
    let started = 0;
    fixture.componentInstance.start.subscribe(() => started++);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('The postwar settlement');
    (el.querySelector('button.primary') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(started).toBe(1);
  });

  it('says when no events are ready and cannot begin', async () => {
    const fixture = TestBed.createComponent(StartScreen);
    fixture.componentRef.setInput('phaseName', 'The postwar settlement');
    fixture.componentRef.setInput('ready', false);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('No events are ready for this phase yet. Check back soon.');
    expect((el.querySelector('button.primary') as HTMLButtonElement).disabled).toBe(true);
  });

  it('is ready by default', async () => {
    const fixture = TestBed.createComponent(StartScreen);
    fixture.componentRef.setInput('phaseName', 'The postwar settlement');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).not.toContain('No events are ready');
    expect((el.querySelector('button.primary') as HTMLButtonElement).disabled).toBe(false);
  });
});
