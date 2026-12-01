import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { ChartData, ChartOptions, LineController, LineElement, LinearScale, PointElement, Tooltip } from 'chart.js';
import { BaseChartDirective, provideCharts } from 'ng2-charts';
import { catchError, of, startWith, switchMap } from 'rxjs';
import { AcrhoApi, RunnerRankPoint } from '../../core/api/acrho-api.service';
import { LanguageService } from '../../core/i18n/language.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

@Component({
  selector: 'app-runner-rank-history',
  imports: [BaseChartDirective, DecimalPipe, MatFormFieldModule, MatSelectModule, TranslatePipe],
  providers: [provideCharts({ registerables: [LineController, LineElement, LinearScale, PointElement, Tooltip] })],
  template: `
    <section aria-labelledby="runner-rank-history-title">
      <h2 id="runner-rank-history-title">{{ 'Évolution au classement général' | t }} {{ year() }}</h2>
      @if (history(); as data) {
        @if (current(); as latest) {
          <dl class="indicators">
            <div>
              <dt>{{ 'Meilleure place' | t }}</dt>
              <dd>#{{ best()?.rank | number:'1.0-0':i18n.locale() }}</dd>
              @if (best()?.provisional) { <small>{{ 'Provisoire' | t }}</small> }
            </div>
            <div>
              <dt>{{ (data.closed ? 'Place finale' : 'Place actuelle') | t }}</dt>
              <dd>#{{ latest.rank | number:'1.0-0':i18n.locale() }}</dd>
              @if (latest.provisional) { <small>{{ 'Provisoire' | t }}</small> }
            </div>
            <div>
              <dt>{{ 'Tendance' | t }}</dt>
              <dd>
                @if (qualified()) {
                  {{ 'Classé officiellement' | t }}
                } @else if (trend(); as change) {
                  <span class="trend" [class.up]="change > 0" [class.down]="change < 0">
                    {{ change > 0 ? '↑' : '↓' }} {{ (change > 0 ? change : -change) | number:'1.0-0':i18n.locale() }}
                  </span>
                } @else {
                  @if (trend() === 0) { <span class="trend stable">{{ 'Stable' | t }}</span> }
                  @else { — }
                }
              </dd>
            </div>
          </dl>
          @if (hasProvisional()) { <p>{{ 'Les pointillés indiquent les places provisoires.' | t }}</p> }
          <div class="rank-chart">
            <canvas baseChart type="line" [data]="chartData()" [options]="chartOptions()"
                    role="img" aria-labelledby="runner-rank-history-title"></canvas>
          </div>
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="race-selection">
            <mat-label>{{ 'Journée de course' | t }}</mat-label>
            <mat-select [value]="selectedPoint()?.date" (selectionChange)="selectedDay.set($event.value)">
              @for (point of newestFirst(); track point.date) {
                <mat-option [value]="point.date">{{ formatDate(point.date) }} · {{ point.races }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          @if (selectedPoint(); as point) {
            <p>#{{ point.rank | number:'1.0-0':i18n.locale() }} · {{ point.points | number:'1.0-0':i18n.locale() }} {{ 'Points' | t }}
              @if (point.provisional) { · {{ 'Provisoire' | t }} }
              @if (!point.participated) { · {{ 'Absent' | t }} }
            </p>
          }
        } @else {
          <p>{{ 'Aucun score cette saison.' | t }}</p>
        }
      } @else {
        <p role="status">{{ (history() === null ? 'Le classement est indisponible.' : 'Chargement du classement…') | t }}</p>
      }
    </section>
  `,
  styles: `
    section { padding: 20px; border: 1px solid var(--acrho-border); border-radius: 14px; background: var(--acrho-surface, #fff); color: var(--acrho-heading); }
    h2 { margin: 0 0 16px; font-size: 1.2rem; }
    .indicators { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 0; }
    .indicators > div { padding: 10px; border-radius: 10px; background: var(--acrho-soft); }
    dt, small, p { font-size: .85rem; color: var(--acrho-text); }
    dd { margin: 4px 0; font-weight: 700; overflow-wrap: anywhere; }
    .rank-chart { position: relative; height: clamp(240px, 40vw, 360px); }
    .trend { display: inline-block; border-radius: 999px; padding: 2px 8px; }
    .up { background: #dcfce7; color: #14532d; }
    .down { background: #fee2e2; color: #7f1d1d; }
    .stable { background: #ffedd5; color: #7c2d12; }
    .race-selection { width: min(100%, 420px); margin-top: 12px; }
    @media (max-width: 500px) { section { padding: 12px; } .indicators > div { padding: 8px; } }
  `,
})
export class RunnerRankHistory {
  readonly runnerId = input.required<number>();
  readonly year = input.required<number>();
  protected readonly i18n = inject(LanguageService);
  private readonly api = inject(AcrhoApi);
  private readonly request = computed(() => ({ runnerId: this.runnerId(), year: this.year() }));
  protected readonly selectedDay = signal<string | null>(null);

  protected readonly history = toSignal(toObservable(this.request).pipe(
    switchMap(({ runnerId, year }) => {
      this.selectedDay.set(null);
      return this.api.runnerRankHistory(runnerId, year).pipe(catchError(() => of(null)), startWith(undefined));
    }),
  ));
  private readonly points = computed(() => this.history()?.points ?? []);
  protected readonly current = computed(() => this.points().at(-1));
  protected readonly newestFirst = computed(() => [...this.points()].reverse());
  protected readonly selectedPoint = computed(() =>
    this.points().find(point => point.date === this.selectedDay()) ?? this.current(),
  );
  private readonly previous = computed(() => this.points().at(-2));
  protected readonly hasProvisional = computed(() => this.points().some(point => point.provisional));
  protected readonly best = computed(() => this.points().reduce<RunnerRankPoint | undefined>((best, point) => {
    if (!best || (best.provisional && !point.provisional)) return point;
    return best.provisional === point.provisional && point.rank < best.rank ? point : best;
  }, undefined));
  protected readonly qualified = computed(() => this.previous()?.provisional === true && this.current()?.provisional === false);
  protected readonly trend = computed(() => {
    const before = this.previous();
    const after = this.current();
    if (!before) return null;
    return after?.provisional === before.provisional ? before.rank - after.rank : null;
  });

  protected readonly chartData = computed<ChartData<'line', { x: number; y: number }[]>>(() => ({
    datasets: [{
      data: this.points().map((point, index) => ({ x: index, y: point.rank })),
      borderColor: '#467bc0',
      backgroundColor: '#467bc0',
      pointRadius: 4,
      pointHitRadius: 10,
      pointStyle: this.points().map(point => point.provisional ? 'rectRot' : 'circle'),
      segment: {
        borderDash: ({ p0DataIndex, p1DataIndex }) =>
          this.points()[p0DataIndex]?.provisional || this.points()[p1DataIndex]?.provisional ? [5, 4] : undefined,
      },
    }],
  }));

  protected readonly chartOptions = computed<ChartOptions<'line'>>(() => {
    const locale = this.i18n.locale();
    const number = new Intl.NumberFormat(locale);
    return {
      locale,
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'nearest', intersect: false, axis: 'x' },
      scales: {
        x: {
          type: 'linear',
          ticks: { precision: 0, maxTicksLimit: 6, callback: index => {
            const point = this.points()[Number(index)];
            return point ? this.formatDate(point.date) : '';
          } },
        },
        y: { type: 'linear', reverse: true, min: 1, ticks: { precision: 0 } },
      },
      plugins: {
        tooltip: { callbacks: {
          title: items => {
            const point = this.points()[items[0]?.dataIndex ?? -1];
            return point ? [point.races, this.formatDate(point.date)] : '';
          },
          label: item => {
            const point = this.points()[item.dataIndex];
            return [
              '#' + number.format(point.rank) + (point.provisional ? ' · ' + this.i18n.t('Provisoire') : ''),
              number.format(point.points) + ' ' + this.i18n.t('Points'),
              ...(point.participated ? [] : [this.i18n.t('Absent')]),
            ];
          },
        } },
      },
    };
  });

  protected formatDate(date: string): string {
    return new Intl.DateTimeFormat(this.i18n.locale(), { day: 'numeric', month: 'short', timeZone: 'UTC' })
      .format(new Date(date));
  }
}
