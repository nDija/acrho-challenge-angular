import { ChangeDetectorRef, DestroyRef, inject } from '@angular/core';
import type { HttpErrorResponse } from '@angular/common/http';
import { forkJoin, map, of, switchMap, type Subscription } from 'rxjs';
import { AcrhoApi, type Me, type Runner, type RunnerResult, type Season } from '../../core/api/acrho-api.service';

export class RunnerProfileState {
  private readonly api = inject(AcrhoApi);
  private readonly cdr = inject(ChangeDetectorRef);

  runner?: Runner;
  year?: number;
  showVdot = false;
  showRankHistory = false;

  years: number[] = [];
  results: RunnerResult[] = [];
  readonly pendingBoosts = new Set<string>();
  readonly failedBoosts = new Set<string>();
  loading = false;
  error = '';
  private requestId = 0;
  private request?: Subscription;
  constructor(
    private readonly user: () => Me | undefined,
    private readonly seasons: () => Season[],
    private readonly unauthorized: (error: HttpErrorResponse) => void,
  ) {
    inject(DestroyRef).onDestroy(() => this.close());
  }

  get season() {
    return this.seasons().find(season => season.year === this.year);
  }

  selectYear(year: number) {
    this.year = year;
    this.load();
  }

  toggleBoost(entry: RunnerResult, runnerId: number) {
    const senderId = this.user()?.runnerId;
    const raceId = entry.raceId;
    const key = runnerId + ':' + raceId;
    const sent = entry.boostedByViewer;
    if (senderId == null || senderId === runnerId || sent === undefined || this.pendingBoosts.has(key)) return;
    const requestId = this.requestId;
    this.pendingBoosts.add(key);
    this.failedBoosts.delete(key);
    this.api.toggleRaceBoost(raceId, runnerId, !sent).subscribe({
      next: state => {
        this.pendingBoosts.delete(key);
        if (this.requestId === requestId && this.user()?.runnerId === senderId) {
          const boostsReceived = state.participants.find(participant => participant.runnerId === runnerId)?.received ?? 0;
          const boostedByViewer = state.sentTo.includes(runnerId);
          this.results = this.results.map(result => result.raceId === raceId
            ? { ...result, boostsReceived, boostedByViewer }
            : result);
        }

        this.cdr.markForCheck();
      },
      error: () => {
        this.pendingBoosts.delete(key);
        if (this.requestId === requestId && this.user()?.runnerId === senderId) {
          this.failedBoosts.add(key);
        }

        this.cdr.markForCheck();
      },
    });
  }

  get bibNumber() {
    return this.results.find(entry => entry.result.bibNumber != null)?.result.bibNumber;
  }

  get seasonBoosts() {
    const receivedByRace = new Map<number, number>();
    for (const entry of this.results) {
      if (entry.boostsReceived != null) receivedByRace.set(entry.raceId, entry.boostsReceived);
    }

    return [...receivedByRace.values()].reduce((total, count) => total + count, 0);
  }

  get distanceKm() {
    return this.results
      .filter(entry => entry.result.status === 'FINISHED')
      .reduce((meters, entry) => meters + (entry.distanceM ?? 0), 0) / 1000;
  }

  open(runner: Runner, year?: number) {
    this.close();
    this.runner = runner;
    this.showVdot = false;
    this.showRankHistory = false;
    this.year = year;
    this.load();
  }

  close() {
    this.request?.unsubscribe();
    this.requestId++;
    this.runner = undefined;
    this.years = [];
    this.year = undefined;
    this.results = [];
    this.loading = false;
    this.error = '';
  }

  load() {
    if (!this.runner || !this.user()) return;
    const requestId = ++this.requestId;
    this.loading = true;
    this.error = '';
    this.failedBoosts.clear();
    this.results = [];
    this.request?.unsubscribe();
    this.request = forkJoin({
      runner: this.api.runner(this.runner.id),
      years: this.api.runnerSeasons(this.runner.id),
    }).pipe(
      switchMap(({ runner, years }) => {
        const year = years.find(year => year === this.year) ?? years[0];
        const results$ = year === undefined ? of<RunnerResult[]>([]) : this.api.runnerResults(runner.id, year);
        return results$.pipe(map(results => ({ runner, years, year, results })));
      }),
    ).subscribe({
      next: ({ runner, results, years, year }) => {
        if (requestId !== this.requestId) return;
        this.runner = runner;
        this.years = years;
        this.year = year;
        this.results = results;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        if (requestId !== this.requestId) return;
        this.loading = false;
        this.error = 'Impossible de charger les résultats de ce coureur.';
        if (error.status === 401) { this.close(); this.unauthorized(error); }
        this.cdr.markForCheck();
      },
    });
  }
}
