import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID } from '@angular/core';
import { parsePath, PUBLIC_PATH, resultPath } from './public-path';
import { SiteInfo } from './shared/site-info';
import { PlannedRaceDetails } from './features/races/planned-race-details';
import { formatPracticalValue, PRACTICAL_SECTION_LABELS } from './features/races/race-practical-info';
import { CalendarActions } from './shared/calendar-actions';
import { Administration } from './features/admin/administration';
import { Paginator } from './shared/paginator';
import { RacePhotoCredit } from './features/races/race-photo-credit';
import { RunnerSeason } from './features/runners/runner-season';
import { RunnerSearch } from './features/runners/runner-search';
import { ResultFilters } from './features/results/result-filters';
import { RaceBoosts } from './features/races/race-boosts';
import { AccountSettings } from './features/account/account-settings';
import { Regulation } from './features/about/regulation';
import { Photos } from './features/photos/photos';
import { Sponsors } from './features/about/sponsors';
import { ProjectCredits } from './features/about/project-credits';
import { SeasonStats } from './features/stats/season-stats';
import { RaceTips } from './features/races/race-tips';
import { RaceRegistration } from './features/races/race-registration';
import { RaceWeather } from './features/races/race-weather';
import { LanguageService } from './core/i18n/language.service';
import { RunnerRankHistory } from './features/runners/runner-rank-history';
import { RunnerResultDetails } from './features/runners/runner-result-details';
import { RunnerStandingCard } from './features/runners/runner-standing-card';
import { RankedRunnerAvatar } from './features/standings/ranked-runner-avatar';
import { RunnerVdotChart } from './features/runners/runner-vdot-chart';
import { RunnerAchievements } from './features/runners/runner-achievements';
import { Standings } from './features/standings/standings';
import { TranslatePipe } from './core/i18n/translate.pipe';
import { ClubNamePipe } from './shared/club-name.pipe';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule, DOCUMENT, ViewportScroller } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, exhaustMap, filter, forkJoin, from, merge, of, switchMap, take, timer, timeout } from 'rxjs';
import { SwUpdate } from '@angular/service-worker';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AcrhoApi, Category, Me, Page, Race, RaceDetail, RacePhoto, Result, RouteInfo, Runner, RunnerResult, RunnerSearchMode, Season } from './core/api/acrho-api.service';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import type { PageEvent } from '@angular/material/paginator';

@Component({
  selector: 'app-root', standalone: true,
  imports: [PlannedRaceDetails, Administration, Paginator, RacePhotoCredit, RunnerSeason, RunnerSearch, ResultFilters, RaceBoosts, AccountSettings, Regulation, Photos, Sponsors, ProjectCredits, SeasonStats, CalendarActions, RaceTips, RaceRegistration, RaceWeather, RankedRunnerAvatar, RunnerStandingCard, RunnerRankHistory, RunnerResultDetails, RunnerVdotChart, RunnerAchievements, Standings, TranslatePipe, ClubNamePipe, CommonModule, SiteInfo, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './app.html', styleUrl: './app.scss'
})
export class App implements OnInit {
  readonly i18n = inject(LanguageService);
  private readonly api = inject(AcrhoApi);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly viewport = inject(ViewportScroller);
  apiOnline = false;
  readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly resultPath = resultPath;
  private readonly route = parsePath(inject(PUBLIC_PATH));
  private readonly healthCheck = this.browser && timer(0, 30000).pipe(
    switchMap(() => this.api.health().pipe(timeout(10000), catchError(() => of(null)))),
    takeUntilDestroyed(),
  ).subscribe(health => {
    this.apiOnline = health?.status === 'UP';
    this.cdr.markForCheck();
  });
  me?: Me; authChecked = false; avatarFailed = false;
  seasons: Season[] = []; selectedYear = new Date().getFullYear(); races: Race[] = []; seasonRaces: Race[] = [];
  showPlannedRaces = false; showCancelledRaces = false;
  nextUpcomingRaceRoutes: RouteInfo[] = [];
  selectedRace?: RaceDetail; categories: Category[] = []; results: Result[] = []; runners: Runner[] = [];
  racePhoto?: Observable<RacePhoto | null>;
  racePhotoFailed = false;
  mobilePhotoFailed = false;

  photoError(image: HTMLImageElement, photo: RacePhoto) {
    if (!this.mobilePhotoFailed && photo.mobileUrl && image.currentSrc === photo.mobileUrl) {
      this.mobilePhotoFailed = true;
    } else {
      this.racePhotoFailed = true;
    }
  }
  expandedRacePhoto?: Observable<RacePhoto | null>;
  expandedRaceId?: number; expandedRaceDetails?: RaceDetail; practicalInfoLoading = false;
  mobileMenuOpen = false;
  activeView: 'calendar' | 'runners' | 'regulation' | 'settings' | 'favorites' | 'standings' | 'sponsors' | 'photos' | 'tips' | 'registration' | 'credits' | 'stats' | 'administration' = 'calendar'; loading = false; error = '';
  confirmAccountDeletion = false;
  deletingAccount = false;
  accountError = '';
  favorites: Runner[] = [];
  favoriteSuggestions?: Page<Runner>;
  private favoriteSuggestionsRequestId = 0;
  favoriteSuggestionsError = false;
  favoritesLoading = false;
  favoritesError = '';
  savingFavorites = new Set<number>();
  private favoritesRequestId = 0;
  readonly bannerColors = [
    { value: 'blue', label: 'Bleu', color: '#164e82' },
    { value: 'teal', label: 'Turquoise', color: '#115e59' },
    { value: 'green', label: 'Vert', color: '#166534' },
    { value: 'purple', label: 'Violet', color: '#6b21a8' },
    { value: 'rose', label: 'Rose', color: '#9d174d' },
    { value: 'slate', label: 'Ardoise', color: '#334155' },
    { value: 'black', label: 'Noir', color: '#111111' },
    { value: 'yellow', label: 'Jaune', color: '#facc15' },
    { value: 'orange', label: 'Orange', color: '#fb923c' },
    { value: 'sky', label: 'Bleu ciel', color: '#7dd3fc' },
    { value: 'gold', label: 'Or', color: '#d4a72c' },
    { value: 'red', label: 'Rouge', color: '#991b1b' },
    { value: 'silver', label: 'Argent', color: '#cbd5e1' },
    { value: 'bronze', label: 'Bronze', color: '#794625' },
  ];
  bannerSaving = false;
  bannerError = '';
  pictureVisibilitySaving = false;
  pictureVisibilityError = '';
  failedRunnerPictures = new Set<string>();
  linkedRunner?: Runner;
  openingLinkedRunner = false;
  suggestedRunners: Runner[] = [];
  accountRunnerQuery = '';
  runnerLinkLoading = false;
  runnerLinkSaving = false;
  runnerLinkError = '';
  runnerLinkMessage = '';
  private runnerLinkRequestId = 0;
  regulationMarkdown = ''; regulationLoading = false; regulationError = '';
  selectedRunner?: Runner;
  runnerYear?: number;
  showRunnerVdot = false;
  showRunnerRankHistory = false;

  get runnerSeason() {
    return this.seasons.find(season => season.year === this.runnerYear);
  }

  get runnerVdotSeasonId(): number | undefined {
    return this.runnerSeason?.id;
  }

  runnerSeasons: number[] = [];
  runnerResults: RunnerResult[] = [];
  readonly pendingRunnerBoosts = new Set<string>();
  readonly failedRunnerBoosts = new Set<string>();
  runnerDetailLoading = false;
  runnerDetailError = '';
  private runnerDetailRequestId = 0;
  runnerSearchMode: RunnerSearchMode = 'name';
  runnerQuery = ''; resultQuery = ''; category = ''; gender = ''; showResultFilters = false;
  resultTotal = 0; resultPage = 0; resultSize = 20; selectedRouteId?: number; runnerTotal = 0; runnerPage = 0;
  private runnerSearchTimer?: ReturnType<typeof setTimeout>;
  private runnerRequestId = 0;
  private seasonRequestId = 0;
  private calendarYear?: number;
  publishedDistanceKm?: number;
  participantCount?: number;
  distanceLoading = false;
  constructor() {
    const updates = inject(SwUpdate, { optional: true });
    if (!updates?.isEnabled) {
      return;
    }

    const document = inject(DOCUMENT);
    const versionReady = updates.versionUpdates.pipe(filter(event => event.type === 'VERSION_READY'));
    const updateFound = timer(60_000, 300_000).pipe(
      exhaustMap(() => from(updates.checkForUpdate()).pipe(catchError(() => of(false)))),
      filter(Boolean),
    );

    merge(versionReady, updateFound).pipe(
      take(1),
      takeUntilDestroyed(),
    ).subscribe(() => document.location.reload());
  }

  ngOnInit() {
    if (this.route) {
      this.selectedYear = this.route.year;
      if (this.route.view === 'classements') this.activeView = 'standings';
    }
    const course = this.route?.raceId ?? (this.browser ? new URLSearchParams(location.search).get('course') : null);
    const raceId = Number(course);
    if (this.browser) this.loadMe();
    this.api.seasons().subscribe({
      next: (xs) => {
        this.seasons = xs;
        if (xs.length && !xs.some((s) => s.year === this.selectedYear)) this.selectedYear = xs[0].year;
        if (Number.isSafeInteger(raceId) && raceId > 0) this.openRaceById(raceId);
        else if (this.activeView === 'calendar') this.loadRaces();
        this.cdr.markForCheck();
      },
      error: (e) => this.fail(e),
    });
    this.api.categories().subscribe({ next: xs => { this.categories = xs; this.cdr.markForCheck(); }, error: () => {} });
  }
  closeMobileMenu(): void {
    this.mobileMenuOpen = false;
  }

  get seasonClosed() {
    return this.seasons.find(s => s.year === this.selectedYear)?.status === 'CLOSED';
  }

  onSeasonChanged(report: Pick<Season, 'year' | 'status'>) {
    this.seasons = this.seasons.map(s => s.year === report.year ? { ...s, status: report.status } : s);
    this.invalidateCalendar(report.year);
  }

  invalidateCalendar(year: number) {
    if (year !== this.selectedYear) return;
    this.calendarYear = undefined;
    this.seasonRequestId++;
    if (this.activeView === 'calendar' && !this.selectedRace) this.loadRaces();
  }

  loadRaces() {
    const year = this.selectedYear;
    this.calendarYear = year;
    const requestId = ++this.seasonRequestId;
    this.showPlannedRaces = false;
    this.showCancelledRaces = false;
    this.expandedRaceId = undefined;
    this.expandedRaceDetails = undefined;
    this.nextUpcomingRaceRoutes = [];
    this.publishedDistanceKm = undefined;
    this.participantCount = undefined;
    this.distanceLoading = true;
    this.loading = true;
    this.error = '';
    this.selectedRace = undefined;

    this.api.races(year).subscribe({
      next: races => {
        if (requestId !== this.seasonRequestId) return;
        this.seasonRaces = races;
        this.races = races.filter(race => race.status?.toUpperCase() === 'PUBLISHED')
          .sort((a, b) => b.raceDate.localeCompare(a.raceDate));
        if (this.races.every(race => race.totalDistanceM != null)) {
          this.publishedDistanceKm = this.races.reduce((sum, race) => sum + (race.totalDistanceM ?? 0), 0) / 1000;
        }
        this.distanceLoading = false;
        if (this.browser) this.loadNextUpcomingRaceRoutes();
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: error => {
        if (requestId !== this.seasonRequestId) return;
        this.calendarYear = undefined;
        this.distanceLoading = false;
        this.loading = false;
        this.fail(error);
        this.cdr.markForCheck();
      },
    });

    if (this.browser) this.api.participantCount(year).pipe(catchError(() => of(undefined))).subscribe(count => {
      if (requestId !== this.seasonRequestId) return;
      this.participantCount = count;
      this.cdr.markForCheck();
    });
  }
  openRace(r: Race) { this.openRaceById(r.id); }

  private openRaceById(id: number) {
    this.loading = true;
    this.error = '';
    this.api.race(id).subscribe({
      next: (x) => {
        this.selectedRace = x;
        this.viewport.scrollToPosition([0, 0]);
        this.racePhotoFailed = this.mobilePhotoFailed = false;
        this.racePhoto = x.photo ? of(x.photo) : this.browser
          ? this.api.racePhoto(x.id).pipe(catchError(() => of(null)))
          : undefined;
        this.loading = false;
        this.results = [];
        this.resultPage = 0;
        this.selectedRouteId = undefined;
        if (x.routes?.length) this.loadResults(x.routes[0].id);
        this.cdr.markForCheck();
      },
      error: (e) => {
        this.loading = false;
        this.fail(e);
        this.cdr.markForCheck();
      },
    });
  }
  loadResults(routeId: number, page = 0) {
    this.selectedRouteId = routeId;
    this.loading = true;
    this.api.results(routeId, page, this.resultSize, this.resultQuery, this.category, this.gender).subscribe({
      next: (x) => {
        this.results = x.content;
        this.resultTotal = x.total;
        this.resultPage = x.page;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (e) => {
        this.loading = false;
        this.results = [];
        this.resultTotal = 0;
        if (e.status === 404) this.error = 'Les résultats ne sont pas publiés pour cette course.';
        else this.fail(e);
        this.cdr.markForCheck();
      },
    });
  }
  setRunnerSearchMode(mode: RunnerSearchMode) {
    if (this.runnerSearchMode === mode) return;
    this.runnerSearchMode = mode;
    this.runnerQuery = '';
    this.runnerPage = 0;
    this.error = '';
    this.onRunnerQueryChange();
  }

  onRunnerQueryChange() {
    if (this.runnerSearchTimer) clearTimeout(this.runnerSearchTimer);
    const query = this.runnerQuery.trim();
    if (!this.isRunnerQueryValid(query)) {
      this.runnerRequestId++;
      this.runners = [];
      this.runnerTotal = 0;
      this.loading = false;
      this.cdr.markForCheck();
      return;
    }
    if (!this.me) return;
    this.runnerSearchTimer = setTimeout(() => this.findRunners(), 300);
  }
  findRunners(page = 0) {
    if (this.runnerSearchTimer) clearTimeout(this.runnerSearchTimer);
    if (!this.me) return;
    const q = this.runnerQuery.trim();
    if (!this.isRunnerQueryValid(q)) {
      this.runners = [];
      this.runnerTotal = 0;
      return;
    }
    this.showDynamicView('runners');
    this.loading = true;
    const requestId = ++this.runnerRequestId;
    this.api.runners(q, page, 20, this.runnerSearchMode).subscribe({
      next: (x) => {
        if (requestId !== this.runnerRequestId) return;
        this.runners = x.content;
        this.runnerTotal = x.total;
        this.runnerPage = x.page;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (e) => {
        if (requestId !== this.runnerRequestId) return;
        this.loading = false;
        this.fail(e);
        this.cdr.markForCheck();
      },
    });
  }
  private isRunnerQueryValid(query: string): boolean {
    return this.runnerSearchMode === 'bib'
      ? /^\d+$/.test(query) && Number(query) > 0 && Number(query) <= 2_147_483_647
      : query.length >= 2;
  }
  get firstRace() { return this.races[0]; }
  displayTime(time?: string | null): string {
    if (!time) return '—';
    return time.replace(/^00:(?=\d{2}:\d{2})/, '').replace(/^0([1-9]):(?=\d{2}:\d{2})/, '$1:').replace(/[.,]0+$/, '');
  }
  pacePerKm(result: Result, distanceM = this.selectedRace?.routes.find(route => route.id === this.selectedRouteId)?.distanceM): string | null {
    if (!result.timeMs || result.timeMs <= 0 || !distanceM || distanceM <= 0) return null;
    const paceSeconds = Math.round(result.timeMs / distanceM);
    const minutes = Math.floor(paceSeconds / 60);
    const seconds = String(paceSeconds % 60).padStart(2, '0');
    return `${minutes}:${seconds} /km`;
  }
  get upcomingCount() { return this.seasonRaces.filter(r => r.status?.toUpperCase() === 'PLANNED').length; }
  get cancelledRaces() { return this.seasonRaces.filter(r => r.status?.toUpperCase() === 'CANCELLED').sort((a,b) => a.raceDate.localeCompare(b.raceDate)); }
  get plannedRaces() { return this.seasonRaces.filter(r => r.status?.toUpperCase() === 'PLANNED').sort((a,b) => a.raceDate.localeCompare(b.raceDate)); }
  get nextUpcomingRace() {
    const now = new Date();
    const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
    return this.plannedRaces.find(race => race.raceDate >= localDate);
  }
  private loadNextUpcomingRaceRoutes() {
    const race = this.nextUpcomingRace;
    if (!race) return;
    this.api.race(race.id).subscribe({
      next: detail => {
        if (this.nextUpcomingRace?.id !== race.id) return;
        this.nextUpcomingRaceRoutes = detail.routes;
        this.cdr.markForCheck();
      },
      error: () => { /* Keep the card usable if this optional detail is unavailable. */ }
    });
  }
  get displayedRaces() {
    if (this.showPlannedRaces) return this.plannedRaces;
    return this.showCancelledRaces ? this.cancelledRaces : this.races;
  }
  showPublishedRaces() { this.showPlannedRaces = false; this.showCancelledRaces = false; this.expandedRaceId = undefined; this.expandedRaceDetails = undefined; this.practicalInfoLoading = false; }
  togglePlannedRaces() { const show = !this.showPlannedRaces; this.showPlannedRaces = show; this.showCancelledRaces = false; this.expandedRaceId = undefined; this.expandedRaceDetails = undefined; }
  toggleCancelledRaces() { const show = !this.showCancelledRaces; this.showCancelledRaces = show; this.showPlannedRaces = false; this.expandedRaceId = undefined; this.expandedRaceDetails = undefined; }
  showNextRaceDetails() {
    const race = this.nextUpcomingRace;
    if (!race) return;
    this.showPlannedRaces = true;
    this.showCancelledRaces = false;
    this.expandedRaceId = undefined;
    this.expandedRaceDetails = undefined;
    this.togglePlannedDetails(race);
  }
  togglePlannedDetails(race: Race) {
    if (this.expandedRaceId === race.id) {
      this.expandedRaceId = undefined;
      this.expandedRaceDetails = undefined;
      this.practicalInfoLoading = false;
      return;
    }
    this.expandedRaceId = race.id;
    this.expandedRacePhoto = this.api.racePhoto(race.id).pipe(catchError(() => of(null)));
    this.expandedRaceDetails = undefined;
    this.practicalInfoLoading = true;
    this.api.race(race.id).subscribe({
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
  applyResultFilters() {
    if (!this.selectedRouteId) return;
    this.resultPage = 0;
    this.loadResults(this.selectedRouteId, 0);
  }
  clearResultFilters() { this.resultQuery = ''; this.category = ''; this.gender = ''; if (this.selectedRouteId) { this.resultPage = 0; this.loadResults(this.selectedRouteId, 0); } }
  onResultsPage(e: PageEvent) { this.resultSize = e.pageSize; if (this.selectedRouteId) this.loadResults(this.selectedRouteId, e.pageIndex); }
  onRunnerPage(e: PageEvent) { this.findRunners(e.pageIndex); }
  showPhotos() {
    this.closeRunner();
    this.selectedRace = undefined;
    this.showDynamicView('photos');
  }

  showAdministration() {
    if (this.me?.role !== 'ADMIN') return;
    this.selectedRace = undefined;
    this.error = '';
    this.showDynamicView('administration');
  }

  private showDynamicView(view: Exclude<App['activeView'], 'calendar' | 'standings'>) {
    this.activeView = view;
    if (this.browser) history.replaceState(history.state, '', '/');
  }

  showStats() {
    this.closeRunner();
    this.selectedRace = undefined;
    this.showDynamicView('stats');
  }

  showCredits() {
    this.closeRunner();
    this.selectedRace = undefined;
    this.showDynamicView('credits');
  }

  showSponsors() {
    this.closeRunner();
    this.selectedRace = undefined;
    this.showDynamicView('sponsors');
  }

  showStandings() {
    this.closeRunner();
    this.selectedRace = undefined;
    this.activeView = 'standings';
  }
  showRunners() { this.closeRunner(); this.showDynamicView('runners'); this.selectedRace = undefined; this.error = ''; }
  categoryLabel(code?: string | null): string {
    if (!code) return '—';
    return this.i18n.t(this.categories.find(category => category.code === code)?.label ?? code);
  }
  changeBanner(color: string) {
    const runnerId = this.linkedRunner?.id;
    if (runnerId == null || this.me?.runnerId !== runnerId || this.bannerSaving || this.runnerLinkSaving || this.deletingAccount) return;
    const userId = this.me.id;
    this.bannerSaving = true;
    this.bannerError = '';
    this.api.changeBanner(color).subscribe({
      next: () => {
        this.bannerSaving = false;
        if (this.me?.id !== userId) return;
        if (this.linkedRunner?.id === runnerId) this.linkedRunner = { ...this.linkedRunner, bannerColor: color };
        if (this.selectedRunner?.id === runnerId) this.selectedRunner = { ...this.selectedRunner, bannerColor: color };
        this.runners = this.runners.map(runner => runner.id === runnerId ? { ...runner, bannerColor: color } : runner);
        this.favorites = this.favorites.map(runner => runner.id === runnerId ? { ...runner, bannerColor: color } : runner);
        this.cdr.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        this.bannerSaving = false;
        if (this.me?.id !== userId) return;
        this.bannerError = 'Impossible de changer la couleur de la bannière.';
        if (error.status === 401) this.fail(error);
        this.cdr.markForCheck();
      },
    });
  }
  changePictureVisibility(visible: boolean) {
    if (!this.me || this.pictureVisibilitySaving || this.runnerLinkSaving || this.deletingAccount) return;
    const userId = this.me.id;
    this.pictureVisibilitySaving = true;
    this.pictureVisibilityError = '';
    this.api.changePictureVisibility(visible).subscribe({
      next: () => {
        this.pictureVisibilitySaving = false;
        if (this.me?.id !== userId) return;
        this.me = { ...this.me, showPicture: visible };
        // Keep the pages already loaded in step with the choice (the next load will confirm it).
        const runnerId = this.me.runnerId;
        const pictureUrl = visible ? this.me.pictureUrl ?? null : null;
        if (runnerId != null) {
          if (this.linkedRunner?.id === runnerId) this.linkedRunner = { ...this.linkedRunner, pictureUrl };
          if (this.selectedRunner?.id === runnerId) this.selectedRunner = { ...this.selectedRunner, pictureUrl };
          this.runners = this.runners.map(runner => runner.id === runnerId ? { ...runner, pictureUrl } : runner);
          this.favorites = this.favorites.map(runner => runner.id === runnerId ? { ...runner, pictureUrl } : runner);
        }
        this.cdr.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        this.pictureVisibilitySaving = false;
        if (this.me?.id !== userId) return;
        this.pictureVisibilityError = 'Impossible de modifier l’affichage de la photo. Réessaie dans un instant.';
        if (error.status === 401) this.fail(error);
        this.cdr.markForCheck();
      },
    });
  }
  toggleRunnerBoost(entry: RunnerResult, runnerId: number) {
    const senderId = this.me?.runnerId;
    const raceId = entry.raceId;
    const key = runnerId + ':' + raceId;
    const sent = entry.boostedByViewer;
    if (senderId == null || senderId === runnerId || sent === undefined || this.pendingRunnerBoosts.has(key)) return;
    const requestId = this.runnerDetailRequestId;
    this.pendingRunnerBoosts.add(key);
    this.failedRunnerBoosts.delete(key);
    this.api.toggleRaceBoost(raceId, runnerId, !sent).subscribe({
      next: state => {
        this.pendingRunnerBoosts.delete(key);
        if (this.runnerDetailRequestId === requestId && this.me?.runnerId === senderId) {
          const boostsReceived = state.participants.find(participant => participant.runnerId === runnerId)?.received ?? 0;
          const boostedByViewer = state.sentTo.includes(runnerId);
          this.runnerResults = this.runnerResults.map(result => result.raceId === raceId
            ? { ...result, boostsReceived, boostedByViewer }
            : result);
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.pendingRunnerBoosts.delete(key);
        if (this.runnerDetailRequestId === requestId && this.me?.runnerId === senderId) {
          this.failedRunnerBoosts.add(key);
        }
        this.cdr.markForCheck();
      },
    });
  }
  get runnerBibNumber() {
    return this.runnerResults.find(entry => entry.result.bibNumber != null)?.result.bibNumber;
  }
  get runnerSeasonBoosts() {
    const receivedByRace = new Map<number, number>();
    for (const entry of this.runnerResults) {
      if (entry.boostsReceived != null) receivedByRace.set(entry.raceId, entry.boostsReceived);
    }
    return [...receivedByRace.values()].reduce((total, count) => total + count, 0);
  }
  get runnerDistanceKm() {
    return this.runnerResults
      .filter(entry => entry.result.status === 'FINISHED')
      .reduce((meters, entry) => meters + (entry.distanceM ?? 0), 0) / 1000;
  }
  openRunnerFromResult(result: Result) {
    const year = this.seasons.find(season => season.id === this.selectedRace?.seasonId)?.year ?? this.selectedYear;
    this.openRunner(result.runner, year);
  }
  openRunner(runner: Runner, year?: number) {
    this.showDynamicView('runners');
    this.selectedRace = undefined;
    this.error = '';
    this.selectedRunner = runner;
    this.showRunnerVdot = false;
    this.showRunnerRankHistory = false;
    this.bannerError = '';
    this.runnerYear = year;
    this.runnerSeasons = [];
    this.loadRunnerResults();
  }
  closeRunner() {
    this.runnerDetailRequestId++;
    this.selectedRunner = undefined;
    this.runnerSeasons = [];
    this.runnerYear = undefined;
    this.runnerResults = [];
    this.runnerDetailLoading = false;
    this.runnerDetailError = '';
  }
  loadRunnerResults() {
    if (!this.selectedRunner || !this.me) return;
    const requestId = ++this.runnerDetailRequestId;
    this.runnerDetailLoading = true;
    this.runnerDetailError = '';
    this.failedRunnerBoosts.clear();
    this.runnerResults = [];
    forkJoin({
      runner: this.api.runner(this.selectedRunner.id),
      years: this.api.runnerSeasons(this.selectedRunner.id),
    }).pipe(
      switchMap(({ runner, years }) => {
        const year = years.find(year => year === this.runnerYear) ?? years[0];
        return forkJoin({
          runner: of(runner), years: of(years), year: of(year),
          results: year === undefined ? of([] as RunnerResult[]) : this.api.runnerResults(runner.id, year),
        });
      }),
    ).subscribe({
      next: ({ runner, results, years, year }) => {
        if (requestId !== this.runnerDetailRequestId) return;
        this.selectedRunner = runner;
        this.runnerSeasons = years;
        this.runnerYear = year;
        this.runnerResults = results;
        this.runnerDetailLoading = false;
        this.cdr.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        if (requestId !== this.runnerDetailRequestId) return;
        this.runnerDetailLoading = false;
        this.runnerDetailError = 'Impossible de charger les résultats de ce coureur.';
        if (error.status === 401) { this.closeRunner(); this.fail(error); }
        this.cdr.markForCheck();
      },
    });
  }
  changeYear(value: string) {
    this.selectedYear = Number(value);
    history.replaceState(null, '', '/calendrier/' + this.selectedYear);
    this.loadRaces();
  }
  async changeLanguage(language: string) {
    if (!await this.i18n.setLanguage(language)) return;
    this.regulationMarkdown = '';
    this.regulationError = '';
    this.regulationLoading = false;
    if (this.activeView === 'regulation') this.showRegulation();
  }
  showRegistration() {
    this.closeRunner();
    this.selectedRace = undefined;
    this.showDynamicView('registration');
  }

  showTips() {
    this.closeRunner();
    this.selectedRace = undefined;
    this.showDynamicView('tips');
  }

  showRegulation() {
    this.showDynamicView('regulation');
    this.selectedRace = undefined;
    this.error = '';
    if (this.regulationMarkdown || this.regulationLoading) return;
    this.regulationLoading = true;
    this.regulationError = '';
    const language = this.i18n.language();
    this.api.regulation(this.i18n.locale()).subscribe({
      next: (markdown) => {
        if (this.i18n.language() !== language) return;
        this.regulationMarkdown = markdown;
        this.regulationLoading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        if (this.i18n.language() !== language) return;
        this.regulationError = 'Impossible de charger le règlement.';
        this.regulationLoading = false;
        this.cdr.markForCheck();
      }
    });
  }
  backToCalendar() {
    if (this.browser) history.replaceState(null, '', '/calendrier/' + this.selectedYear);
    this.activeView = 'calendar';
    this.selectedRace = undefined;
    this.error = '';
    if (this.calendarYear !== this.selectedYear) this.loadRaces();
  }
  private loadMe() {
    this.api.me().subscribe({
      next: me => {
        this.me = me;
        this.authChecked = true;
        if (me.runnerId == null) this.showSettings();
        this.loadFavorites();
        this.cdr.markForCheck();
      },
      error: () => { this.me = undefined; this.favorites = []; this.favoritesRequestId++; this.authChecked = true; this.cdr.markForCheck(); }
    });
  }
  showFavorites() {
    this.closeRunner();
    this.selectedRace = undefined;
    this.showDynamicView('favorites');
    this.error = '';
    if (this.me) this.loadFavorites();
  }
  isFavorite(id: number) { return this.favorites.some(runner => runner.id === id); }
  loadFavorites() {
    if (!this.me) return;
    const userId = this.me.id;
    const requestId = ++this.favoritesRequestId;
    this.favoritesLoading = true;
    this.favoritesError = '';
    if (this.activeView === 'favorites') {
      this.favoriteSuggestions = undefined;
      this.loadFavoriteSuggestions(0);
    }
    this.api.favorites().subscribe({
      next: runners => {
        if (this.me?.id !== userId || requestId !== this.favoritesRequestId) return;
        this.favorites = runners;
        this.favoritesLoading = false;
        this.cdr.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        if (this.me?.id !== userId || requestId !== this.favoritesRequestId) return;
        this.favoritesLoading = false;
        this.favoritesError = 'Impossible de charger les favoris.';
        if (error.status === 401) this.fail(error);
        this.cdr.markForCheck();
      },
    });
  }
  loadFavoriteSuggestions(page: number) {
    const userId = this.me?.id;
    const runnerId = this.me?.runnerId;
    const requestId = ++this.favoriteSuggestionsRequestId;
    this.favoriteSuggestionsError = false;
    if (!runnerId) return;

    const isCurrent = () => this.me?.id === userId && this.me?.runnerId === runnerId
      && requestId === this.favoriteSuggestionsRequestId;
    this.api.favoriteSuggestions(page).subscribe({
      next: suggestions => {
        if (!isCurrent()) return;
        const lastPage = Math.max(0, Math.ceil(suggestions.total / suggestions.size) - 1);
        if (suggestions.page > lastPage) {
          this.loadFavoriteSuggestions(lastPage);
          return;
        }
        this.favoriteSuggestions = suggestions;
        this.cdr.markForCheck();
      },
      error: () => {
        if (!isCurrent()) return;
        this.favoriteSuggestionsError = true;
        this.cdr.markForCheck();
      },
    });
  }
  toggleFavorite(runner: Runner) {
    if (!this.me || this.savingFavorites.has(runner.id) || this.favoritesLoading || this.favoritesError) return;
    const userId = this.me.id;
    const remove = this.isFavorite(runner.id);
    this.savingFavorites.add(runner.id);
    this.favoritesError = '';
    const request = remove ? this.api.removeFavorite(runner.id) : this.api.addFavorite(runner.id);
    request.subscribe({
      next: () => {
        this.savingFavorites.delete(runner.id);
        if (this.me?.id !== userId) return;
        this.favoritesRequestId++;
        this.favoritesLoading = false;
        this.favorites = this.favorites.filter(favorite => favorite.id !== runner.id);
        if (!remove) this.favorites.push(runner);
        this.favorites.sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName));
        if (this.activeView === 'favorites') this.loadFavoriteSuggestions(this.favoriteSuggestions?.page ?? 0);
        this.cdr.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        this.savingFavorites.delete(runner.id);
        if (this.me?.id !== userId) return;
        this.favoritesError = 'Impossible de modifier les favoris.';
        if (error.status === 401) this.fail(error);
        this.cdr.markForCheck();
      },
    });
  }
  openLinkedRunner() {
    if (!this.me || this.openingLinkedRunner) return;
    if (!this.me.runnerId) { this.showSettings(); return; }
    const userId = this.me.id;
    const runnerId = this.me.runnerId;
    this.openingLinkedRunner = true;
    this.api.runner(runnerId).subscribe({
      next: runner => {
        this.openingLinkedRunner = false;
        if (this.me?.id === userId && this.me.runnerId === runnerId) this.openRunner(runner);
        this.cdr.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        this.openingLinkedRunner = false;
        if (this.me?.id !== userId || this.me.runnerId !== runnerId) return;
        if (error.status === 401) this.fail(error);
        else { this.showSettings(); this.runnerLinkError = 'Impossible d’ouvrir la fiche du coureur lié.'; }
        this.cdr.markForCheck();
      },
    });
  }
  showSettings() {
    this.closeRunner();
    this.selectedRace = undefined;
    this.showDynamicView('settings');
    this.accountRunnerQuery = '';
    this.bannerError = '';
    this.runnerLinkMessage = '';
    this.loadAccountRunners();
    this.confirmAccountDeletion = false;
    this.accountError = '';
    this.error = '';
  }
  private findAccountCandidates(query: string) {
    if (query.length < 2) return this.api.runnerSuggestions();
    return this.api.runners(query, 0, 5).pipe(switchMap(page => of(page.content)));
  }
  loadAccountRunners() {
    if (!this.me) return;
    const userId = this.me.id;
    const requestId = ++this.runnerLinkRequestId;
    this.runnerLinkLoading = true;
    this.runnerLinkError = '';
    this.suggestedRunners = [];
    this.linkedRunner = undefined;
    const query = this.accountRunnerQuery.trim();
    const candidates = this.me.runnerId ? of([]) : this.findAccountCandidates(query);
    forkJoin({
      candidates,
      linked: this.me.runnerId ? this.api.runner(this.me.runnerId).pipe(catchError(() => of(null))) : of(null),
    }).subscribe({
      next: ({ candidates, linked }) => {
        if (this.me?.id !== userId || requestId !== this.runnerLinkRequestId) return;
        this.suggestedRunners = candidates;
        this.linkedRunner = linked ?? undefined;
        this.runnerLinkLoading = false;
        this.cdr.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        if (this.me?.id !== userId || requestId !== this.runnerLinkRequestId) return;
        this.runnerLinkLoading = false;
        this.runnerLinkError = 'Impossible de charger les coureurs.';
        if (error.status === 401) this.fail(error);
        this.cdr.markForCheck();
      },
    });
  }
  saveRunnerLink(runner?: Runner) {
    if (!this.me || this.runnerLinkSaving || this.deletingAccount) return;
    const userId = this.me.id;
    this.runnerLinkSaving = true;
    this.runnerLinkError = '';
    this.runnerLinkMessage = '';
    const request = runner ? this.api.linkRunner(runner.id) : this.api.unlinkRunner();
    request.subscribe({
      next: () => {
        this.runnerLinkSaving = false;
        if (this.me?.id !== userId) return;
        this.runnerLinkRequestId++;
        this.runnerLinkLoading = false;
        this.me = { ...this.me, runnerId: runner?.id ?? null };
        this.linkedRunner = runner;
        this.runnerLinkMessage = runner ? 'Ton compte est lié à ce coureur.' : 'La liaison a été retirée.';
        if (!runner) {
          this.accountRunnerQuery = '';
          this.loadAccountRunners();
        }
        this.cdr.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        this.runnerLinkSaving = false;
        if (this.me?.id !== userId) return;
        this.runnerLinkError = error.status === 409 ? 'Ce coureur est déjà lié à un autre compte Google.' : 'Impossible de modifier la liaison. Réessaie dans un instant.';
        if (error.status === 401) this.fail(error);
        this.cdr.markForCheck();
      },
    });
  }
  deleteAccount() {
    if (!this.me || !this.confirmAccountDeletion || this.deletingAccount || this.runnerLinkSaving) return;
    this.deletingAccount = true;
    this.accountError = '';
    this.api.deleteAccount().subscribe({
      next: () => {
        this.deletingAccount = false;
        this.confirmAccountDeletion = false;
        this.closeRunner();
        this.me = undefined; this.favorites = []; this.favoritesRequestId++;
        this.runners = [];
        this.runnerTotal = 0;
        this.runnerQuery = '';
        this.backToCalendar();
        this.cdr.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        this.deletingAccount = false;
        this.accountError = 'Impossible de supprimer le compte. Réessaie dans un instant.';
        if (error.status === 401) this.fail(error);
        this.cdr.markForCheck();
      },
    });
  }
  login() { globalThis.location.href = this.api.loginUrl(); }
  logout() {
    this.api.logout().subscribe({
      next: () => {
        this.closeRunner();
        this.me = undefined;
        this.favorites = [];
        this.favoritesRequestId++;
        this.runners = [];
        this.runnerTotal = 0;
        this.runnerQuery = '';
        this.error = '';
        if (
          this.activeView === 'settings' ||
          this.activeView === 'favorites' ||
          this.activeView === 'administration'
        )
          this.backToCalendar();
        this.cdr.markForCheck();
      },
      error: e => { this.fail(e); this.cdr.markForCheck(); }
    });
  }
  get initials() {
    const name = (this.me?.displayName || this.me?.email || '?').trim();
    const parts = name.split(/[\s@.]+/).filter(Boolean);
    return ((parts[0]?.[0] ?? '?') + (parts.length > 1 ? parts[1][0] : '')).toUpperCase();
  }
  private fail(e: HttpErrorResponse) { if (e.status === 401) { this.me = undefined; this.favorites = []; this.favoritesRequestId++; this.error = 'Connecte-toi avec Google pour accéder à cette fonction.'; return; } if (e.status === 403) { this.error = 'Accès refusé.'; return; } this.error = e.status === 0 ? 'Impossible de joindre l’API ACRHO. Vérifie que le serveur est démarré et accessible sur le réseau.' : `Erreur API (${e.status}) : ${e.error?.message ?? e.message}`; }
}



























