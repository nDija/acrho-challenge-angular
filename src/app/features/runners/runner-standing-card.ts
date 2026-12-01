import { DecimalPipe, TitleCasePipe } from '@angular/common';
import { Component, computed, inject, input, output } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, of, startWith, switchMap } from 'rxjs';
import { MatIconModule } from '@angular/material/icon';
import { AcrhoApi } from '../../core/api/acrho-api.service';
import { LanguageService } from '../../core/i18n/language.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

@Component({
  selector: 'app-runner-standing-card',
  imports: [DecimalPipe, TitleCasePipe, MatIconModule, TranslatePipe],
  host: { role: 'region' },
  template: `
    <button class="rank-history-toggle" type="button" [disabled]="year() == null"
            aria-controls="runner-rank-history-panel" [attr.aria-expanded]="expanded()"
            [attr.aria-label]="'Évolution au classement général' | t" (click)="historyToggled.emit()">
      <mat-icon aria-hidden="true">{{ expanded() ? 'expand_less' : 'expand_more' }}</mat-icon>
    </button>
    <ng-content />
    <div>
      <div class="heading">
        <h2 id="runner-standing-title">{{ 'CLASSEMENT' | t | titlecase }}</h2>
        @if (standing(); as data) { <span>{{ data.year }}</span> }
      </div>
      @if (standing(); as data) {
        @if (data.placement; as placement) {
          <dl [class.provisional]="placement.provisional">
            <div>
              <dt>{{ 'Général' | t }}</dt>
              <dd>{{ placement.overallRank ?? '—' }}</dd>
            </div>
            <div>
              <dt>{{ 'Catégorie' | t }} @if (placement.category) { ({{ placement.category }}) }</dt>
              <dd>{{ placement.categoryRank ?? '—' }}</dd>
            </div>
            <div>
              <dt>{{ 'Courses' | t }}</dt>
              <dd>{{ placement.participations ?? '—' }}</dd>
            </div>
            <div>
              <dt>{{ 'Points' | t }}</dt>
              <dd>{{ placement.points | number:'1.0-0':i18n.locale() }}</dd>
            </div>
          </dl>
          @if (placement.provisional) { <p class="provisional">{{ 'Provisoire' | t }}</p> }
        } @else {
          <p>{{ 'Aucun score cette saison.' | t }}</p>
        }
      } @else {
        <p role="status">{{ (standing() === null ? 'Le classement est indisponible.' : 'Chargement du classement…') | t }}</p>
      }
    </div>
  `,
  styles: `
    :host { position: relative; }
    .rank-history-toggle { position: absolute; inset: 0; width: 100%; border: 0; border-radius: inherit; background: transparent; cursor: pointer; }
    .rank-history-toggle mat-icon { position: absolute; inset-block-start: 6px; inset-inline-end: 6px; color: var(--acrho-heading); font-size: 18px; }
    .rank-history-toggle:focus-visible { outline: 2px solid var(--acrho-accent); outline-offset: 2px; }
    .rank-history-toggle:disabled { cursor: default; }
    .heading { display: flex; align-items: baseline; gap: 6px; }
    h2 { margin: 0; color: var(--acrho-heading); font: 800 1rem Manrope, sans-serif; }
    .heading span, dt, p { color: var(--acrho-muted); font-size: 11px; }
    dl { display: flex; flex-wrap: wrap; gap: 6px 16px; margin: 4px 0 0; }
    dl > div { display: flex; flex-direction: column-reverse; }
    dd { margin: 0; font: 800 22px Manrope, sans-serif; font-variant-numeric: tabular-nums; }
    p { margin: 4px 0 0; }
    @media (641px <= width <= 800px) {
      :host > div { width: 100%; min-width: 0; }
      .heading { flex-wrap: wrap; justify-content: center; gap: 1px 4px; }
      h2 { font-size: .75rem; }
      dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; }
      dd { font-size: .85rem; }
      dt { font-size: 9px; }
    }
    .provisional { color: #964000; }
  `,
})
export class RunnerStandingCard {
  readonly runnerId = input.required<number>();
  readonly year = input<number>();
  readonly expanded = input(false);
  readonly historyToggled = output<void>();
  private readonly request = computed(() => ({ id: this.runnerId(), year: this.year() }));
  protected readonly i18n = inject(LanguageService);
  private readonly api = inject(AcrhoApi);
  protected readonly standing = toSignal(toObservable(this.request).pipe(
    switchMap(({ id, year }) => this.api.runnerStanding(id, year).pipe(
      catchError(() => of(null)),
      startWith(undefined),
    )),
  ));
}