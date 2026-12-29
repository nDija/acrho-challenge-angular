import { pagePath, parsePath, PUBLIC_PATH, slug, standingsPath } from '../../public-path';
import { PageLinks } from '../../shared/page-links';
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import type { PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { Subject, catchError, map, of, startWith, switchMap } from 'rxjs';
import { AcrhoApi, Runner, Season, StandingEntry } from '../../core/api/acrho-api.service';
import { Paginator } from '../../shared/paginator';
import { LanguageService } from '../../core/i18n/language.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { RankedRunnerAvatar } from './ranked-runner-avatar';

@Component({
  selector: 'app-standings',
  imports: [RankedRunnerAvatar, DecimalPipe, TranslatePipe, MatButtonModule, MatFormFieldModule, MatSelectModule, MatProgressSpinnerModule, Paginator, PageLinks],
  template: `
    <h1 id="standings-title">{{ 'Classement de la saison' | t }} @if (standings(); as data) { {{ data.year }} }</h1>
    @if (standings(); as data) {
      <mat-form-field appearance="outline">
        <mat-label>{{ 'Saison' | t }}</mat-label>
        <mat-select [value]="year()" (selectionChange)="selectSeason($event.value)">
          @for (season of seasons(); track season.year) {
            <mat-option [value]="season.year">{{ season.year }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <mat-form-field appearance="outline">
        <mat-label>{{ 'Catégorie' | t }}</mat-label>
        <mat-select [value]="category()" (selectionChange)="selectCategory($event.value)">
          <mat-option value="">{{ 'Classement général' | t }}</mat-option>
          @for (item of data.categories; track item.code) {
            <mat-option [value]="item.code">{{ item.label | t }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <label class="include-provisional">
        <input #provisional type="checkbox" [checked]="includeProvisional()" (change)="setIncludeProvisional(provisional.checked)">
        {{ 'Inclure les provisoires' | t }}
      </label>
      @if (includeProvisional()) { <p>{{ 'Classement indicatif' | t }}</p> }
      @if (data.total) {
        <ul class="standing-cards" aria-labelledby="standings-title">
          @for (row of visibleRows(); track row.entry.runnerId) {
            <li class="standing-card" [class.provisional]="row.provisional">
              <div class="card-heading">
                <span class="result-rank" [attr.aria-label]="row.rank === null ? null : ('Rang' | t) + ' ' + row.rank">
                  {{ (row.rank | number:'1.0-0':i18n.locale()) ?? '—' }}
                </span>
                <button class="runner-link result-person" type="button" (click)="openRunner(row.entry, data.year)"
                        [attr.aria-label]="('Voir les résultats de ' | t) + row.entry.firstName + ' ' + row.entry.lastName">
                  <app-ranked-runner-avatar [runner]="row.entry" [rank]="includeProvisional() ? null : row.rank" [failedPictures]="failedPictures" />
                  <div class="result-person-copy"><strong [title]="row.entry.firstName + ' ' + row.entry.lastName">{{ row.entry.firstName }} {{ row.entry.lastName }}</strong></div>
                </button>
                <span class="category-pill" [title]="row.categoryLabel | t">{{ row.categoryLabel | t }}</span>
              </div>
              @if (row.provisional) { <div class="provisional-label">{{ 'Provisoire' | t }}</div> }
              <dl>
                <div><dt>{{ 'Courses' | t }}</dt><dd>{{ row.entry.score.participations | number:'1.0-0':i18n.locale() }}</dd></div>
                <div><dt><abbr [title]="'Points' | t">pts</abbr></dt><dd>{{ row.entry.score.resultPoints | number:'1.0-0':i18n.locale() }}</dd></div>
                <div><dt>{{ 'Bonus' | t }}</dt><dd>{{ row.entry.score.bonusPoints | number:'1.0-0':i18n.locale() }}</dd></div>
                <div class="score-total"><dt>{{ 'Total' | t }}</dt><dd><strong>{{ row.total | number:'1.0-0':i18n.locale() }}</strong></dd></div>
              </dl>
            </li>
          }
        </ul>
        @if (!includeProvisional() && data.size === 20) {
          <app-page-links [base]="base(data.year)" [index]="data.page" [total]="data.total"
                          [label]="'Classement de la saison' | t" />
        }
        @defer (on viewport; hydrate on viewport) {
          <app-paginator [label]="'Classement de la saison' | t" [length]="data.total"
                         [pageIndex]="data.page" [pageSize]="data.size" [pageSizeOptions]="[20, 50, 100]"
                         (page)="changePage($event)" />
        } @placeholder { <div style="min-height: 56px"></div> }
      } @else {
        <p role="status">{{ (category() ? 'Aucun résultat pour cette catégorie.' : 'Aucun classement pour cette saison.') | t }}</p>
      }
    } @else if (standings() === null) {
      <div role="alert">
        {{ 'Le classement est indisponible.' | t }}
        <button mat-button type="button" (click)="reload.next()">{{ 'Réessayer' | t }}</button>
      </div>
    } @else {
      <div role="status">
        <mat-spinner diameter="34" [attr.aria-label]="'Chargement du classement…' | t" />
      </div>
    }
  `,
  styles: `
    :host { display: block; container-type: inline-size; }
    h1 { margin-block: 0 1rem; }
    mat-form-field { width: min(100%, 19rem); }
    .standing-cards {
      display: grid;
      grid-template-columns: 42px minmax(0, 1fr) clamp(3rem, 15cqi, 4.5rem);
      gap: 12px 8px;
      padding: 0;
      margin: 0 0 12px;
      list-style: none;
    }
    .standing-card {
      display: grid;
      grid-column: 1 / -1;
      grid-template-columns: subgrid;
      grid-template-rows: 50px 1rem 2.5rem;
      row-gap: 4px;
      padding: 14px;
      border: 1px solid var(--acrho-border);
      border-radius: 12px;
      background: var(--acrho-surface, color-mix(in srgb, #fff 85%, var(--acrho-soft)));
      color: var(--acrho-heading);
    }
    .card-heading {
      display: grid;
      grid-column: 1 / 4;
      grid-row: 1;
      grid-template-columns: subgrid;
      align-items: center;
    }
    .result-rank { font-variant-numeric: tabular-nums; }
    .card-heading .category-pill {
      box-sizing: border-box;
      width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .provisional-label { grid-column: 2 / -1; grid-row: 2; font-size: .75rem; line-height: 1rem; font-weight: 700; }
    dl {
      display: grid;
      grid-column: 1 / -1;
      grid-row: 3;
      grid-template-columns: repeat(3, minmax(0, 1fr)) minmax(4.5rem, max-content);
      gap: 8px;
      margin: 0;
    }
    dl > div { text-align: end; }
    dt { font-size: .75rem; }
    dt abbr { text-decoration: none; }
    dd { margin: 0; font-variant-numeric: tabular-nums; }
    .runner-link {
      display: grid;
      grid-template-columns: 58px minmax(0, 1fr);
      justify-items: start;
      height: 100%;
      gap: 6px;
      padding: 0;
      border: 0;
      background: transparent;
      color: inherit;
      font: inherit;
      text-align: start;
      cursor: pointer;
    }
    .runner-link app-ranked-runner-avatar { justify-self: center; }
    .runner-link strong {
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      font-size: clamp(1rem, 2.5vw, 1.125rem);
      line-height: 1.25;
      white-space: normal;
      overflow-wrap: anywhere;
    }
    .standing-card:hover { border-color: var(--acrho-accent); }
    .runner-link:focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }
    .provisional { color: #964000; background: #fff5e9; }
    @container (width < 680px) {
      .standing-cards { grid-template-columns: 42px minmax(0, 1fr) clamp(3rem, 15cqi, 4.5rem); column-gap: 6px; }
      .runner-link strong { font-size: clamp(.8rem, 3.5cqi, 1rem); }
      .card-heading .category-pill { text-align: center; padding-inline: 3px; }
    }
    @media (max-width: 640px) {
      .standing-cards { grid-template-columns: 36px minmax(0, 1fr); }
      .standing-card { grid-template-rows: auto 1rem 2.5rem; }
      .card-heading {
        grid-column: 1 / -1;
        grid-template-columns: 36px minmax(5.5rem, 1fr) max-content;
        column-gap: 6px;
        min-height: 50px;
        overflow-x: auto;
      }
      .card-heading .category-pill { width: auto; overflow: visible; }
    }
    @container (min-width: 680px) {
      .standing-cards {
        grid-template-columns: 42px minmax(0, 1fr) 4.5rem 5.5rem repeat(3, clamp(3rem, 6cqi, 5rem)) minmax(5rem, max-content);
        column-gap: clamp(8px, 1.5cqi, 20px);
      }
      .standing-card { grid-template-rows: 50px; align-items: stretch; padding-block: 8px; }
      .card-heading, .provisional-label, dl { grid-row: 1; }
      .provisional-label { grid-column: 4; align-self: center; }
      dl { grid-column: 5 / -1; grid-template-columns: subgrid; align-content: center; column-gap: inherit; }
    }
  `,
})
export class Standings {
  readonly runnerSelected = output<{ runner: Runner; year: number }>();
  readonly seasonSelected = output<number>();

  protected openRunner(entry: StandingEntry, year: number) {
    const { runnerId, firstName, lastName, category, pictureUrl } = entry;
    this.runnerSelected.emit({ runner: { id: runnerId, firstName, lastName, category, pictureUrl, categoryYear: year }, year });
  }
  protected readonly i18n = inject(LanguageService);
  protected readonly failedPictures = new Set<string>();
  private readonly route = parsePath(inject(PUBLIC_PATH));
  protected readonly year = signal<number | undefined>(this.route?.year);
  private readonly selected = signal(this.route?.category ?? '');
  protected readonly category = computed(() =>
    this.standings()?.categories.find(c => slug(c.code) === this.selected())?.code ?? '');
  protected readonly includeProvisional = signal(false);
  private pageIndex = this.route?.view === 'classements' ? this.route.page : 0;
  private pageSize = 20;
  protected readonly reload = new Subject<void>();
  private readonly api = inject(AcrhoApi);
  protected readonly seasons = toSignal(
    this.api.seasons().pipe(map(xs => [...xs].sort((a, b) => b.year - a.year)),
      catchError(() => of([] as Season[]))),
    { initialValue: [] as Season[] },
  );
  protected readonly standings = toSignal(this.reload.pipe(
    startWith(undefined),
    switchMap(() => this.api.standingsPage(this.year(), this.selected(),
      this.includeProvisional(), this.pageIndex, this.pageSize).pipe(catchError(() => of(null)))),
  ));

  protected base(year: number) {
    return standingsPath(year) + (this.selected() ? '/' + this.selected() : '');
  }

  private updateUrl() {
    const year = this.year() ?? this.standings()?.year;
    if (year) history.replaceState(history.state, '', pagePath(this.base(year),
      this.includeProvisional() || this.pageSize !== 20 ? 0 : this.pageIndex));
  }

  protected setIncludeProvisional(include: boolean) {
    this.includeProvisional.set(include);
    this.pageIndex = 0;
    this.updateUrl();
    this.reload.next();
  }

  protected selectCategory(category: string) {
    this.selected.set(category ? slug(category) : '');
    this.pageIndex = 0;
    this.updateUrl();
    this.reload.next();
  }

  protected selectSeason(year: number) {
    this.year.set(year);
    this.seasonSelected.emit(year);
    this.pageIndex = 0;
    this.updateUrl();
    this.reload.next();
  }

  protected changePage({ pageIndex, pageSize }: PageEvent) {
    this.pageIndex = pageIndex;
    this.pageSize = pageSize;
    this.updateUrl();
    this.reload.next();
  }

  protected readonly visibleRows = computed(() => {
    const data = this.standings();
    if (!data) return [];
    const labels = new Map(data.categories.map(item => [item.code, item.label]));
    return data.entries.map(({ entry, rank }) => ({
      entry, rank,
      total: entry.score.resultPoints + entry.score.bonusPoints,
      provisional: entry.score.participations < data.minimumParticipations,
      categoryLabel: entry.category ? labels.get(entry.category) ?? entry.category : '—',
    }));
  });
}
