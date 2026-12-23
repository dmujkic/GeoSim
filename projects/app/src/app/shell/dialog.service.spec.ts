import { TestBed } from '@angular/core/testing';
import { DialogService } from './dialog.service';

describe('DialogService', () => {
  it('opens one dialog at a time and gives focus back to the element that opened the first one', () => {
    const dialogs = TestBed.inject(DialogService);
    const opener = document.createElement('button');
    const elsewhere = document.createElement('button');
    document.body.append(opener, elsewhere);
    opener.focus();

    dialogs.open({ kind: 'settings' });
    expect(dialogs.isOpen()).toBe(true);
    elsewhere.focus();
    dialogs.open({ kind: 'notice', title: 'T', message: 'M' });
    expect(dialogs.current()).toEqual({ kind: 'notice', title: 'T', message: 'M' });

    dialogs.close();
    expect(dialogs.isOpen()).toBe(false);
    TestBed.tick();
    expect(document.activeElement).toBe(opener);
    opener.remove();
    elsewhere.remove();
  });

  it('ignores close when nothing is open', () => {
    const dialogs = TestBed.inject(DialogService);
    expect(() => dialogs.close()).not.toThrow();
  });

  it('returns focus to a pressed button the browser did not focus, or else to the page heading', () => {
    const dialogs = TestBed.inject(DialogService);
    const page = document.createElement('div');
    page.className = 'app-body';
    page.innerHTML = '<h1 tabindex="-1">Page</h1><button><span>Open</span></button><p>Map</p>';
    document.body.append(page);
    const press = (selector: string) => {
      (document.activeElement as HTMLElement | null)?.blur();
      page.querySelector(selector)!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      dialogs.open({ kind: 'about' });
      dialogs.close();
      TestBed.tick();
    };
    press('span');
    expect(document.activeElement).toBe(page.querySelector('button'));
    press('p');
    expect(document.activeElement).toBe(page.querySelector('h1'));
    page.remove();
  });
});
