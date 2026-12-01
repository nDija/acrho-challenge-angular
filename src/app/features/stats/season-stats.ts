import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  ArcElement, BarController, BarElement, CategoryScale, ChartData, ChartOptions,
  LinearScale, PieController, Tooltip,
} from 'chart.js';
import { BaseChartDirective, provideCharts } from 'ng2-charts';
import { catchError, of, startWith, switchMap } from 'rxjs';
import { AcrhoApi, Season, SeasonStatistics, StatisticsCount } from '../../core/api/acrho-api.service';
import { LanguageService } from '../../core/i18n/language.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

type ChartType = 'bar' | 'pie';

const categoryColors = ['#5794f2', '#73bf69', '#f2cc0c', '#ff9830', '#b877d9', '#f2495c',
  '#56a0a9', '#3274d9', '#a5b84a', '#f38bbb'];

@Component({
  selector: 'app-season-stats',
  imports: [BaseChartDirective, TranslatePipe],
  providers: [provideCharts({
    registerables: [ArcElement, BarController, BarElement, CategoryScale, LinearScale, PieController, Tooltip],
  })],
  template: `
    <h1>{{ 'Stats' | t }}</h1>
    <label class="season-filter">
      {{ 'Saison' | t }}
      <select [value]="selectedYear()" (change)="selectedYear.set(+$any($event.target).value)">
        @for (season of seasons(); track season.id) {
          <option [value]="season.year" [selected]="season.year === selectedYear()">{{ season.year }}</option>
        }
      </select>
    </label>

    @if (statistics() === null) {
      <p role="status">{{ 'Chargement…' | t }}</p>
    } @else if (statistics() === 'error') {
      <p role="alert">{{ 'Impossible de charger les statistiques.' | t }}</p>
    } @else {
      <div class="stats-grid">
        @for (panel of panels(); track panel.title) {
          <section class="panel">
            <h2>{{ panel.title | t }}</h2>
            @if (panel.showAllTicks && panel.rows.length) {
              <label class="percentile-filter">
                <span>{{ 'Percentile minimum' | t }} · P{{ percentile() }}</span>
                <input type="range" min="0" max="99" step="1" [value]="percentile()"
                       (input)="percentile.set(+$any($event.target).value)"
                       [attr.aria-valuetext]="'P' + percentile()">
              </label>
              <p class="percentile-summary">
                {{ 'Part des coureurs visée' | t }} {{ 100 - percentile() }} %
                @if (panel.minimum !== null) {
                  · {{ 'Nombre minimum de courses' | t }} {{ panel.minimum }}
                }
              </p>
            }
            @if (panel.rows.length) {
              <div class="chart">
                <canvas baseChart role="img" [attr.aria-label]="panel.title | t"
                        [type]="panel.type" [data]="panel.data" [options]="panel.options"></canvas>
              </div>
              <details>
                <summary>{{ 'Voir les données' | t }}</summary>
                <dl>
                  @for (row of panel.visibleRows; track $index) {
                    <dt>{{ row.label }}</dt>
                    <dd>{{ row.value }}</dd>
                  }
                </dl>
              </details>
            } @else {
              <p>{{ 'Aucune donnée' | t }}</p>
            }
          </section>
        }
      </div>
    }
  `,
  styles: `
    :host { display: block; color: var(--acrho-heading); }
    h1 { margin: 0 0 1rem; font-size: clamp(1.8rem, 4vw, 2.65rem); }
    .season-filter { display: inline-flex; gap: .6rem; align-items: center; margin-bottom: 1rem; }
    select { font: inherit; color: inherit; background: var(--acrho-soft); border: 1px solid var(--acrho-border); border-radius: .4rem; padding: .3rem .6rem; }
    .stats-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: .8rem; }
    .panel { min-width: 0; padding: .9rem; border: 1px solid var(--acrho-border); border-radius: .65rem; }
    h2 { font-size: 1rem; margin: 0 0 .75rem; }
    .chart { position: relative; height: 15rem; }
    .percentile-filter { display: grid; gap: .35rem; max-width: 24rem; }
    .percentile-filter input { width: 100%; margin: 0; accent-color: var(--acrho-accent); }
    .percentile-summary { margin: .35rem 0 .75rem; color: var(--acrho-muted); font-size: .85rem; }
    details { margin-top: .6rem; font-size: .85rem; }
    dl { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .3rem .8rem; }
    dd { margin: 0; text-align: right; }
  `,
})
export class SeasonStats {
  private readonly api = inject(AcrhoApi);
  private readonly language = inject(LanguageService);
  readonly seasons = input.required<Season[]>();
  readonly year = input.required<number>();
  protected readonly selectedYear = linkedSignal(() => this.year());
  protected readonly percentile = signal(80);

  protected readonly statistics = toSignal(toObservable(this.selectedYear).pipe(
    switchMap(year => this.api.seasonStatistics(year).pipe(
      startWith(null),
      catchError(() => of('error' as const)),
    )),
  ), { initialValue: null });

  protected readonly panels = computed(() => {
    const stats = this.statistics();
    if (!stats || stats === 'error') return [];
    const byRaceCount = [...stats.byRaceCount].sort((a, b) => Number(a.label) - Number(b.label));
    const percentile = this.percentile();
    const total = byRaceCount.reduce((sum, row) => sum + row.count, 0);
    const excluded = Math.floor(total * percentile / 100);
    let cumulative = 0;
    const threshold = percentile > 0
      ? byRaceCount.find(row => {
          cumulative += row.count;
          return cumulative > excluded;
        })
      : undefined;
    return [
      this.panel(stats.bySeason, 'Nombre de coureurs par saison'),
      this.panel(stats.byRace, 'Nombre de coureurs par course', 'bar', { compact: true }),
      this.panel(byRaceCount, 'Nombre de courses par coureur', 'bar', { showAllTicks: true, minimum: threshold?.label ?? null }),
      this.panel(stats.byCategory, 'Répartition des coureurs par catégorie', 'pie'),
    ];
  });

  private panel(
    counts: StatisticsCount[], title: string, type: ChartType = 'bar',
    { compact = false, showAllTicks = false, minimum = null as string | null } = {},
  ) {
    const total = counts.reduce((sum, row) => sum + row.count, 0);
    const percent = new Intl.NumberFormat(this.language.locale(), { style: 'percent', maximumFractionDigits: 1 });
    const rows = counts.map(row => ({
      label: row.label ?? this.language.t('Sans catégorie'),
      count: row.count,
      value: type === 'pie' && total > 0 ? percent.format(row.count / total) : row.count,
    }));
    const visibleRows = minimum === null ? rows : rows.filter(row => Number(row.label) >= Number(minimum));
    const data: ChartData<ChartType, (number | null)[], string> = {
      labels: rows.map(row => row.label),
      datasets: [{
        data: rows.map(row => minimum !== null && Number(row.label) < Number(minimum) ? null : row.count),
        backgroundColor: type === 'pie' ? rows.map((_, index) => categoryColors[index % categoryColors.length]) : '#73bf69',
      }],
    };
    const options: ChartOptions<ChartType> = {
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: item => String(rows[item.dataIndex].value) } },
      },
      scales: type === 'bar' ? {
        x: { display: !compact, ticks: { maxRotation: 0, autoSkip: !showAllTicks } },
        y: { display: !compact, beginAtZero: true, ticks: { precision: 0 } },
      } : undefined,
    };
    return { title, type, rows, visibleRows, data, options, showAllTicks, minimum };
  }
}