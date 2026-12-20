import { Component, inject } from '@angular/core';
import { SettingsPanel } from '../settings/settings-panel';
import { Dialog } from './dialog';
import { DialogService, type DialogRequest } from './dialog.service';

/** Renders whichever dialog DialogService has open. Placed outside `.app-body`, which goes inert meanwhile. */
@Component({
  selector: 'app-dialog-outlet',
  imports: [Dialog, SettingsPanel],
  template: `
    @if (request('settings')) {
      <app-dialog heading="Settings" (closed)="dialogs.close()"><app-settings-panel /></app-dialog>
    } @else if (request('notice'); as notice) {
      <app-dialog [heading]="notice.title" (closed)="dialogs.close()">
        <p>{{ notice.message }}</p>
        <div class="dialog-actions"><button type="button" class="primary" (click)="dialogs.close()">OK</button></div>
      </app-dialog>
    }
  `,
})
export class DialogOutlet {
  protected readonly dialogs = inject(DialogService);

  /** The open request if it is of this kind, typed for the template. */
  protected request<K extends DialogRequest['kind']>(kind: K): Extract<DialogRequest, { kind: K }> | null {
    const current = this.dialogs.current();
    return current?.kind === kind ? (current as Extract<DialogRequest, { kind: K }>) : null;
  }
}
