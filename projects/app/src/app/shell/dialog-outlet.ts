import { Component, PendingTasks, inject } from '@angular/core';
import { GameService } from '../game/game.service';
import { AboutPanel } from '../about/about-panel';
import { FamilyTreeView } from '../report/family-tree';
import { CodexPanel } from '../codex/codex-panel';
import { CountryList } from '../country/country-list';
import { CountryPanel } from '../country/country-panel';
import { countryDetails, type CountryDetails } from '../country/country-details';
import { SettingsPanel } from '../settings/settings-panel';
import { SaveService, type TimelineImport } from '../saves/save.service';
import { Dialog } from './dialog';
import { DialogService, type DialogRequest } from './dialog.service';

/** Renders whichever dialog DialogService has open. Placed outside `.app-body`, which goes inert meanwhile. */
@Component({
  selector: 'app-dialog-outlet',
  imports: [AboutPanel, Dialog, FamilyTreeView, SettingsPanel, CodexPanel, CountryList, CountryPanel],
  template: `
    @if (request('settings')) {
      <app-dialog heading="Settings" (closed)="dialogs.close()"><app-settings-panel /></app-dialog>
    } @else if (request('about')) {
      <app-dialog heading="About" (closed)="dialogs.close()">
        <app-about-panel [contentVersion]="game.content()?.version ?? ''" />
      </app-dialog>
    } @else if (request('codex'); as codex) {
      <app-dialog heading="Encyclopedia" (closed)="dialogs.close()">
        <app-codex-panel [entries]="game.content()?.codex ?? []" [entryId]="codex.entryId" />
      </app-dialog>
    } @else if (request('family')) {
      <app-dialog heading="The family tree of your world" (closed)="dialogs.close()">
        @if (game.content(); as content) {
          <app-family-tree [content]="content" [steps]="game.steps()" [until]="game.world()?.date ?? null" [heading]="false" empty="So far your world has gone the way of history. When a decision changes what comes, it will stand here." />
        }
      </app-dialog>
    } @else if (request('countries')) {
      <app-dialog heading="Countries" (closed)="dialogs.close()">
        <app-country-list [countries]="game.countries()" (selected)="dialogs.open({ kind: 'country', countryId: $event })" />
      </app-dialog>
    } @else if (request('country'); as country) {
      @if (details(country.countryId); as info) {
        <app-dialog [heading]="info.name" (closed)="dialogs.close()">
          <app-country-panel [details]="info" (back)="dialogs.open({ kind: 'countries' })" />
        </app-dialog>
      }
    } @else if (request('restore')) {
      @if (game.restoreProblem(); as problem) {
        <app-dialog heading="This save needs attention" (closed)="cancelRestore()">
          <p>{{ problem.message }}</p>
          <p>{{ problem.canReplay ? 'Replay from the last valid point, or start fresh?' : 'You can start this phase again from the beginning.' }}</p>
          <div class="dialog-actions">
            @if (problem.canReplay) {
              <button type="button" class="primary" (click)="resolveRestore('replay')">Replay from the last valid point</button>
            }
            <button type="button" [class]="problem.canReplay ? 'secondary' : 'primary'" (click)="resolveRestore('fresh')">Start fresh</button>
            <button type="button" class="secondary" (click)="cancelRestore()">Cancel</button>
          </div>
        </app-dialog>
      }
    } @else if (request('import'); as conflict) {
      <app-dialog heading="You already have this timeline" (closed)="dialogs.close()">
        <p>{{ conflictText(conflict.pending) }}</p>
        <div class="dialog-actions">
          <button type="button" class="primary" (click)="storeImport(conflict.pending, 'copy')">Keep both</button>
          <button type="button" class="secondary" (click)="storeImport(conflict.pending, 'replace')">Replace mine</button>
          <button type="button" class="secondary" (click)="dialogs.close()">Cancel</button>
        </div>
      </app-dialog>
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
  protected readonly game = inject(GameService);
  private readonly tasks = inject(PendingTasks);
  private readonly saves = inject(SaveService);

  protected resolveRestore(action: 'replay' | 'fresh'): void {
    this.dialogs.close();
    void this.tasks.run(() => this.game.resolveRestore(action));
  }

  protected conflictText({ conflicts }: TimelineImport): string {
    const phases = conflicts.map((s) => s.phase);
    const which = phases.length === 1 ? `phase ${phases[0]}` : `phases ${phases.slice(0, -1).join(', ')} and ${phases[phases.length - 1]}`;
    return `Your own save of ${which} holds other decisions than the file. Replacing it loses them for good.`;
  }

  protected storeImport(pending: TimelineImport, mode: 'replace' | 'copy'): void {
    this.dialogs.close();
    void this.tasks.run(async () => {
      const save = await this.saves.storeImport(pending, mode);
      this.game.restore(save.saveId);
      if (this.game.restoreProblem()) this.dialogs.open({ kind: 'restore' });
    });
  }

  protected cancelRestore(): void {
    this.game.dismissRestore();
    this.dialogs.close();
  }

  protected details(countryId: string): CountryDetails | null {
    const content = this.game.worldContent();
    const world = this.game.world();
    return content && world ? countryDetails(content, world, countryId) : null;
  }

  /** The open request if it is of this kind, typed for the template. */
  protected request<K extends DialogRequest['kind']>(kind: K): Extract<DialogRequest, { kind: K }> | null {
    const current = this.dialogs.current();
    return current?.kind === kind ? (current as Extract<DialogRequest, { kind: K }>) : null;
  }
}
