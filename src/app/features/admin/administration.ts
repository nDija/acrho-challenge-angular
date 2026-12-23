import { AdminClubs } from './admin-clubs';
import { AdminRunners } from './admin-runners';
import { AdminSeasonRules } from './admin-season-rules';
import { CalendarImportPage } from './calendar-import/calendar-import.page';
import type { SeasonReport } from '../../core/api/acrho-api.service';
import { Component, inject, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { AcrhoApi } from '../../core/api/acrho-api.service';
import { MatTabsModule } from '@angular/material/tabs';
import { AdminRaceMail } from './admin-race-mail';
import { AdminSeasonCalendar } from './admin-season-calendar';
import { AdminRaceStatuses } from './admin-race-statuses';
import { AdminLinkRequests } from './admin-link-requests';
import { ImportAdministration } from './import-administration';
import { ResultNotifications } from '../results/result-notifications';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

@Component({
  selector: 'app-administration',
  imports: [AdminClubs, AdminRunners, AdminSeasonRules, MatTabsModule, AdminRaceMail, AdminRaceStatuses, AdminLinkRequests, AdminSeasonCalendar, ImportAdministration, ResultNotifications, TranslatePipe, CalendarImportPage],
  template: `
    <p class="deployed-version">
      Version déployée du backend
      @if (deployedVersion(); as build) {
        <strong>{{ build.version || 'inconnue' }}</strong>
        @if (build.commit) {
          <code [title]="build.commit">{{ build.commit.slice(0, 8) }}</code>
        }
      } @else if (deployedVersion() === null) {
        <span>indisponible</span>
      } @else {
        <span>chargement…</span>
      }
    </p>
    <mat-tab-group [preserveContent]="true" [animationDuration]="'0ms'">
      <mat-tab [label]="'Erreurs d’import' | t">
        <ng-template matTabContent>
          <app-import-administration />
        </ng-template>
      </mat-tab>
      <mat-tab [label]="'Statut des courses' | t">
        <ng-template matTabContent>
          <app-admin-race-statuses (statusChanged)="statusChanged.emit($event)" />
        </ng-template>
      </mat-tab>
      <mat-tab [label]="'Calendrier de la saison' | t">
        <ng-template matTabContent>
          <app-admin-season-calendar (calendarChanged)="calendarChanged.emit($event)" (seasonChanged)="seasonChanged.emit($event)" />
        </ng-template>
      </mat-tab>
      <mat-tab [label]="'Règlement par saison' | t">
        <ng-template matTabContent>
          <app-admin-season-rules />
        </ng-template>
      </mat-tab>
      <mat-tab label="Clubs">
        <ng-template matTabContent><app-admin-clubs /></ng-template>
      </mat-tab>
      <mat-tab label="Coureurs">
        <ng-template matTabContent><app-admin-runners /></ng-template>
      </mat-tab>
      <mat-tab [label]="'Mails de résultats' | t">
        <ng-template matTabContent>
          <app-admin-race-mail />
        </ng-template>
      </mat-tab>
      <mat-tab [label]="'Liaisons de comptes' | t">
        <ng-template matTabContent>
          <app-admin-link-requests />
        </ng-template>
      </mat-tab>
      <mat-tab [label]="'Import calendrier' | t">
        <ng-template matTabContent>
          <app-calendar-import />
        </ng-template>
      </mat-tab>
      <mat-tab [label]="'Notifications' | t">
        <ng-template matTabContent>
          <app-result-notifications [adminTest]="true" />
        </ng-template>
      </mat-tab>
    </mat-tab-group>
  `,
  styles: [`
    .deployed-version { margin: 0 0 16px; color: var(--acrho-muted); }
    .deployed-version strong, .deployed-version code { margin-left: 6px; color: var(--acrho-heading); }
    app-import-administration, app-admin-race-statuses, app-result-notifications { display: block; padding-top: 20px; }
    app-import-administration, app-admin-race-statuses, app-admin-race-mail { padding-inline: 4px; }
    app-admin-season-calendar { display: block; padding: 20px 4px 0; }
    app-admin-runners { display: block; padding-top: 20px; }
  `],
})
export class Administration {
  readonly deployedVersion = toSignal(inject(AcrhoApi).adminVersion().pipe(catchError(() => of(null))));
  readonly statusChanged = output<number>();
  readonly calendarChanged = output<number>();
  readonly seasonChanged = output<SeasonReport>();
}
