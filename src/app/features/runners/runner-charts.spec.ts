import { Directive, input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatSelect, MatSelectChange } from '@angular/material/select';
import { By } from '@angular/platform-browser';
import type { ChartData, ChartOptions, Scale, TooltipItem, TooltipModel } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AcrhoApi, type RunnerRankHistory as RankHistory, type RunnerRankPoint, type RunnerResult, type RunnerVdot, type VdotPerformance } from '../../core/api/acrho-api.service';
import { LanguageService } from '../../core/i18n/language.service';
import { RaceWeatherService } from '../races/race-weather.service';
import { RunnerRankHistory } from './runner-rank-history';
import { RunnerVdotChart } from './runner-vdot-chart';

@Directive({ selector: 'canvas[baseChart]' })
class ChartStub {
  readonly data = input.required<ChartData<'line', unknown[]>>();
  readonly options = input.required<ChartOptions<'line'>>();
}

function chart<T>(fixture: ComponentFixture<T>): ChartStub {
  return fixture.debugElement.query(By.directive(ChartStub)).injector.get(ChartStub);
}

const tooltip = {} as TooltipModel<'line'>;
const language = { t: (value: string) => value, locale: () => 'en-US', language: () => 'en', theme: () => 'auto' };

describe('RunnerRankHistory', () => {
  const runnerRankHistory = vi.fn();
  const provisional: RunnerRankPoint = {
    date: '2025-01-12', races: 'Les Collines', rank: 2, points: 80, provisional: true, participated: true,
  };
  const official: RunnerRankPoint = {
    date: '2025-02-09', races: 'La Vallée', rank: 5, points: 95, provisional: false, participated: true,
  };

  beforeEach(() => {
    runnerRankHistory.mockReset();
    TestBed.configureTestingModule({
      providers: [
        { provide: AcrhoApi, useValue: { runnerRankHistory } },
        { provide: LanguageService, useValue: language },
      ],
    });
    TestBed.overrideComponent(RunnerRankHistory, {
      remove: { imports: [BaseChartDirective] },
      add: { imports: [ChartStub] },
    });
  });

  function render() {
    const fixture = TestBed.createComponent(RunnerRankHistory);
    fixture.componentRef.setInput('runnerId', 7);
    fixture.componentRef.setInput('year', 2025);
    fixture.detectChanges();
    return fixture;
  }

  it('prefers an official rank over a better provisional rank and indicates qualification', () => {
    runnerRankHistory.mockReturnValue(of({ closed: false, points: [provisional, official] } satisfies RankHistory));
    const fixture = render();
    const page: HTMLElement = fixture.nativeElement;

    expect(runnerRankHistory).toHaveBeenCalledWith(7, 2025);
    expect(Array.from(page.querySelectorAll('.indicators dd'), item => item.textContent?.trim()))
      .toEqual(['#5', '#5', 'Classé officiellement']);
    expect(chart(fixture).data().datasets[0]).toMatchObject({
      data: [{ x: 0, y: 2 }, { x: 1, y: 5 }], pointStyle: ['rectRot', 'circle'],
    });
    const options = chart(fixture).options();
    expect(options.scales?.['y']).toMatchObject({ reverse: true, min: 1 });
    const callbacks = options.plugins?.tooltip?.callbacks;
    const point = { dataIndex: 0 } as TooltipItem<'line'>;
    expect(callbacks?.title?.call(tooltip, [point])).toEqual(['Les Collines', 'Jan 12']);
    expect(callbacks?.title?.call(tooltip, [])).toBe('');
    expect(callbacks?.label?.call(tooltip, point)).toEqual(['#2 · Provisoire', '80 Points']);
    const tick = options.scales?.['x']?.ticks?.callback;
    expect(tick?.call({} as Scale, 0, 0, [])).toBe('Jan 12');
    expect(tick?.call({} as Scale, 99, 0, [])).toBe('');
  });

  it('shows the gain between official ranks and lets the user inspect an earlier day', () => {
    const improved = { ...official, date: '2025-03-09', rank: 3, points: 120, participated: false };
    runnerRankHistory.mockReturnValue(of({ closed: true, points: [official, improved] } satisfies RankHistory));
    const fixture = render();
    const page: HTMLElement = fixture.nativeElement;

    expect(page.querySelector('.trend.up')?.textContent).toContain('↑ 2');
    expect(page.textContent).toContain('Place finale');
    const select = fixture.debugElement.query(By.directive(MatSelect)).injector.get(MatSelect);
    expect(select.value).toBe(improved.date);
    select.selectionChange.emit(new MatSelectChange(select, official.date));
    fixture.detectChanges();
    expect(select.value).toBe(official.date);
    expect(page.textContent).toContain('#5 · 95 Points');
    const callback = chart(fixture).options().plugins?.tooltip?.callbacks?.label;
    expect(callback?.call(tooltip, { dataIndex: 1 } as TooltipItem<'line'>))
      .toEqual(['#3', '120 Points', 'Absent']);
  });

  it('distinguishes loading, API failure, and an empty history after changing seasons', () => {
    const pending = new Subject<RankHistory>();
    runnerRankHistory.mockReturnValueOnce(pending).mockReturnValueOnce(of({ closed: false, points: [] }));
    const fixture = render();
    const page: HTMLElement = fixture.nativeElement;
    expect(page.textContent).toContain('Chargement du classement');

    pending.error(new Error('Unavailable'));
    fixture.detectChanges();
    expect(page.textContent).toContain('Le classement est indisponible.');

    fixture.componentRef.setInput('year', 2024);
    fixture.detectChanges();
    expect(runnerRankHistory).toHaveBeenLastCalledWith(7, 2024);
    expect(page.textContent).toContain('Aucun score cette saison.');
  });
});

describe('RunnerVdotChart', () => {
  const runnerVdot = vi.fn();
  const forRace = vi.fn();
  const performance: VdotPerformance = {
    raceId: 42, raceName: 'Les Collines', date: '2025-05-10', distanceMeters: 10000,
    durationSeconds: 2400, vdot: 48.5, reliability: 'STANDARD', warnings: [],
  };
  const data: RunnerVdot = {
    runnerId: 7, seasonId: 3, firstCalendarRaceDate: '2025-04-12',
    statistics: { bestVdot: 50, averageVdot: 49.25, firstVdot: 48.5, lastVdot: 50,
      evolution: 1.5, raceCount: 3, validRaceCount: 2 },
    performances: [
      performance,
      { ...performance, raceName: 'La Vallée', vdot: 50, reliability: 'ESTIMATED' },
      { ...performance, raceId: 43, vdot: null },
    ],
  };
  const result: RunnerResult = {
    raceId: 42, raceName: 'Les Collines', raceDate: '2025-05-10', city: '  Tournai  ',
    routeId: 1, routeLabel: '10 km', result: { runner: { id: 7, firstName: 'Camille', lastName: 'Martin' } },
  };
  const dayNumber = (date: string) => Date.parse(date) / 86_400_000;

  beforeEach(() => {
    runnerVdot.mockReset();
    forRace.mockReset();
    forRace.mockReturnValue(of({ temperature: 15, precipitation: 0, wind: 12 }));
    TestBed.configureTestingModule({
      providers: [
        { provide: AcrhoApi, useValue: { runnerVdot } },
        { provide: RaceWeatherService, useValue: { forRace } },
        { provide: LanguageService, useValue: language },
      ],
    });
    TestBed.overrideComponent(RunnerVdotChart, {
      remove: { imports: [BaseChartDirective] },
      add: { imports: [ChartStub] },
    });
  });

  function render(results: RunnerResult[] = []) {
    const fixture = TestBed.createComponent(RunnerVdotChart);
    fixture.componentRef.setInput('runnerId', 7);
    fixture.componentRef.setInput('seasonId', 3);
    fixture.componentRef.setInput('year', 2025);
    fixture.componentRef.setInput('results', results);
    fixture.detectChanges();
    return fixture;
  }

  it('omits invalid performances, marks estimates and looks up weather once per race', () => {
    runnerVdot.mockReturnValue(of(data));
    const fixture = render([result, { ...result, raceId: 43 }]);
    const page: HTMLElement = fixture.nativeElement;

    expect(runnerVdot).toHaveBeenCalledWith(7, 3);
    expect(chart(fixture).data().datasets[0]).toMatchObject({
      data: [{ y: 48.5 }, { y: 50 }], pointStyle: ['circle', 'rectRot'],
    });
    expect(chart(fixture).options().scales?.['x']).toMatchObject({
      min: dayNumber('2025-04-12') - 1, suggestedMax: dayNumber('2025-05-10'),
    });
    expect(page.textContent).toContain('VDOT estimé');
    expect(forRace).toHaveBeenCalledExactlyOnceWith('Tournai', '2025-05-10');
    expect(page.querySelector('a[href="https://open-meteo.com/"]')).not.toBeNull();
    const callbacks = chart(fixture).options().plugins?.tooltip?.callbacks;
    const [standard, estimated] = chart(fixture).data().datasets[0].data.map(raw => ({ raw }) as TooltipItem<'line'>);
    expect(callbacks?.title?.call(tooltip, [standard])).toBe('Les Collines');
    expect(callbacks?.title?.call(tooltip, [])).toBe('');
    expect(callbacks?.label?.call(tooltip, standard)).toEqual(['May 10, 2025', '10 km · 40:00', 'VDOT · 48.5']);
    expect(callbacks?.label?.call(tooltip, estimated)).toContain('VDOT estimé · 50');
    expect(callbacks?.afterLabel?.call(tooltip, estimated)).toEqual([
      'Température moyenne · 15 °C', 'Précipitations · 0 mm', 'Vent maximal · 12 km/h',
    ]);
  });

  it('gives a single race day room on both sides when the season start is unknown', () => {
    runnerVdot.mockReturnValue(of({ ...data, firstCalendarRaceDate: null }));
    const fixture = render();
    const raceDay = dayNumber(performance.date);

    expect(chart(fixture).options().scales?.['x']).toMatchObject({
      suggestedMin: raceDay - 1, suggestedMax: raceDay + 1,
    });
    expect(forRace).not.toHaveBeenCalled();
    const callbacks = chart(fixture).options().plugins?.tooltip?.callbacks;
    const point = { raw: chart(fixture).data().datasets[0].data[0] } as TooltipItem<'line'>;
    expect(callbacks?.afterLabel?.call(tooltip, point)).toEqual([]);
  });

  it('retries after a failed request and shows the empty state when no performance qualifies', () => {
    runnerVdot.mockReturnValueOnce(throwError(() => new Error('Unavailable'))).mockReturnValueOnce(of({
      ...data, performances: [], statistics: { ...data.statistics, validRaceCount: 0 },
    }));
    const fixture = render();
    const page: HTMLElement = fixture.nativeElement;
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Le VDOT est indisponible.');

    page.querySelector<HTMLButtonElement>('[role="alert"] button')!.click();
    fixture.detectChanges();
    expect(runnerVdot).toHaveBeenCalledTimes(2);
    expect(page.querySelector('[role="alert"]')).toBeNull();
    expect(page.querySelector('[role="status"]')?.textContent).toContain('Aucun VDOT calculable');
    expect(page.querySelector('canvas')).toBeNull();
  });
});
