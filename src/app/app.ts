import { RaceResultsState } from './features/results/race-results-state';
import { AccountState, type RunnerAppearance } from './features/account/account-state';
import { RunnerProfileState } from './features/runners/runner-profile-state';
import { RunnerSearchState } from './features/runners/runner-search-state';
import { FavoritesState } from './features/account/favorites-state';
import { isPlatformBrowser } from '@angular/common';
import { Injector, PLATFORM_ID } from '@angular/core';
import { calendarPath, parsePath, PUBLIC_PATH, resultPath, standingsPath } from './public-path';
import { SiteInfo } from './shared/site-info';
import { PlannedRaceDetails } from './features/races/planned-race-details';
import { CalendarState } from './features/races/calendar-state';
import { CalendarActions } from './shared/calendar-actions';
import { Administration } from './features/admin/administration';
import { Paginator } from './shared/paginator';
import { PageLinks } from './shared/page-links';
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
import { SeoService } from './seo.service';
import { RunnerRankHistory } from './features/runners/runner-rank-history';
import { ResultClubs } from './features/results/result-clubs';
import { ClubProfileCard } from './features/runners/club-profile-card';
import { RunnerResultDetails } from './features/runners/runner-result-details';
import { RunnerStandingCard } from './features/runners/runner-standing-card';
import { RankedRunnerAvatar } from './features/standings/ranked-runner-avatar';
import { RunnerVdotChart } from './features/runners/runner-vdot-chart';
import { RunnerAchievements } from './features/runners/runner-achievements';
import { Standings } from './features/standings/standings';
import { TranslatePipe } from './core/i18n/translate.pipe';
import { ClubNamePipe } from './shared/club-name.pipe';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule, DOCUMENT } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { catchError, exhaustMap, filter, from, merge, of, switchMap, take, timer, timeout } from 'rxjs';
import { SwUpdate } from '@angular/service-worker';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AcrhoApi, Category, Me, Race, Result, Runner, Season } from './core/api/acrho-api.service';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

type AppView = 'calendar' | 'runners' | 'regulation' | 'settings' | 'favorites' | 'standings' | 'sponsors' | 'photos' | 'tips' | 'registration' | 'credits' | 'stats' | 'administration';

@Component({
  selector: 'app-root', standalone: true,
  imports: [ResultClubs, ClubProfileCard, PlannedRaceDetails, Administration, Paginator, PageLinks, RacePhotoCredit, RunnerSeason, RunnerSearch, ResultFilters, RaceBoosts, AccountSettings, Regulation, Photos, Sponsors, ProjectCredits, SeasonStats, CalendarActions, RaceTips, RaceRegistration, RaceWeather, RankedRunnerAvatar, RunnerStandingCard, RunnerRankHistory, RunnerResultDetails, RunnerVdotChart, RunnerAchievements, Standings, TranslatePipe, ClubNamePipe, CommonModule, SiteInfo, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './app.html', styleUrl: './app.scss'
})
export class App implements OnInit {
  readonly i18n = inject(LanguageService);
  private readonly seo = inject(SeoService);
  private readonly api = inject(AcrhoApi);
  private readonly cdr = inject(ChangeDetectorRef);
  apiOnline = false;
  readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly resultPath = resultPath;
  readonly calendarPath = calendarPath;
  readonly standingsPath = standingsPath;
  private readonly route = parsePath(inject(PUBLIC_PATH));
  private readonly healthCheck = this.browser && timer(0, 10000).pipe(
    switchMap(() => this.api.health().pipe(timeout(5000), catchError(error =>
      // Offline clients must retain access to their cached application.
      of([502, 503, 504].includes(error.status) ? { status: 'DOWN' } : null)))),
    takeUntilDestroyed(),
  ).subscribe(health => {
    this.apiOnline = health?.status === 'UP';
    if (health?.status === 'DOWN' || health?.status === 'OUT_OF_SERVICE') {
      location.replace('/maintenance.html');
    }
    this.cdr.markForCheck();
  });
  readonly account = new AccountState(
    (id, patch) => this.updateRunnerAppearance(id, patch),
    () => {
      this.clearSession();
      this.navigate('calendar');
    },
    error => this.fail(error),
  );

  get me(): Me | undefined { return this.account.me; }
  authChecked = false; avatarFailed = false;
  seasons: Season[] = []; selectedYear = new Date().getFullYear();
  readonly calendar = new CalendarState(this.browser, error => this.fail(error));
  categories: Category[] = [];
  readonly results = new RaceResultsState(
    this.browser,
    message => this.error = message,
    error => this.fail(error),
  );
  mobileMenuOpen = false;
  activeView: AppView = 'calendar';
  error = '';
  readonly favorites = new FavoritesState(
    () => this.me,
    () => this.activeView === 'favorites',
    error => this.fail(error),
  );
  failedRunnerPictures = new Set<string>();
  openingLinkedRunner = false;
  regulationMarkdown = ''; regulationLoading = false; regulationError = '';
  readonly profile = new RunnerProfileState(
    () => this.me,
    () => this.seasons,
    error => this.fail(error),
  );
  readonly runnerSearch = new RunnerSearchState(
    () => !!this.me,
    () => this.error = '',
    error => this.fail(error),
  );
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
    // Initialize SEO meta tags based on the current route
    if (this.browser) {
      if (this.route) {
        const view = this.route.view === 'classements' ? 'standings' : this.route.view;
        this.seo.updateMeta(this.i18n.language(), view, this.route.year);
      } else {
        this.seo.updateMeta(this.i18n.language(), 'home');
      }
    }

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
        if (this.activeView === 'calendar') {
          if (Number.isSafeInteger(raceId) && raceId > 0) this.results.open(raceId, this.route?.course, this.route?.page);
          else this.loadRaces();
        }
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
    this.calendar.invalidate();
    if (this.activeView === 'calendar' && !this.results.race) this.loadRaces();
  }

  private loadRaces() {
    this.error = '';
    this.calendar.load(this.selectedYear);
  }

  openRace(r: Race) { this.results.open(r.id); }

  displayTime(time?: string | null): string {
    if (!time) return '—';
    return time.replace(/^00:(?=\d{2}:\d{2})/, '').replace(/^0([1-9]):(?=\d{2}:\d{2})/, '$1:').replace(/[.,]0+$/, '');
  }
  pacePerKm(result: Result, distanceM = this.results.race?.routes.find(route => route.id === this.results.routeId)?.distanceM): string | null {
    if (!result.timeMs || result.timeMs <= 0 || !distanceM || distanceM <= 0) return null;
    const paceSeconds = Math.round(result.timeMs / distanceM);
    const minutes = Math.floor(paceSeconds / 60);
    const seconds = String(paceSeconds % 60).padStart(2, '0');
    return `${minutes}:${seconds} /km`;
  }
  navigate(view: Exclude<AppView, 'standings'>) {
    if (view === 'administration' && this.me?.role !== 'ADMIN') return;
    if (view === 'favorites' && !this.me) return;

    this.closeMobileMenu();
    this.profile.close();
    this.results.close();
    this.error = '';
    this.activeView = view;
    if (this.browser) {
      const path = view === 'calendar' ? calendarPath(this.selectedYear) : '/';
      history.replaceState(history.state, '', path);
    }

    switch (view) {
      case 'calendar':
        if (this.calendar.loadedYear !== this.selectedYear) this.loadRaces();
        break;
      case 'favorites':
        this.favorites.load();
        break;
      case 'settings':
        this.account.openSettings();
        break;
      case 'regulation':
        this.loadRegulation();
        break;
    }
  }

  categoryLabel(code?: string | null): string {
    if (!code) return '—';
    return this.i18n.t(this.categories.find(category => category.code === code)?.label ?? code);
  }
  private updateRunnerAppearance(id: number, patch: RunnerAppearance) {
    const update = (runner: Runner) => runner.id === id ? { ...runner, ...patch } : runner;
    if (this.profile.runner) this.profile.runner = update(this.profile.runner);
    this.runnerSearch.items = this.runnerSearch.items.map(update);
    this.favorites.items = this.favorites.items.map(update);
  }

  openRunnerFromResult(result: Result) {
    const year = this.seasons.find(season => season.id === this.results.race?.seasonId)?.year ?? this.selectedYear;
    this.openRunner(result.runner, year);
  }
  private readonly injector = inject(Injector);

  async editRunner(runner: Runner) {
    const { editProfile } = await import('./features/admin/runner-edit-dialog');
    editProfile(this.injector, { id: runner.id, year: this.profile.year }).subscribe(saved => {
      if (!saved) return;
      if (this.profile.runner?.id === runner.id) this.profile.open(runner, this.profile.year);
      if (this.runnerSearch.items.length) this.runnerSearch.search(this.runnerSearch.page);
    });
  }

  openRunner(runner: Runner, year?: number) {
    this.navigate('runners');
    this.account.bannerError = '';
    this.profile.open(runner, year);
  }
  changeYear(value: string) {
    this.selectedYear = Number(value);
    this.navigate('calendar');
  }

  async changeLanguage(language: string) {
    if (!await this.i18n.setLanguage(language)) return;
    this.regulationMarkdown = '';
    this.regulationError = '';
    this.regulationLoading = false;
    // Update SEO meta tags when language changes
    if (this.browser) {
      if (this.route) {
        const view = this.route.view === 'classements' ? 'standings' : this.route.view;
        this.seo.updateMeta(this.i18n.language(), view, this.route.year);
      } else {
        this.seo.updateMeta(this.i18n.language(), 'home');
      }
    }
    if (this.activeView === 'regulation') this.loadRegulation();
  }
  private loadRegulation() {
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
  private loadMe() {
    this.api.me().subscribe({
      next: me => {
        this.account.me = me;
        this.authChecked = true;
        if (me.runnerId == null) this.navigate('settings');
        this.favorites.load();
        this.cdr.markForCheck();
      },
      error: () => { this.account.me = undefined; this.favorites.reset(); this.authChecked = true; this.cdr.markForCheck(); }
    });
  }
  openLinkedRunner() {
    if (!this.me || this.openingLinkedRunner) return;
    if (!this.me.runnerId) { this.navigate('settings'); return; }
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
        else { this.navigate('settings'); this.account.runnerLinkError = 'Impossible d’ouvrir la fiche du coureur lié.'; }
        this.cdr.markForCheck();
      },
    });
  }
  login() { globalThis.location.href = this.api.loginUrl(); }
  private clearSession() {
    this.profile.close();
    this.account.me = undefined;
    this.favorites.reset();
    this.runnerSearch.reset();
  }

  logout() {
    this.api.logout().subscribe({
      next: () => {
        this.clearSession();
        this.error = '';
        if (
          this.activeView === 'settings' ||
          this.activeView === 'favorites' ||
          this.activeView === 'administration'
        )
          this.navigate('calendar');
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
  private fail(e: HttpErrorResponse) { if (e.status === 401) { this.account.me = undefined; this.favorites.reset(); this.error = 'Connecte-toi avec Google pour accéder à cette fonction.'; return; } if (e.status === 403) { this.error = 'Accès refusé.'; return; } this.error = e.status === 0 ? 'Impossible de joindre l’API ACRHO. Vérifie que le serveur est démarré et accessible sur le réseau.' : `Erreur API (${e.status}) : ${e.error?.message ?? e.message}`; }
}
