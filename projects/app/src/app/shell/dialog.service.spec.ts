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
});
