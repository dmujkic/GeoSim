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
import { t } from '../i18n/language';

/** Renders whichever dialog DialogService has open. Placed outside `.app-body`, which goes inert meanwhile. */
@Component({
  selector: 'app-dialog-outlet',
  imports: [AboutPanel, Dialog, FamilyTreeView, SettingsPanel, CodexPanel, CountryList, CountryPanel],
  template: `
    @if (request('settings')) {
      <app-dialog [heading]="t().menu.settings" (closed)="dialogs.close()"><app-settings-panel /></app-dialog>
    } @else if (request('about')) {
      <app-dialog [heading]="t().menu.about" (closed)="dialogs.close()">
        <app-about-panel [contentVersion]="game.content()?.version ?? ''" />
      </app-dialog>
    } @else if (request('codex'); as codex) {
      <app-dialog [heading]="t().menu.codex" (closed)="dialogs.close()">
        <app-codex-panel [entries]="game.content()?.codex ?? []" [entryId]="codex.entryId" />
      </app-dialog>
    } @else if (request('family')) {
      <app-dialog [heading]="t().dialogs.family" (closed)="dialogs.close()">
        @if (game.content(); as content) {
          <app-family-tree [content]="content" [steps]="game.steps()" [until]="game.world()?.date ?? null" [heading]="false" [empty]="t().dialogs.familyEmpty" />
        }
      </app-dialog>
    } @else if (request('countries')) {
      <app-dialog [heading]="t().menu.countries" (closed)="dialogs.close()">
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
        <app-dialog [heading]="t().dialogs.restore" (closed)="cancelRestore()">
          <p>{{ problem.message }}</p>
          <p>{{ problem.canReplay ? t().dialogs.restoreReplay : t().dialogs.restoreAgain }}</p>
          <div class="dialog-actions">
            @if (problem.canReplay) {
              <button type="button" class="primary" (click)="resolveRestore('replay')">{{ t().dialogs.replay }}</button>
            }
            <button type="button" [class]="problem.canReplay ? 'secondary' : 'primary'" (click)="resolveRestore('fresh')">{{ t().dialogs.fresh }}</button>
            <button type="button" class="secondary" (click)="cancelRestore()">{{ t().common.cancel }}</button>
          </div>
        </app-dialog>
      }
    } @else if (request('import'); as conflict) {
      <app-dialog [heading]="t().dialogs.conflict" (closed)="dialogs.close()">
        <p>{{ conflictText(conflict.pending) }}</p>
        <div class="dialog-actions">
          <button type="button" class="primary" (click)="storeImport(conflict.pending, 'copy')">{{ t().dialogs.keepBoth }}</button>
          <button type="button" class="secondary" (click)="storeImport(conflict.pending, 'replace')">{{ t().dialogs.replace }}</button>
          <button type="button" class="secondary" (click)="dialogs.close()">{{ t().common.cancel }}</button>
        </div>
      </app-dialog>
    } @else if (request('notice'); as notice) {
      <app-dialog [heading]="notice.title" (closed)="dialogs.close()">
        <p>{{ notice.message }}</p>
        <div class="dialog-actions"><button type="button" class="primary" (click)="dialogs.close()">{{ t().dialogs.ok }}</button></div>
      </app-dialog>
    }
  `,
})
export class DialogOutlet {
  protected readonly t = t;
  protected readonly dialogs = inject(DialogService);
  protected readonly game = inject(GameService);
  private readonly tasks = inject(PendingTasks);
  private readonly saves = inject(SaveService);

  protected resolveRestore(action: 'replay' | 'fresh'): void {
    this.dialogs.close();
    void this.tasks.run(() => this.game.resolveRestore(action));
  }

  protected conflictText({ conflicts }: TimelineImport): string {
    return t().dialogs.conflictHow(conflicts.map((s) => s.phase));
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
