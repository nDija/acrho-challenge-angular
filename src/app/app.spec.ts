import { ViewportScroller } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AcrhoApi, type Me, type Page, type Race, type RaceDetail, type Result, type Runner, type RunnerResult } from './acrho-api.service';
import { App } from './app';
import { LanguageService } from './language.service';

describe('App', () => {
  const runner: Runner = { id: 8, firstName: 'Camille', lastName: 'Martin' };
  const member: Me = { id: 1, email: 'member@example.test', role: 'USER', runnerId: 7 };
  const race: RaceDetail = {
    id: 42, seasonId: 3, name: 'Les Collines', raceDate: '2025-05-10',
    status: 'PUBLISHED', routes: [{ id: 12, label: '10 km', distanceM: 10_000 }],
  };
  const result: Result = { runner, overallRank: 2, timeMs: 2_400_000, status: 'FINISHED' };
  const entry: RunnerResult = {
    raceId: race.id, raceName: race.name, raceDate: race.raceDate,
    routeId: 12, routeLabel: '10 km', distanceM: 10_000, result,
  };
  const scrollToPosition = vi.fn();
  const api = {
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
        { provide: LanguageService, useValue: { t: (value: string) => value } },
      ],
    });
  });

  afterEach(() => {
    history.replaceState(null, '', originalLocation);
    vi.useRealTimers();
  });

  function start() {
    const app = TestBed.runInInjectionContext(() => new App());
    app.ngOnInit();
    return app;
  }

  it('loads the calendar, separates race statuses and totals the published route distances', () => {
    const early = { ...race, id: 41, raceDate: '2025-04-12', status: 'published' };
    const planned = { ...race, id: 43, raceDate: '2099-06-01', status: 'PLANNED' };
    const cancelled = { ...race, id: 44, status: 'CANCELLED' };
    api.races.mockReturnValue(of([early, planned, cancelled, race]));
    api.participantCount.mockReturnValue(of(186));
    api.race.mockImplementation((id: number) => of(id === 41
      ? { ...early, routes: [{ id: 11, label: '5 km', distanceM: 5000 }] }
      : { ...race, id }));

    const app = start();

    expect(api.races).toHaveBeenCalledWith(2025);
    expect(app.races.map(item => item.id)).toEqual([42, 41]);
    expect(app.publishedDistanceKm).toBe(15);
    expect(app.participantCount).toBe(186);
    expect(app.nextUpcomingRace?.id).toBe(43);
    expect(api.race).toHaveBeenCalledWith(43);
    expect(app.distanceLoading).toBe(false);
    app.togglePlannedRaces();
    expect(app.displayedRaces).toEqual([planned]);
    app.toggleCancelledRaces();
    expect(app.displayedRaces).toEqual([cancelled]);
    app.showPublishedRaces();
    expect(app.displayedRaces).toEqual([race, early]);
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
    expect(app.seasonRaces).toEqual([]);
    expect(app.participantCount).toBe(25);
    expect(app.loading).toBe(false);
  });

  it('opens a race from its deep link and reloads the route when filters or pagination change', () => {
    history.replaceState(null, '', '/?course=42');
    const app = start();

    expect(app.selectedRace).toEqual(race);
    expect(scrollToPosition).toHaveBeenCalledWith([0, 0]);
    expect(api.results).toHaveBeenCalledWith(12, 0, 20, '', '', '');
    expect(app.results).toEqual([result]);
    expect(app.pacePerKm(result)).toBe('4:00 /km');

    app.resultQuery = 'Martin';
    app.category = 'SE';
    app.gender = 'F';
    app.applyResultFilters();
    app.onResultsPage({ pageIndex: 1, pageSize: 50, length: 80 });
    expect(api.results).toHaveBeenLastCalledWith(12, 1, 50, 'Martin', 'SE', 'F');

    app.clearResultFilters();
    expect(api.results).toHaveBeenLastCalledWith(12, 0, 50, '', '', '');
  });

  it('clears stale results and shows the unpublished-results message on HTTP 404', () => {
    const app = start();
    app.openRace(race);
    api.results.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));

    app.loadResults(12);

    expect(app.results).toEqual([]);
    expect(app.resultTotal).toBe(0);
    expect(app.loading).toBe(false);
    expect(app.error).toBe('Les résultats ne sont pas publiés pour cette course.');
  });

  it('debounces club search and ignores an older response after clearing the query', async () => {
    vi.useFakeTimers();
    const pending = new Subject<Page<Runner>>();
    api.runners.mockReturnValue(pending);
    const app = start();
    app.setRunnerSearchMode('club');
    app.runnerQuery = '  RC Tournai ';
    app.onRunnerQueryChange();

    await vi.advanceTimersByTimeAsync(299);
    expect(api.runners).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(api.runners).toHaveBeenCalledWith('RC Tournai', 0, 20, true);

    app.runnerQuery = '';
    app.onRunnerQueryChange();
    pending.next({ content: [runner], page: 0, size: 20, total: 1 });
    pending.complete();
    expect(app.runners).toEqual([]);
    expect(app.runnerTotal).toBe(0);
    expect(app.loading).toBe(false);
  });

  it('updates the runner search results and handles an expired session', () => {
    api.runners.mockReturnValueOnce(of({ content: [runner], page: 1, size: 20, total: 21 }));
    const app = start();
    app.runnerQuery = 'Martin';

    app.findRunners(1);
    expect(api.runners).toHaveBeenCalledWith('Martin', 1, 20, false);
    expect(app.runners).toEqual([runner]);
    expect(app.runnerTotal).toBe(21);
    expect(app.runnerPage).toBe(1);

    api.runners.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
    app.findRunners();
    expect(app.me).toBeUndefined();
    expect(app.error).toContain('Connecte-toi avec Google');
    expect(app.loading).toBe(false);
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
    expect(app.runnerYear).toBe(2025);
    expect(app.runnerVdotSeasonId).toBe(3);
    expect(app.runnerDistanceKm).toBe(10);
    expect(app.runnerSeasonBoosts).toBe(4);
    app.closeRunner();
    expect(app.selectedRunner).toBeUndefined();
    expect(app.runnerResults).toEqual([]);
  });

  it('adds and removes a favorite while blocking duplicate saves', () => {
    const pending = new Subject<void>();
    api.addFavorite.mockReturnValue(pending);
    api.removeFavorite.mockReturnValue(of(undefined));
    const app = start();

    app.toggleFavorite(runner);
    app.toggleFavorite(runner);
    expect(api.addFavorite).toHaveBeenCalledExactlyOnceWith(runner.id);
    expect(app.savingFavorites.has(runner.id)).toBe(true);

    pending.next();
    pending.complete();
    expect(app.isFavorite(runner.id)).toBe(true);
    app.toggleFavorite(runner);
    expect(api.removeFavorite).toHaveBeenCalledWith(runner.id);
    expect(app.isFavorite(runner.id)).toBe(false);
  });

  it('restricts administration to admins and returns to the calendar on logout', () => {
    api.logout.mockReturnValue(of(undefined));
    const app = start();

    app.showAdministration();
    expect(app.activeView).toBe('calendar');
    app.me = { ...member, role: 'ADMIN' };
    app.showAdministration();
    expect(app.activeView).toBe('administration');

    app.logout();
    expect(api.logout).toHaveBeenCalledOnce();
    expect(app.activeView).toBe('calendar');
    expect(app.me).toBeUndefined();
    expect(app.favorites).toEqual([]);
  });

  it('renders the practical details of the next race and closes them on request', () => {
    const planned: RaceDetail = {
      ...race, raceDate: '2099-06-01', status: 'PLANNED',
      practicalInfo: { details: {
        parking: { introduction: 'Près du départ', items: ['Place centrale'], description: 'Accès libre' },
        contact: { title: 'Organisation', content: 'Club local', phoneNumber: 123 },
        refreshments: ['Eau', 'Fruits'],
        route: { description: 'Un seul tour', openrunnerEmbedUrl: 'https://example.test/map' },
        empty: null,
      } },
    };
    api.races.mockReturnValue(of([planned]));
    api.race.mockReturnValue(of(planned));
    const app = start();

    app.showNextRaceDetails();

    expect(app.displayedRaces).toEqual([planned]);
    expect(app.practicalInfoLoading).toBe(false);
    expect(app.practicalSections(planned)).toEqual([
      { key: 'parking', label: 'Parking', value: 'Près du départ\n• Place centrale\nAccès libre' },
      { key: 'contact', label: 'Contact', value: 'Organisation : Club local\nPhone Number : 123' },
      { key: 'refreshments', label: 'Ravitaillements', value: 'Eau\nFruits' },
    ]);
    expect(app.practicalRouteDescription).toBe('Un seul tour');
    expect(app.openRunnerUrl).toBe('https://example.test/map');

    app.togglePlannedDetails(planned);
    expect(app.expandedRaceDetails).toBeUndefined();
  });

  it('does not reopen practical details when a closed race responds late', () => {
    const pending = new Subject<RaceDetail>();
    api.race.mockReturnValue(pending);
    const app = start();

    app.togglePlannedDetails(race);
    expect(app.practicalInfoLoading).toBe(true);
    app.togglePlannedDetails(race);
    pending.next(race);
    pending.complete();

    expect(app.expandedRaceId).toBeUndefined();
    expect(app.expandedRaceDetails).toBeUndefined();
    expect(app.practicalInfoLoading).toBe(false);
  });

  it('suggests runners for an unlinked account, then links and unlinks the selected runner', () => {
    api.me.mockReturnValue(of({ ...member, runnerId: null }));
    api.runnerSuggestions.mockReturnValue(of([runner]));
    api.linkRunner.mockReturnValue(of(undefined));
    api.unlinkRunner.mockReturnValue(of(undefined));
    const app = start();

    expect(app.activeView).toBe('settings');
    expect(app.suggestedRunners).toEqual([runner]);
    api.runners.mockReturnValue(of({ content: [runner], page: 0, size: 5, total: 1 }));
    app.accountRunnerQuery = '  Martin ';
    app.loadAccountRunners();
    expect(api.runners).toHaveBeenCalledWith('Martin', 0, 5);

    app.saveRunnerLink(runner);
    expect(api.linkRunner).toHaveBeenCalledWith(runner.id);
    expect(app.me?.runnerId).toBe(runner.id);
    expect(app.linkedRunner).toEqual(runner);

    app.saveRunnerLink();
    expect(api.unlinkRunner).toHaveBeenCalledOnce();
    expect(app.me?.runnerId).toBeNull();
    expect(app.linkedRunner).toBeUndefined();
    expect(app.accountRunnerQuery).toBe('');
    expect(app.suggestedRunners).toEqual([runner]);
    expect(app.runnerLinkMessage).toBe('La liaison a été retirée.');
  });

  it('preserves the existing runner link on an account-link conflict', () => {
    api.linkRunner.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
    const app = start();

    app.saveRunnerLink(runner);

    expect(app.me?.runnerId).toBe(member.runnerId);
    expect(app.runnerLinkSaving).toBe(false);
    expect(app.runnerLinkError).toBe('Ce coureur est déjà lié à un autre compte Google.');
  });

  it('updates the banner and picture on already loaded copies of the linked runner', () => {
    const photo = 'https://example.test/profile.png';
    const linked = { ...runner, id: 7, pictureUrl: photo };
    api.me.mockReturnValue(of({ ...member, pictureUrl: photo }));
    api.runner.mockReturnValue(of(linked));
    api.changeBanner.mockReturnValue(of(undefined));
    api.changePictureVisibility.mockReturnValue(of(undefined));
    const app = start();
    app.showSettings();
    app.selectedRunner = linked;
    app.runners = [linked, runner];
    app.favorites = [linked];

    app.changeBanner('teal');
    app.changePictureVisibility(false);

    expect(api.changeBanner).toHaveBeenCalledWith('teal');
    expect(api.changePictureVisibility).toHaveBeenCalledWith(false);
    expect(app.me?.showPicture).toBe(false);
    const updated = { ...linked, bannerColor: 'teal', pictureUrl: null };
    expect(app.linkedRunner).toEqual(updated);
    expect(app.selectedRunner).toEqual(updated);
    expect(app.runners).toEqual([updated, runner]);
    expect(app.favorites).toEqual([updated]);
  });

  it('keeps favorites on a failed save and allows a reload before retrying', () => {
    api.favorites.mockReturnValue(of([runner]));
    api.removeFavorite.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 500 })));
    api.removeFavorite.mockReturnValueOnce(of(undefined));
    const app = start();

    app.toggleFavorite(runner);
    expect(app.favorites).toEqual([runner]);
    expect(app.favoritesError).toBe('Impossible de modifier les favoris.');
    expect(app.savingFavorites.has(runner.id)).toBe(false);
    app.toggleFavorite(runner);
    expect(api.removeFavorite).toHaveBeenCalledOnce();

    app.loadFavorites();
    app.toggleFavorite(runner);
    expect(api.removeFavorite).toHaveBeenCalledTimes(2);
    expect(app.favorites).toEqual([]);
  });

  it('requires deletion confirmation and clears account state after a successful deletion', () => {
    api.deleteAccount.mockReturnValue(of(undefined));
    api.favorites.mockReturnValue(of([runner]));
    const app = start();

    app.deleteAccount();
    expect(api.deleteAccount).not.toHaveBeenCalled();
    app.confirmAccountDeletion = true;
    app.activeView = 'settings';
    app.deleteAccount();

    expect(api.deleteAccount).toHaveBeenCalledOnce();
    expect(app.me).toBeUndefined();
    expect(app.favorites).toEqual([]);
    expect(app.confirmAccountDeletion).toBe(false);
    expect(app.activeView).toBe('calendar');
  });

});
