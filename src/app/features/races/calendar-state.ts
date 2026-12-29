import { ChangeDetectorRef, DestroyRef, inject } from '@angular/core';
import type { HttpErrorResponse } from '@angular/common/http';
import { catchError, of, Subscription, type Observable } from 'rxjs';
import { AcrhoApi, type Race, type RaceDetail, type RacePhoto, type RouteInfo } from '../../core/api/acrho-api.service';
import { formatPracticalValue, PRACTICAL_SECTION_LABELS } from './race-practical-info';

export class CalendarState {
  private readonly api = inject(AcrhoApi);
  private readonly cdr = inject(ChangeDetectorRef);
  private requests = new Subscription();
  private detailRequest?: Subscription;
  private filter: 'published' | 'planned' | 'cancelled' = 'published';

  loadedYear?: number;
  loading = false;
  races: Race[] = [];
  plannedRaces: Race[] = [];
  cancelledRaces: Race[] = [];
  nextUpcomingRaceRoutes: RouteInfo[] = [];
  publishedDistanceKm?: number;
  participantCount?: number;
  expandedRacePhoto?: Observable<RacePhoto | null>;
  expandedRaceId?: number;
  expandedRaceDetails?: RaceDetail;
  practicalInfoLoading = false;

  constructor(
    private readonly browser: boolean,
    private readonly fail: (error: HttpErrorResponse) => void,
  ) {
    inject(DestroyRef).onDestroy(() => this.invalidate());
  }

  invalidate() {
    this.requests.unsubscribe();
    this.collapse();
    this.loadedYear = undefined;
    this.loading = false;
  }

  load(year: number, defaultFilter: 'published' | 'planned' | 'cancelled' = 'published') {
    this.invalidate();
    this.requests = new Subscription();
    this.loadedYear = year;
    this.filter = defaultFilter;
    this.races = [];
    this.plannedRaces = [];
    this.cancelledRaces = [];
    this.nextUpcomingRaceRoutes = [];
    this.publishedDistanceKm = undefined;
    this.participantCount = undefined;
    this.loading = true;

    this.requests.add(this.api.races(year).subscribe({
      next: races => {
        const byDate = (a: Race, b: Race) => a.raceDate.localeCompare(b.raceDate);
        this.plannedRaces = races.filter(r => r.status?.toUpperCase() === 'PLANNED').sort(byDate);
        this.cancelledRaces = races.filter(r => r.status?.toUpperCase() === 'CANCELLED').sort(byDate);
        this.races = races.filter(race => race.status?.toUpperCase() === 'PUBLISHED')
          .sort((a, b) => b.raceDate.localeCompare(a.raceDate));
        if (this.races.every(race => race.totalDistanceM != null)) {
          this.publishedDistanceKm = this.races.reduce((sum, race) => sum + (race.totalDistanceM ?? 0), 0) / 1000;
        }
        if (this.browser) this.loadNextUpcomingRaceRoutes();
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: error => {
        this.loadedYear = undefined;
        this.loading = false;
        this.fail(error);
        this.cdr.markForCheck();
      },
    }));

    if (this.browser) this.requests.add(this.api.participantCount(year).pipe(catchError(() => of(undefined))).subscribe(count => {
      this.participantCount = count;
      this.cdr.markForCheck();
    }));
  }

  get nextUpcomingRace() {
    const now = new Date();
    const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
    return this.plannedRaces.find(race => race.raceDate >= localDate);
  }
  private loadNextUpcomingRaceRoutes() {
    const race = this.nextUpcomingRace;
    if (!race) return;
    this.requests.add(this.api.race(race.id).subscribe({
      next: detail => {
        if (this.nextUpcomingRace?.id !== race.id) return;
        this.nextUpcomingRaceRoutes = detail.routes;
        this.cdr.markForCheck();
      },
      error: () => { /* Keep the card usable if this optional detail is unavailable. */ }
    }));
  }
  get displayedRaces() {
    if (this.showPlannedRaces) return this.plannedRaces;
    return this.showCancelledRaces ? this.cancelledRaces : this.races;
  }
  get showPlannedRaces() { return this.filter === 'planned'; }
  get showCancelledRaces() { return this.filter === 'cancelled'; }

  private collapse() {
    this.detailRequest?.unsubscribe();
    this.expandedRaceId = undefined;
    this.expandedRaceDetails = undefined;
    this.expandedRacePhoto = undefined;
    this.practicalInfoLoading = false;
  }

  showPublishedRaces() {
    this.collapse();
    this.filter = 'published';
  }

  togglePlannedRaces() {
    this.collapse();
    this.filter = this.showPlannedRaces ? 'published' : 'planned';
  }

  toggleCancelledRaces() {
    this.collapse();
    this.filter = this.showCancelledRaces ? 'published' : 'cancelled';
  }

  showNextRaceDetails() {
    const race = this.nextUpcomingRace;
    if (!race) return;
    this.filter = 'planned';
    this.collapse();
    this.togglePlannedDetails(race);
  }

  togglePlannedDetails(race: Race) {
    const expanded = this.expandedRaceId === race.id;
    this.collapse();
    if (expanded) return;
    this.expandedRaceId = race.id;
    this.expandedRacePhoto = this.api.racePhoto(race.id).pipe(catchError(() => of(null)));
    this.expandedRaceDetails = undefined;
    this.practicalInfoLoading = true;
    this.detailRequest = this.api.race(race.id).subscribe({
      next: (detail) => {
        if (this.expandedRaceId !== race.id) return;
        this.expandedRaceDetails = detail;
        this.practicalInfoLoading = false;
        this.cdr.markForCheck();
      },
      error: (e) => {
        if (this.expandedRaceId !== race.id) return;
        this.practicalInfoLoading = false;
        this.fail(e);
        this.cdr.markForCheck();
      }
    });
  }
  practicalSections(detail: RaceDetail) {
    const labels: Record<string, string> = {
      ...PRACTICAL_SECTION_LABELS, calendarNotes: 'Informations complémentaires'
    };
    return Object.entries(detail.practicalInfo?.details ?? {}).filter(([key]) => key !== 'route').map(([key, value]) => ({
      key, label: labels[key] ?? key, value: formatPracticalValue(value)
    })).filter(section => section.value.length > 0);
  }
  get practicalRoute() {
    const route = this.expandedRaceDetails?.practicalInfo?.details?.['route'];
    return route && typeof route === 'object' ? route as Record<string, unknown> : undefined;
  }
  get practicalRouteDescription() { return formatPracticalValue(this.practicalRoute?.['description']); }
}
