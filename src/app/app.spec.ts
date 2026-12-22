import { ViewportScroller } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AcrhoApi, type Me, type Page, type Race, type RaceDetail, type Result, type Runner, type RunnerResult } from './core/api/acrho-api.service';
import { App } from './app';
import { LanguageService } from './core/i18n/language.service';

describe('App', () => {
  const runner: Runner = { id: 8, firstName: 'Camille', lastName: 'Martin' };
  const member: Me = { id: 1, email: 'member@example.test', role: 'USER', runnerId: 7 };
  const race: RaceDetail = {
    id: 42, seasonId: 3, name: 'Les Collines', raceDate: '2025-05-10',
    status: 'PUBLISHED', totalDistanceM: 10000, routes: [{ id: 12, label: '10 km', distanceM: 10_000 }],
  };
  const result: Result = { runner, overallRank: 2, timeMs: 2_400_000, status: 'FINISHED' };
  const entry: RunnerResult = {
    raceId: race.id, raceName: race.name, raceDate: race.raceDate,
    routeId: 12, routeLabel: '10 km', distanceM: 10_000, result,
  };
  const scrollToPosition = vi.fn();
  const i18n = {
    t: (value: string) => value,
    language: vi.fn(),
    locale: vi.fn(),
    setLanguage: vi.fn(),
  };
  const api = {
    toggleRaceBoost: vi.fn(), regulation: vi.fn(), favoriteSuggestions: vi.fn(),
    health: vi.fn(), me: vi.fn(), seasons: vi.fn(), categories: vi.fn(),
    races: vi.fn(), participantCount: vi.fn(), race: vi.fn(), racePhoto: vi.fn(), results: vi.fn(),
    runners: vi.fn(), runner: vi.fn(), runnerSeasons: vi.fn(), runnerResults: vi.fn(),
    favorites: vi.fn(), addFavorite: vi.fn(), removeFavorite: vi.fn(),
    runnerSuggestions: vi.fn(), linkRunner: vi.fn(), unlinkRunner: vi.fn(),
    changeBanner: vi.fn(), changePictureVisibility: vi.fn(), deleteAccount: vi.fn(), logout: vi.fn(),
  };
  let originalLocation: string;

  beforeEach(() => {
    originalLocation = location.pathname + location.search + location.hash;
    history.replaceState(null, '', '/');
    vi.resetAllMocks();
    i18n.language.mockReturnValue('fr');
    i18n.locale.mockReturnValue('fr');
    api.health.mockReturnValue(of({ status: 'UP' }));
    api.me.mockReturnValue(of(member));
    api.seasons.mockReturnValue(of([{ id: 3, year: 2025 }]));
    api.categories.mockReturnValue(of([]));
    api.races.mockReturnValue(of([]));
    api.participantCount.mockReturnValue(of(0));
    api.race.mockReturnValue(of(race));
    api.racePhoto.mockReturnValue(of(null));
    api.results.mockReturnValue(of({ content: [result], page: 0, size: 20, total: 1 }));
    api.favorites.mockReturnValue(of([]));

    TestBed.configureTestingModule({
      providers: [
        { provide: AcrhoApi, useValue: api },
        { provide: ViewportScroller, useValue: { scrollToPosition } },
        { provide: ChangeDetectorRef, useValue: { markForCheck: vi.fn() } },
        { provide: LanguageService, useValue: i18n },
      ],
    });
  });

  afterEach(() => {
    history.replaceState(null, '', originalLocation);
    vi.useRealTimers();
  });

  it.each(['/calendrier/2025', '/classements/2025/a1', '/resultats/2025/42-les-collines', '/?course=42'])(
    'clears the public URL when opening stats from %s', path => {
      history.replaceState(null, '', path);
      const app = start();
      app.navigate('stats');
      expect(app.activeView).toBe('stats');
      expect(location.pathname + location.search + location.hash).toBe('/');
      app.navigate('runners');
      expect(location.pathname).toBe('/');
    },
  );

  it('keeps the chosen view when seasons arrive after leaving a result deep link', () => {
    history.replaceState(null, '', '/resultats/2025/42-les-collines');
    const seasons = new Subject<{ id: number; year: number }[]>();
    api.seasons.mockReturnValue(seasons);
    const app = start();
    app.mobileMenuOpen = true;
    app.navigate('stats');
    seasons.next([{ id: 3, year: 2025 }]);
    seasons.complete();
    expect(api.race).not.toHaveBeenCalled();
    expect(app.mobileMenuOpen).toBe(false);
    expect(app.activeView).toBe('stats');
    expect(location.pathname).toBe('/');
    app.navigate('calendar');
    expect(location.pathname).toBe('/calendrier/2025');
    app.changeYear('2024');
    expect(location.pathname).toBe('/calendrier/2024');
  });

  function start() {
    const app = TestBed.runInInjectionContext(() => new App());
    app.ngOnInit();
    return app;
  }

  it('opens the challenge route first and keeps a manual selection when filtering', () => {
    api.race.mockReturnValue(of({ ...race, routes: [
      { id: 11, label: '5 km', challenge: false },
      { ...race.routes[0], challenge: true },
    ] }));
    const app = start();
    app.results.open(race.id);
    expect(app.results.routeId).toBe(12);
    app.results.load(11);
    app.results.applyFilters();
    expect(app.results.routeId).toBe(11);
  });

  it('loads the calendar, separates race statuses and totals the published route distances', () => {
    const early = { ...race, id: 41, totalDistanceM: 5000, raceDate: '2025-04-12', status: 'published' };
    const planned = { ...race, id: 43, raceDate: '2099-06-01', status: 'PLANNED' };
    const cancelled = { ...race, id: 44, status: 'CANCELLED' };
    api.races.mockReturnValue(of([early, planned, cancelled, race]));
    api.participantCount.mockReturnValue(of(186));
    api.race.mockImplementation((id: number) => of(id === 41
      ? { ...early, routes: [{ id: 11, label: '5 km', distanceM: 5000 }] }
      : { ...race, id }));

    const app = start();

    expect(api.races).toHaveBeenCalledWith(2025);
    expect(app.calendar.races.map(item => item.id)).toEqual([42, 41]);
    expect(app.calendar.publishedDistanceKm).toBe(15);
    expect(app.calendar.participantCount).toBe(186);
    expect(app.calendar.nextUpcomingRace?.id).toBe(43);
    expect(api.race).toHaveBeenCalledExactlyOnceWith(43);
    expect(app.calendar.loading).toBe(false);
    app.calendar.togglePlannedRaces();
    expect(app.calendar.displayedRaces).toEqual([planned]);
    app.calendar.toggleCancelledRaces();
    expect(app.calendar.displayedRaces).toEqual([cancelled]);
    app.calendar.showPublishedRaces();
    expect(app.calendar.displayedRaces).toEqual([race, early]);
  });

  it.each(['/classements/2025', '/resultats/2025/42-les-collines', '/?course=42'])(
    'waits for calendar navigation before loading season races from %s', path => {
      history.replaceState(null, '', path);
      const app = start();
      expect(api.races).not.toHaveBeenCalled();
      expect(api.participantCount).not.toHaveBeenCalled();
      app.navigate('calendar');
      app.navigate('stats');
      app.navigate('calendar');
      expect(api.races).toHaveBeenCalledExactlyOnceWith(2025);
      app.navigate('stats');
      app.invalidateCalendar(2025);
      expect(api.races).toHaveBeenCalledTimes(1);
      app.navigate('calendar');
      expect(api.races).toHaveBeenCalledTimes(2);
    },
  );

  it('refreshes the visible calendar on season closure and cancels outstanding details', () => {
    const pending = new Subject<RaceDetail>();
    api.race.mockReturnValue(pending);
    const app = start();
    app.calendar.togglePlannedRaces();
    app.calendar.togglePlannedDetails(race);
    expect(pending.observed).toBe(true);
    app.onSeasonChanged({ year: 2025, status: 'CLOSED' });
    expect(pending.observed).toBe(false);
    expect(app.seasonClosed).toBe(true);
    expect(app.calendar.showPlannedRaces).toBe(false);
    expect(app.calendar.expandedRaceId).toBeUndefined();
    expect(api.races).toHaveBeenCalledTimes(2);
  });

  it('keeps the current calendar when a previous season responds late', () => {
    const previous = new Subject<Race[]>();
    const previousCount = new Subject<number>();
    api.races.mockReturnValueOnce(previous);
    api.participantCount.mockReturnValueOnce(previousCount).mockReturnValueOnce(of(25));

    const app = start();
    app.changeYear('2024');
    previous.next([race]);
    previousCount.next(186);
    previous.complete();
    previousCount.complete();

    expect(api.races).toHaveBeenLastCalledWith(2024);
    expect(app.calendar.races).toEqual([]);
    expect(app.calendar.participantCount).toBe(25);
    expect(app.calendar.loading).toBe(false);
  });

  it('reuses the photo from the race detail and falls back from mobile to desktop to local', () => {
    history.replaceState(null, '', '/resultats/2025/42-les-collines');
    const photo = {url: 'https://thumb.wikimedia.org/960.jpg', mobileUrl: 'https://thumb.wikimedia.org/500.jpg',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Scene.jpg', author: 'Test', license: 'CC0', licenseUrl: null};
    api.race.mockReturnValue(of({...race, photo}));
    const app = start();
    expect(api.racePhoto).not.toHaveBeenCalled();
    app.results.photo?.subscribe(value => expect(value).toEqual(photo));
    app.results.photoError({currentSrc: photo.mobileUrl} as HTMLImageElement, photo);
    expect(app.results.mobilePhotoFailed).toBe(true);
    expect(app.results.photoFailed).toBe(false);
    app.results.photoError({currentSrc: photo.url} as HTMLImageElement, photo);
    expect(app.results.photoFailed).toBe(true);
  });

  it('opens a race from its deep link and reloads the route when filters or pagination change', () => {
    history.replaceState(null, '', '/?course=42');
    const app = start();

    expect(app.results.race).toEqual(race);
    expect(scrollToPosition).toHaveBeenCalledWith([0, 0]);
    expect(api.results).toHaveBeenCalledWith(12, 0, 20, '', '', '');
    expect(app.results.items).toEqual([result]);
    expect(app.pacePerKm(result)).toBe('4:00 /km');

    app.results.query = 'Martin';
    app.results.category = 'SE';
    app.results.gender = 'F';
    app.results.applyFilters();
    app.results.changePage({ pageIndex: 1, pageSize: 50, length: 80 });
    expect(api.results).toHaveBeenLastCalledWith(12, 1, 50, 'Martin', 'SE', 'F');

    app.results.clearFilters();
    expect(api.results).toHaveBeenLastCalledWith(12, 0, 50, '', '', '');
  });

  it('cancels stale results on route changes and when returning to the calendar', () => {
    const first = new Subject<Page<Result>>();
    const second = new Subject<Page<Result>>();
    api.results.mockReturnValueOnce(first).mockReturnValueOnce(second);
    const app = start();
    app.openRace(race);
    expect(first.observed).toBe(true);
    app.results.load(13);
    expect(first.observed).toBe(false);
    expect(second.observed).toBe(true);
    app.navigate('calendar');
    expect(second.observed).toBe(false);
    expect(app.results.race).toBeUndefined();
    expect(app.results.loading).toBe(false);
  });

  it('clears stale results and shows the unpublished-results message on HTTP 404', () => {
    const app = start();
    app.openRace(race);
    api.results.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));

    app.results.load(12);

    expect(app.results.items).toEqual([]);
    expect(app.results.total).toBe(0);
    expect(app.results.loading).toBe(false);
    expect(app.error).toBe('Les résultats ne sont pas publiés pour cette course.');
  });

  it('debounces club search and ignores an older response after clearing the query', async () => {
    vi.useFakeTimers();
    const pending = new Subject<Page<Runner>>();
    api.runners.mockReturnValue(pending);
    const app = start();
    app.runnerSearch.setMode('club');
    app.runnerSearch.updateQuery('  RC Tournai ');

    await vi.advanceTimersByTimeAsync(299);
    expect(api.runners).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(api.runners).toHaveBeenCalledWith('RC Tournai', 0, 20, 'club');

    app.runnerSearch.updateQuery('');
    pending.next({ content: [runner], page: 0, size: 20, total: 1 });
    pending.complete();
    expect(app.runnerSearch.items).toEqual([]);
    expect(app.runnerSearch.total).toBe(0);
    expect(app.runnerSearch.loading).toBe(false);
  });

  it('updates the runner search results and handles an expired session', () => {
    api.runners.mockReturnValueOnce(of({ content: [runner], page: 1, size: 20, total: 21 }));
    const app = start();
    app.runnerSearch.query = 'Martin';

    app.runnerSearch.search(1);
    expect(api.runners).toHaveBeenCalledWith('Martin', 1, 20, 'name');
    expect(app.runnerSearch.items).toEqual([runner]);
    expect(app.runnerSearch.total).toBe(21);
    expect(app.runnerSearch.page).toBe(1);

    api.runners.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
    app.runnerSearch.search();
    expect(app.account.me).toBeUndefined();
    expect(app.error).toContain('Connecte-toi avec Google');
    expect(app.runnerSearch.loading).toBe(false);
  });

  it('validates bib numbers and cancels pending searches on mode changes', async () => {
    vi.useFakeTimers();
    const app = start();
    const search = app.runnerSearch;
    const pending = new Subject<Page<Runner>>();
    api.runners.mockReturnValue(pending);
    search.setMode('bib');
    for (const value of ['0', '12A', '2147483648']) {
      search.updateQuery(value);
      search.search();
    }
    expect(api.runners).not.toHaveBeenCalled();
    search.updateQuery('7');
    search.search();
    await vi.advanceTimersByTimeAsync(300);
    expect(api.runners).toHaveBeenCalledExactlyOnceWith('7', 0, 20, 'bib');
    search.setMode('name');
    pending.next({ content: [runner], page: 0, size: 20, total: 1 });
    expect(search.items).toEqual([]);
    expect(search.loading).toBe(false);
    expect(search.query).toBe('');
  });

  it('ignores late results from a previous season and clears the profile on session expiry', () => {
    const pending = new Subject<RunnerResult[]>();
    api.runner.mockReturnValue(of(runner));
    api.runnerSeasons.mockReturnValue(of([2025, 2024]));
    api.runnerResults.mockReturnValueOnce(pending).mockReturnValueOnce(of([entry]));
    const app = start();
    app.openRunner(runner, 2025);
    app.profile.selectYear(2024);
    pending.next([]);
    pending.complete();
    expect(app.profile.year).toBe(2024);
    expect(app.profile.results).toEqual([entry]);
    api.runnerResults.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 401 })));
    app.profile.load();
    expect(app.profile.runner).toBeUndefined();
    expect(app.profile.results).toEqual([]);
    expect(app.account.me).toBeUndefined();
  });

  it('loads runner history for the available season and totals finished distances and unique race boosts', () => {
    api.runner.mockReturnValue(of(runner));
    api.runnerSeasons.mockReturnValue(of([2025, 2024]));
    api.runnerResults.mockReturnValue(of([
      { ...entry, boostsReceived: 4 },
      { ...entry, routeId: 13, distanceM: 5000, boostsReceived: 4, result: { ...result, status: 'DNF' } },
    ]));
    const app = start();

    app.openRunner(runner, 2020);

    expect(api.runnerResults).toHaveBeenCalledWith(runner.id, 2025);
    expect(app.profile.year).toBe(2025);
    expect(app.profile.season?.id).toBe(3);
    expect(app.profile.distanceKm).toBe(10);
    expect(app.profile.seasonBoosts).toBe(4);
    app.profile.close();
    expect(app.profile.runner).toBeUndefined();
    expect(app.profile.results).toEqual([]);
  });

  it('adds and removes a favorite while blocking duplicate saves', () => {
    const pending = new Subject<void>();
    api.addFavorite.mockReturnValue(pending);
    api.removeFavorite.mockReturnValue(of(undefined));
    const app = start();

    app.favorites.toggle(runner);
    app.favorites.toggle(runner);
    expect(api.addFavorite).toHaveBeenCalledExactlyOnceWith(runner.id);
    expect(app.favorites.saving.has(runner.id)).toBe(true);

    pending.next();
    pending.complete();
    expect(app.favorites.has(runner.id)).toBe(true);
    app.favorites.toggle(runner);
    expect(api.removeFavorite).toHaveBeenCalledWith(runner.id);
    expect(app.favorites.has(runner.id)).toBe(false);
  });

  it('restricts administration to admins and returns to the calendar on logout', () => {
    api.logout.mockReturnValue(of(undefined));
    const app = start();

    app.navigate('administration');
    expect(app.activeView).toBe('calendar');
    app.account.me = { ...member, role: 'ADMIN' };
    app.navigate('administration');
    expect(app.activeView).toBe('administration');

    app.logout();
    expect(api.logout).toHaveBeenCalledOnce();
    expect(app.activeView).toBe('calendar');
    expect(app.account.me).toBeUndefined();
    expect(app.favorites.items).toEqual([]);
  });

  it('renders the practical details of the next race and closes them on request', () => {
    const planned: RaceDetail = {
      ...race, raceDate: '2099-06-01', status: 'PLANNED',
      practicalInfo: { details: {
        parking: { introduction: 'Près du départ', items: ['Place centrale'], description: 'Accès libre' },
        contact: { title: 'Organisation', content: 'Club local', phoneNumber: 123 },
        refreshments: ['Eau', 'Fruits'],
        route: { description: 'Un seul tour' },
        empty: null,
      } },
    };
    api.races.mockReturnValue(of([planned]));
    api.race.mockReturnValue(of(planned));
    const app = start();

    app.calendar.showNextRaceDetails();

    expect(app.calendar.displayedRaces).toEqual([planned]);
    expect(app.calendar.practicalInfoLoading).toBe(false);
    expect(app.calendar.practicalSections(planned)).toEqual([
      { key: 'parking', label: 'Parking', value: 'Près du départ\n• Place centrale\nAccès libre' },
      { key: 'contact', label: 'Contact', value: 'Organisation : Club local\nPhone Number : 123' },
      { key: 'refreshments', label: 'Ravitaillements', value: 'Eau\nFruits' },
    ]);
    expect(app.calendar.practicalRouteDescription).toBe('Un seul tour');

    app.calendar.togglePlannedDetails(planned);
    expect(app.calendar.expandedRaceDetails).toBeUndefined();
  });

  it('does not reopen practical details when a closed race responds late', () => {
    const pending = new Subject<RaceDetail>();
    api.race.mockReturnValue(pending);
    const app = start();

    app.calendar.togglePlannedDetails(race);
    expect(app.calendar.practicalInfoLoading).toBe(true);
    app.calendar.togglePlannedDetails(race);
    pending.next(race);
    pending.complete();

    expect(app.calendar.expandedRaceId).toBeUndefined();
    expect(app.calendar.expandedRaceDetails).toBeUndefined();
    expect(app.calendar.practicalInfoLoading).toBe(false);
  });

  it('suggests runners for an unlinked account, then links and unlinks the selected runner', () => {
    api.me.mockReturnValue(of({ ...member, runnerId: null }));
    api.runnerSuggestions.mockReturnValue(of([runner]));
    api.linkRunner.mockReturnValue(of(undefined));
    api.unlinkRunner.mockReturnValue(of(undefined));
    const app = start();

    expect(app.activeView).toBe('settings');
    expect(app.account.suggestedRunners).toEqual([runner]);
    api.runners.mockReturnValue(of({ content: [runner], page: 0, size: 5, total: 1 }));
    app.account.accountRunnerQuery = '  Martin ';
    app.account.loadAccountRunners();
    expect(api.runners).toHaveBeenCalledWith('Martin', 0, 5);

    app.account.saveRunnerLink(runner);
    expect(api.linkRunner).toHaveBeenCalledWith(runner.id);
    expect(app.account.me?.runnerId).toBe(runner.id);
    expect(app.account.linkedRunner).toEqual(runner);

    app.account.saveRunnerLink();
    expect(api.unlinkRunner).toHaveBeenCalledOnce();
    expect(app.account.me?.runnerId).toBeNull();
    expect(app.account.linkedRunner).toBeUndefined();
    expect(app.account.accountRunnerQuery).toBe('');
    expect(app.account.suggestedRunners).toEqual([runner]);
    expect(app.account.runnerLinkMessage).toBe('La demande de liaison a été annulée.');
  });

  it('preserves the existing runner link on an account-link conflict', () => {
    api.linkRunner.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
    const app = start();

    app.account.saveRunnerLink(runner);

    expect(app.account.me?.runnerId).toBe(member.runnerId);
    expect(app.account.runnerLinkSaving).toBe(false);
    expect(app.account.runnerLinkError).toBe('Ce coureur est déjà lié à un autre compte Google.');
  });

  it('updates the banner and picture on already loaded copies of the linked runner', () => {
    const photo = 'https://example.test/profile.png';
    const linked = { ...runner, id: 7, pictureUrl: photo };
    api.me.mockReturnValue(of({ ...member, pictureUrl: photo, linkStatus: 'CONFIRMED' }));
    api.runner.mockReturnValue(of(linked));
    api.changeBanner.mockReturnValue(of(undefined));
    api.changePictureVisibility.mockReturnValue(of(undefined));
    const app = start();
    app.navigate('settings');
    app.profile.runner = linked;
    app.runnerSearch.items = [linked, runner];
    app.favorites.items = [linked];

    app.account.changeBanner('teal');
    app.account.changePictureVisibility(false);

    expect(api.changeBanner).toHaveBeenCalledWith('teal');
    expect(api.changePictureVisibility).toHaveBeenCalledWith(false);
    expect(app.account.me?.showPicture).toBe(false);
    const updated = { ...linked, bannerColor: 'teal', pictureUrl: null };
    expect(app.account.linkedRunner).toEqual(updated);
    expect(app.profile.runner).toEqual(updated);
    expect(app.runnerSearch.items).toEqual([updated, runner]);
    expect(app.favorites.items).toEqual([updated]);
  });

  it('keeps favorites on a failed save and allows a reload before retrying', () => {
    api.favorites.mockReturnValue(of([runner]));
    api.removeFavorite.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 500 })));
    api.removeFavorite.mockReturnValueOnce(of(undefined));
    const app = start();

    app.favorites.toggle(runner);
    expect(app.favorites.items).toEqual([runner]);
    expect(app.favorites.error).toBe('Impossible de modifier les favoris.');
    expect(app.favorites.saving.has(runner.id)).toBe(false);
    app.favorites.toggle(runner);
    expect(api.removeFavorite).toHaveBeenCalledOnce();

    app.favorites.load();
    app.favorites.toggle(runner);
    expect(api.removeFavorite).toHaveBeenCalledTimes(2);
    expect(app.favorites.items).toEqual([]);
  });

  it('ignores a late deletion response after switching accounts', () => {
    const pending = new Subject<void>();
    api.deleteAccount.mockReturnValue(pending);
    const app = start();
    app.account.confirmAccountDeletion = true;
    app.account.deleteAccount();
    app.account.deleteAccount();
    expect(api.deleteAccount).toHaveBeenCalledOnce();

    const nextUser = { ...member, id: member.id + 1 };
    app.account.me = nextUser;
    pending.next();
    pending.complete();
    expect(app.me).toEqual(nextUser);
    expect(app.account.deletingAccount).toBe(false);
  });

  it('requires deletion confirmation and clears account state after a successful deletion', () => {
    api.deleteAccount.mockReturnValue(of(undefined));
    api.favorites.mockReturnValue(of([runner]));
    const app = start();

    app.account.deleteAccount();
    expect(api.deleteAccount).not.toHaveBeenCalled();
    app.account.confirmAccountDeletion = true;
    app.activeView = 'settings';
    app.account.deleteAccount();

    expect(api.deleteAccount).toHaveBeenCalledOnce();
    expect(app.account.me).toBeUndefined();
    expect(app.favorites.items).toEqual([]);
    expect(app.account.confirmAccountDeletion).toBe(false);
    expect(app.activeView).toBe('calendar');
  });

  it('updates boosts for every route of the same race and ignores duplicate clicks', () => {
    const pending = new Subject<{ sentTo: number[]; participants: { runnerId: number; received: number }[] }>();
    const boosted = { ...entry, boostedByViewer: false, boostsReceived: 2 };
    const otherRace = { ...boosted, raceId: 43 };
    api.runner.mockReturnValue(of(runner));
    api.runnerSeasons.mockReturnValue(of([2025]));
    api.runnerResults.mockReturnValue(of([boosted, { ...boosted, routeId: 13 }, otherRace]));
    api.toggleRaceBoost.mockReturnValueOnce(pending).mockReturnValueOnce(of({ sentTo: [], participants: [] }));
    const app = start();
    app.openRunner(runner, 2025);

    app.profile.toggleBoost(entry, runner.id);
    app.profile.toggleBoost(boosted, member.runnerId!);
    expect(api.toggleRaceBoost).not.toHaveBeenCalled();

    app.profile.toggleBoost(boosted, runner.id);
    app.profile.toggleBoost(boosted, runner.id);
    expect(api.toggleRaceBoost).toHaveBeenCalledExactlyOnceWith(42, runner.id, true);
    pending.next({ sentTo: [runner.id], participants: [{ runnerId: runner.id, received: 3 }] });
    pending.complete();

    expect(app.profile.results.map(row => [row.boostsReceived, row.boostedByViewer]))
      .toEqual([[3, true], [3, true], [2, false]]);
    app.profile.toggleBoost(app.profile.results[0], runner.id);
    expect(api.toggleRaceBoost).toHaveBeenLastCalledWith(42, runner.id, false);
    expect(app.profile.results[0]).toMatchObject({ boostsReceived: 0, boostedByViewer: false });
  });

  it('allows retrying a failed boost and ignores a response after closing the runner profile', () => {
    const boosted = { ...entry, boostedByViewer: false };
    const pending = new Subject<{ sentTo: number[]; participants: [] }>();
    api.toggleRaceBoost.mockReturnValueOnce(throwError(() => new Error('Boost unavailable')));
    api.toggleRaceBoost.mockReturnValueOnce(pending);
    const app = start();
    app.profile.toggleBoost(boosted, runner.id);
    expect(app.profile.failedBoosts.has('8:42')).toBe(true);

    app.profile.toggleBoost(boosted, runner.id);
    expect(app.profile.failedBoosts.has('8:42')).toBe(false);
    app.profile.close();
    pending.next({ sentTo: [runner.id], participants: [] });
    pending.complete();
    expect(app.profile.pendingBoosts.size).toBe(0);
    expect(app.profile.results).toEqual([]);
  });

  it('reloads the last available suggestions page and refreshes after adding a favorite', () => {
    const page = { content: [runner], page: 0, size: 20, total: 1 };
    api.favoriteSuggestions.mockReturnValue(of(page));
    api.favoriteSuggestions.mockImplementationOnce(() => of({ ...page, page: 3, content: [] }));
    api.addFavorite.mockReturnValue(of(undefined));
    const app = start();
    app.favorites.loadSuggestions(3);

    expect(api.favoriteSuggestions.mock.calls).toEqual([[3], [0]]);
    expect(app.favorites.suggestions).toEqual(page);
    app.navigate('favorites');
    app.favorites.toggle(runner);

    expect(app.favorites.has(runner.id)).toBe(true);
    expect(api.favoriteSuggestions.mock.calls).toEqual([[3], [0], [0], [0]]);
  });

  it('keeps recent favorite suggestions when an older request fails and permits retrying a current failure', () => {
    const pending = new Subject<Page<Runner>>();
    const page = { content: [runner], page: 0, size: 20, total: 1 };
    api.favoriteSuggestions.mockReturnValueOnce(pending);
    api.favoriteSuggestions.mockReturnValueOnce(of(page));
    api.favoriteSuggestions.mockReturnValueOnce(throwError(() => new Error('Suggestions unavailable')));
    api.favoriteSuggestions.mockReturnValueOnce(of(page));
    const app = start();
    app.navigate('favorites');
    app.favorites.loadSuggestions(0);
    pending.error(new Error('Obsolete request'));
    expect(app.favorites.suggestionsError).toBe(false);
    expect(app.favorites.suggestions).toEqual(page);

    app.favorites.loadSuggestions(0);
    expect(app.favorites.suggestionsError).toBe(true);
    app.favorites.loadSuggestions(0);
    expect(app.favorites.suggestionsError).toBe(false);
    expect(app.favorites.suggestions).toEqual(page);
  });

  it('loads the regulation once per language and ignores a response in the previous language', async () => {
    const french = new Subject<string>();
    const english = new Subject<string>();
    api.regulation.mockReturnValueOnce(french).mockReturnValueOnce(english);
    i18n.setLanguage.mockImplementation(async () => {
      i18n.language.mockReturnValue('en');
      i18n.locale.mockReturnValue('en');
      return true;
    });
    const app = start();
    app.navigate('regulation');
    app.navigate('regulation');
    expect(api.regulation.mock.calls).toEqual([['fr']]);

    await app.changeLanguage('en');
    french.next('# Old regulation');
    french.complete();
    expect(app.regulationLoading).toBe(true);
    expect(app.regulationMarkdown).toBe('');

    english.next('# Current regulation');
    english.complete();
    app.navigate('regulation');
    expect(app.regulationLoading).toBe(false);
    expect(app.regulationMarkdown).toBe('# Current regulation');
    expect(api.regulation.mock.calls).toEqual([['fr'], ['en']]);
  });

  it('retries the regulation after a failure and keeps it when a language selection is rejected', async () => {
    api.regulation.mockReturnValueOnce(throwError(() => new Error('Regulation unavailable')));
    api.regulation.mockReturnValueOnce(of('# Regulation'));
    i18n.setLanguage.mockResolvedValue(false);
    const app = start();
    app.navigate('regulation');
    expect(app.regulationLoading).toBe(false);
    expect(app.regulationError).not.toBe('');

    app.navigate('regulation');
    await app.changeLanguage('unsupported');
    expect(app.regulationError).toBe('');
    expect(app.regulationMarkdown).toBe('# Regulation');
    expect(api.regulation).toHaveBeenCalledTimes(2);
  });
});
