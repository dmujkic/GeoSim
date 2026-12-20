import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { berlinEvent, occupationEvent, testContent } from '../../testing/test-content';
import { EventWindow } from './event-window';

describe('EventWindow', () => {
  let fixture: ComponentFixture<EventWindow>;
  let el: HTMLElement;
  let chosen: string[];

  async function setup(event = occupationEvent, showHistorical = false) {
    fixture = TestBed.createComponent(EventWindow);
    fixture.componentRef.setInput('event', event);
    fixture.componentRef.setInput('countries', testContent.countries);
    fixture.componentRef.setInput('showHistorical', showHistorical);
    chosen = [];
    fixture.componentInstance.chose.subscribe((id) => chosen.push(id));
    await fixture.whenStable();
    el = fixture.nativeElement as HTMLElement;
  }

  const key = async (k: string) => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
    await fixture.whenStable();
  };
  const click = async (selector: string) => {
    (el.querySelector(selector) as HTMLElement).click();
    await fixture.whenStable();
  };
  const buttonByText = (text: string) => [...el.querySelectorAll('button')].find((b) => b.textContent?.includes(text)) as HTMLButtonElement;

  it('starts as a tile with the summary, decider and options', async () => {
    await setup();
    expect(el.querySelector('section.event-window')?.classList.contains('expanded')).toBe(false);
    expect(el.querySelector('h2')?.textContent).toBe('The future of occupied Germany');
    expect(el.textContent).toContain('You decide as: United States');
    expect(el.textContent).toContain('Rebuild Germany, or strip its industry?');
    expect([...el.querySelectorAll('.option .label')].map((e) => e.textContent)).toEqual(['Rebuild Germany', 'Deindustrialize Germany']);
    expect(el.textContent).not.toContain('Why now?');
  });

  it('expands to full screen with context, debate, option details and sources', async () => {
    await setup();
    await click('.link-btn');
    expect(el.querySelector('section.event-window')?.classList.contains('expanded')).toBe(true);
    for (const text of ['Why now?', 'Germany has surrendered.', 'Harry Truman · Henry Morgenthau Jr.', 'Historians debate', 'Proposed by Henry Morgenthau Jr.', 'Seriously debated in 1944.', 'Test source A']) {
      expect(el.textContent).toContain(text);
    }
    expect(el.querySelector('.sources a')?.getAttribute('href')).toBe('https://example.org/b');
    await click('.icon-btn');
    expect(el.querySelector('section.event-window')?.classList.contains('expanded')).toBe(false);
  });

  it('hides the historical marker unless asked, and labels speculative options', async () => {
    await setup(berlinEvent);
    expect(el.querySelector('.historical')).toBeNull();
    expect(el.querySelector('.speculative')?.textContent).toContain('What if');
    await setup(berlinEvent, true);
    expect(el.querySelector('.historical')?.textContent).toContain('Historical');
  });

  it('marks draft events', async () => {
    await setup(berlinEvent);
    expect(el.querySelector('.badge-draft')).not.toBeNull();
    await setup(occupationEvent);
    expect(el.querySelector('.badge-draft')).toBeNull();
  });

  it('asks for confirmation before emitting a choice', async () => {
    await setup();
    await click('.option');
    expect(el.querySelector('.confirm')?.textContent).toContain('Rebuild Germany');
    expect(chosen).toEqual([]);
    buttonByText('Cancel').click();
    await fixture.whenStable();
    expect(el.querySelector('.confirm')).toBeNull();
    await click('.option');
    buttonByText('Confirm').click();
    await fixture.whenStable();
    expect(chosen).toEqual(['rebuild']);
    expect(el.querySelector('.confirm')).toBeNull();
  });

  it('supports the keyboard', async () => {
    await setup();
    await key(' ');
    expect(el.querySelector('section.event-window')?.classList.contains('expanded')).toBe(true);
    await key('2');
    expect(el.querySelector('.confirm')?.textContent).toContain('Deindustrialize Germany');
    await key('Escape');
    expect(el.querySelector('.confirm')).toBeNull();
    expect(el.querySelector('section.event-window')?.classList.contains('expanded')).toBe(true);
    await key('Escape');
    expect(el.querySelector('section.event-window')?.classList.contains('expanded')).toBe(false);
    await key('1');
    await key('Enter');
    expect(chosen).toEqual(['rebuild']);
    await key('9');
    expect(el.querySelector('.confirm')).toBeNull();
  });

  it('resets when the event changes', async () => {
    await setup();
    await key(' ');
    await key('1');
    fixture.componentRef.setInput('event', berlinEvent);
    await fixture.whenStable();
    expect(el.querySelector('.confirm')).toBeNull();
    expect(el.querySelector('section.event-window')?.classList.contains('expanded')).toBe(false);
  });
});
