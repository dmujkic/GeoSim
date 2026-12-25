import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { berlinEvent, occupationEvent, testContent } from '../../testing/test-content';
import { createWorld } from '@geosim/engine';
import { DialogService } from '../shell/dialog.service';
import { EventWindow } from './event-window';

describe('EventWindow', () => {
  let fixture: ComponentFixture<EventWindow>;
  let el: HTMLElement;
  let chosen: string[];
  let codexOpened: string[];

  async function setup(event = occupationEvent, showHistorical = false) {
    fixture = TestBed.createComponent(EventWindow);
    fixture.componentRef.setInput('event', event);
    fixture.componentRef.setInput('countries', testContent.countries);
    fixture.componentRef.setInput('codex', testContent.codex);
    fixture.componentRef.setInput('showHistorical', showHistorical);
    fixture.componentRef.setInput('contentVersion', 'test-1');
    chosen = [];
    codexOpened = [];
    fixture.componentInstance.openCodex.subscribe((id) => codexOpened.push(id));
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
    // What an option means is told at once, not only in the full context.
    expect([...el.querySelectorAll('.option-desc')].map((e) => e.textContent?.trim()).sort()).toEqual(occupationEvent.options.map((o) => o.description).sort());
  });

  it('shows an option the world rules out as closed, with the reason, and will not choose it', async () => {
    const event = {
      ...occupationEvent,
      options: occupationEvent.options.map((o) => (o.historical ? o : { ...o, requires: { flag: 'never_set' }, unavailableNote: 'Nobody would back it now.' })),
    };
    await setup(event);
    fixture.componentRef.setInput('world', createWorld(testContent, 1));
    await fixture.whenStable();
    const closed = event.options.findIndex((o) => !o.historical);
    const button = el.querySelectorAll<HTMLButtonElement>('button.option')[closed]!;
    expect(button.disabled).toBe(true);
    expect(el.querySelector('.closed')?.textContent).toBe('Not possible in your world: Nobody would back it now.');
    expect(button.getAttribute('aria-describedby')).toBe(el.querySelector('.closed')?.id);
    await key(String(closed + 1));
    expect(el.querySelector('.confirm')).toBeNull();
  });

  it('shows the "In your world" notes that apply in the world', async () => {
    const event = { ...occupationEvent, inYourWorld: [{ if: { flag: 'shown' }, text: 'Your earlier choice matters here.' }, { if: { flag: 'hidden' }, text: 'Not this one.' }] };
    await setup(event);
    expect(el.querySelector('.world-note')).toBeNull();
    fixture.componentRef.setInput('world', { ...createWorld(testContent, 1), flags: ['shown'] });
    await fixture.whenStable();
    const notes = [...el.querySelectorAll('.world-note')];
    expect(notes.map((n) => n.querySelector('.tag')?.textContent)).toEqual(['In your world']);
    expect(notes.map((n) => n.querySelector('app-linked-text')?.textContent?.trim())).toEqual(['Your earlier choice matters here.']);
  });

  it('names the decision that led to an event of the player\'s own world', async () => {
    await setup({ ...occupationEvent, because: { eventId: 'x', eventTitle: 'An earlier crisis', optionLabel: 'Do nothing', date: '1947-03' } });
    const note = el.querySelector('.because')!;
    expect(note.querySelector('.tag')?.textContent).toBe('Because of you');
    expect(note.textContent).toContain('In 1947 you decided: “Do nothing” (An earlier crisis).');
  });

  it('links to its encyclopedia entries', async () => {
    await setup();
    const links = [...el.querySelectorAll('.codex-links button')];
    expect(links.map((b) => b.textContent?.trim())).toEqual(['Morgenthau Plan', 'Harry S. Truman']);
    (links[0] as HTMLButtonElement).click();
    expect(codexOpened).toEqual(['morgenthau_plan']);
  });

  it('skips encyclopedia links it cannot resolve, and hides the row when none are left', async () => {
    await setup({ ...occupationEvent, codexLinks: ['unknown'] });
    expect(el.querySelector('.codex-links')).toBeNull();
  });

  it('links names in the full context to the encyclopedia', async () => {
    await setup();
    await click('.read-more');
    const term = el.querySelector('a.term') as HTMLAnchorElement;
    expect(term.textContent).toBe('Harry Truman');
    term.click();
    expect(codexOpened).toEqual(['harry_truman']);
  });

  it('says what has happened meanwhile, and keeps it short', async () => {
    await setup();
    expect(el.querySelector('.meanwhile')).toBeNull();
    fixture.componentRef.setInput('meanwhile', ['One.', 'Two.', 'Three.', 'Four.', 'Five.', 'Six.', 'Seven.']);
    await fixture.whenStable();
    expect(el.querySelector('.meanwhile')?.textContent).toContain('One. Two. Three. Four. Five. And 2 more changes.');
  });

  it('expands to full screen with context, option details and sources, but not the debate, which would tell what history chose', async () => {
    await setup();
    await click('.read-more');
    expect(el.querySelector('section.event-window')?.classList.contains('expanded')).toBe(true);
    for (const text of ['Why now?', 'Germany has surrendered.', 'Harry Truman · Henry Morgenthau Jr.', 'Proposed by Henry Morgenthau Jr.', 'Seriously debated in 1944.', 'Test source A']) {
      expect(el.textContent).toContain(text);
    }
    expect(el.textContent).not.toContain('Historians debate');
    expect(el.querySelector('.sources a')?.getAttribute('href')).toBe('https://example.org/b');
    await click('.icon-btn');
    expect(el.querySelector('section.event-window')?.classList.contains('expanded')).toBe(false);
  });

  it('offers an error report in the full view', async () => {
    await setup();
    expect(el.querySelector('a.report-error')).toBeNull();
    await click('.link-btn.read-more');
    const url = new URL(el.querySelector('a.report-error')?.getAttribute('href') ?? '');
    expect(url.searchParams.get('event')).toBe('occupation_policy');
  });

  it('hides the historical marker unless asked, and labels speculative options', async () => {
    const other = berlinEvent.options.find((o) => !o.historical)!;
    const extra = { ...other, id: 'debated', label: 'Also debated', plausibility: 'real' as const };
    await setup({ ...berlinEvent, options: [...berlinEvent.options, extra] });
    expect(el.querySelector('.historical')).toBeNull();
    expect(el.querySelector('.speculative')?.textContent).toContain('What if');
    fixture.destroy();
    await setup(berlinEvent, true);
    expect(el.querySelector('.historical')?.textContent).toContain('Historical');
  });

  it('gives no hints where only one option was really debated, until history is revealed', async () => {
    const oneReal = { ...occupationEvent, options: occupationEvent.options.map((o) => ({ ...o, plausibility: o.historical ? ('real' as const) : ('speculative' as const), proposedBy: 'Somebody', plausibilityNote: 'A telling note.' })) };
    await setup(oneReal);
    await click('.read-more');
    expect(el.querySelector('.speculative')).toBeNull();
    expect(el.textContent).not.toContain('Proposed by');
    expect(el.textContent).not.toContain('A telling note.');
    expect(el.querySelector('.only-one')?.textContent).toContain('only one of these options');
    fixture.destroy();
    await setup(oneReal, true);
    expect(el.querySelector('.only-one')).toBeNull();
    expect(el.querySelector('.speculative')).not.toBeNull();
  });

  it('lets the player peek at the historical option for this event only', async () => {
    await setup(berlinEvent);
    const peek = [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Peek at what history chose'));
    expect(peek).toBeDefined();
    peek!.click();
    await fixture.whenStable();
    const marked = el.querySelector('.option .historical');
    expect(marked?.textContent).toContain('Historical');
    expect(marked?.closest('button')?.textContent).toContain('Organize an airlift');
    expect(document.activeElement).toBe(marked?.closest('button'));
    expect([...el.querySelectorAll('button')].some((b) => b.textContent?.includes('Peek at what history chose'))).toBe(false);
    expect(chosen).toEqual([]);

    fixture.componentRef.setInput('event', occupationEvent);
    await fixture.whenStable();
    expect(el.querySelector('.historical')).toBeNull();
  });

  it('offers no peek when the historical option is already shown', async () => {
    await setup(berlinEvent, true);
    expect([...el.querySelectorAll('button')].some((b) => b.textContent?.includes('Peek at what history chose'))).toBe(false);
  });

  it('marks draft events', async () => {
    await setup(berlinEvent);
    expect(el.querySelector('.badge-draft')).not.toBeNull();
    fixture.destroy();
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

  it('reports when it expands and collapses', async () => {
    await setup();
    const states: boolean[] = [];
    fixture.componentInstance.expandedChange.subscribe((v) => states.push(v));
    await click('.read-more');
    await click('.icon-btn');
    await key(' ');
    await key('Escape');
    expect(states).toEqual([true, false, true, false]);
    await key(' ');
    fixture.componentRef.setInput('event', berlinEvent);
    await fixture.whenStable();
    expect(states).toEqual([true, false, true, false, true, false]);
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

  describe('keyboard and focus', () => {
    const press = async (target: EventTarget, k: string, init: KeyboardEventInit = {}) => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }));
      await fixture.whenStable();
    };
    const options = () => [...el.querySelectorAll<HTMLButtonElement>('button.option')];
    const expanded = () => el.querySelector('section.event-window')?.classList.contains('expanded');

    it('focuses the Confirm button when a confirmation opens', async () => {
      await setup();
      options()[0].click();
      await fixture.whenStable();
      expect(document.activeElement).toBe(buttonByText('Confirm'));
      buttonByText('Cancel').click();
      await fixture.whenStable();
      await key('2');
      expect(document.activeElement).toBe(buttonByText('Confirm'));
    });

    it('focuses the title when it first shows an event', async () => {
      (document.activeElement as HTMLElement | null)?.blur();
      await setup();
      expect(document.activeElement).toBe(el.querySelector('#event-title'));
    });

    it('focuses the new title when the event changes while focus is on the page body', async () => {
      await setup();
      (document.activeElement as HTMLElement | null)?.blur();
      expect(document.activeElement).toBe(document.body);
      fixture.componentRef.setInput('event', berlinEvent);
      await fixture.whenStable();
      const title = el.querySelector('#event-title');
      expect(title?.textContent).toBe(berlinEvent.title);
      expect(document.activeElement).toBe(title);
    });

    it('focuses the new title when the event changes while focus is inside the window', async () => {
      await setup();
      options()[0].focus();
      fixture.componentRef.setInput('event', berlinEvent);
      await fixture.whenStable();
      expect(document.activeElement).toBe(el.querySelector('#event-title'));
    });

    it('never takes focus from elsewhere on the page', async () => {
      await setup();
      const outside = document.createElement('button');
      document.body.append(outside);
      outside.focus();
      fixture.componentRef.setInput('event', berlinEvent);
      await fixture.whenStable();
      expect(document.activeElement).toBe(outside);
      outside.remove();
    });

    it('refocuses Confirm when another option is clicked while confirming', async () => {
      await setup();
      options()[0].click();
      await fixture.whenStable();
      options()[1].focus();
      options()[1].click();
      await fixture.whenStable();
      expect(el.querySelector('.confirm')?.textContent).toContain('Deindustrialize Germany');
      expect(document.activeElement).toBe(buttonByText('Confirm'));
    });

    it('returns focus to the option that opened the confirmation on cancel', async () => {
      await setup();
      options()[1].click();
      await fixture.whenStable();
      buttonByText('Cancel').click();
      await fixture.whenStable();
      expect(document.activeElement).toBe(options()[1]);
      await key('1');
      await key('Escape');
      expect(document.activeElement).toBe(options()[0]);
    });

    it('keeps the tile confirmation inline (not modal) and described by its hint', async () => {
      await setup();
      options()[0].click();
      await fixture.whenStable();
      const dialog = el.querySelector('.confirm') as HTMLElement;
      expect(dialog.getAttribute('role')).toBe('alertdialog');
      expect(dialog.hasAttribute('aria-modal')).toBe(false);
      const hint = el.querySelector(`#${dialog.getAttribute('aria-describedby')}`);
      expect(hint?.textContent).toContain("can't be undone");
    });

    it('marks the confirmation as modal when the window is expanded', async () => {
      await setup();
      await click('.read-more');
      options()[0].click();
      await fixture.whenStable();
      const dialog = el.querySelector('.confirm') as HTMLElement;
      expect(dialog.getAttribute('role')).toBe('alertdialog');
      expect(dialog.getAttribute('aria-modal')).toBe('true');
    });

    it('opens option 2 when a digit is pressed while an option button has focus', async () => {
      await setup();
      options()[0].focus();
      await press(options()[0], '2');
      expect(el.querySelector('.confirm')?.textContent).toContain('Deindustrialize Germany');
    });

    it('lets Space and Enter keep their native meaning on buttons', async () => {
      await setup();
      options()[0].focus();
      await press(options()[0], ' ');
      expect(expanded()).toBe(false);
      await press(options()[0], 'Enter');
      expect(el.querySelector('.confirm')).toBeNull();
      options()[0].click();
      await fixture.whenStable();
      const cancel = buttonByText('Cancel');
      cancel.focus();
      await press(cancel, 'Enter');
      await press(cancel, ' ');
      expect(chosen).toEqual([]);
      expect(el.querySelector('.confirm')).not.toBeNull();
      expect(expanded()).toBe(false);
    });

    it('ignores digits while a confirmation is open', async () => {
      await setup();
      await key('1');
      await key('2');
      expect(el.querySelector('.confirm')?.textContent).toContain('Rebuild Germany');
    });

    it('ignores everything but Escape inside form fields', async () => {
      await setup();
      const input = document.createElement('input');
      document.body.append(input);
      input.focus();
      await press(input, ' ');
      await press(input, '1');
      expect(expanded()).toBe(false);
      expect(el.querySelector('.confirm')).toBeNull();
      await key(' ');
      await press(input, 'Escape');
      expect(expanded()).toBe(false);
      input.remove();
    });

    it('ignores modified, repeated, composing and already handled keys', async () => {
      await setup();
      for (const init of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }, { isComposing: true }]) {
        await press(document, '1', init);
        expect(el.querySelector('.confirm')).toBeNull();
      }
      await press(document, ' ', { repeat: true });
      expect(expanded()).toBe(false);
      const handled = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
      handled.preventDefault();
      document.dispatchEvent(handled);
      await fixture.whenStable();
      expect(expanded()).toBe(false);
    });

    it('does not toggle on Space while a confirmation is open', async () => {
      await setup();
      await key('1');
      const space = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
      document.dispatchEvent(space);
      await fixture.whenStable();
      expect(expanded()).toBe(false);
      expect(space.defaultPrevented).toBe(true);
      const onButton = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
      buttonByText('Cancel').dispatchEvent(onButton);
      expect(onButton.defaultPrevented).toBe(false);
    });

    it('moves focus to the title on expand and back to the toggle on collapse', async () => {
      await setup();
      const toggle = el.querySelector('.icon-btn') as HTMLButtonElement;
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      await click('.read-more');
      expect(toggle.getAttribute('aria-expanded')).toBe('true');
      expect(document.activeElement).toBe(el.querySelector('#event-title'));
      const section = el.querySelector('section.event-window') as HTMLElement;
      expect(section.getAttribute('role')).toBe('dialog');
      expect(section.getAttribute('aria-modal')).toBe('true');
      await key('Escape');
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      expect(document.activeElement).toBe(toggle);
      expect(section.getAttribute('role')).toBe('region');
      expect(section.hasAttribute('aria-modal')).toBe(false);
    });
  });

  it('ignores its keys while a dialog is open', async () => {
    await setup();
    const dialogs = TestBed.inject(DialogService);
    dialogs.open({ kind: 'settings' });
    await key('1');
    await key(' ');
    expect(el.querySelector('.confirm')).toBeNull();
    expect(el.querySelector('section.event-window')?.classList.contains('expanded')).toBe(false);
    dialogs.close();
    await key('1');
    expect(el.querySelector('.confirm')).not.toBeNull();
  });

  it('tells how it came to the event: history in its short text, the player\'s own world as a decision', async () => {
    await setup(berlinEvent);
    expect(el.querySelector('.earlier')).toBeNull();
    fixture.componentRef.setInput('earlier', [
      { eventId: 'a', title: 'A', date: '1945-10', inShort: 'In 1945 Harry Truman decided.' },
      { eventId: 'b', title: 'What now?', date: '1946-01', decision: 'Wait' },
    ]);
    await fixture.whenStable();
    const details = el.querySelector<HTMLDetailsElement>('.earlier')!;
    expect(details.open).toBe(false);
    expect([...details.querySelectorAll('p')].map((p) => p.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['In 1945 Harry Truman decided.', 'In your world January 1946, What now? “Wait”.']);
    (details.querySelector('button, a') as HTMLElement).click();
    expect(codexOpened).toEqual(['harry_truman']);
    await click('.icon-btn');
    expect(details.open).toBe(true);
  });
});
