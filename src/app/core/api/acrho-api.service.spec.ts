import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, type Observable } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../environments/environment';
import { AcrhoApi, type RacePhoto } from './acrho-api.service';

describe('AcrhoApi', () => {
  const base = environment.apiBaseUrl;
  const uploaded: RacePhoto = {
    uploaded: true, url: '/api/v1/photos/42?v=7', sourceUrl: '/api/v1/photos/42',
    author: 'Jane Runner', license: 'CC BY', licenseUrl: null,
  };
  let api: AcrhoApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(AcrhoApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function expectRequest(method: string, path: string, params: Record<string, string> = {}) {
    const testRequest = http.expectOne(req => req.method === method && req.url === base + path);
    const { request } = testRequest;
    expect(Object.fromEntries(request.params.keys().map(key => [key, request.params.get(key)]))).toEqual(params);
    return testRequest;
  }

  it('uploads a photo as multipart data and resolves both uploaded URLs', async () => {
    const file = new File(['photo'], 'race.jpg', { type: 'image/jpeg' });
    const response = firstValueFrom(api.uploadAdminRacePhoto(42, file, 'Jane Runner'));
    const req = http.expectOne({ method: 'POST', url: base + '/api/v1/admin/races/42/photo/upload' });
    const body: FormData = req.request.body;
    expect(body.get('file')).toBe(file);
    expect(body.get('author')).toBe('Jane Runner');
    req.flush(uploaded);

    await expect(response).resolves.toEqual({
      ...uploaded, url: base + uploaded.url, sourceUrl: base + uploaded.sourceUrl,
    });
  });

  it('preserves missing and external photos and resolves a discovered upload', async () => {
    const external = { ...uploaded, uploaded: false, url: 'https://example.test/photo', sourceUrl: 'https://example.test/' };
    const absent = firstValueFrom(api.racePhoto(42));
    http.expectOne({ method: 'GET', url: base + '/api/v1/races/42/photo' }).flush(null);
    await expect(absent).resolves.toBeNull();

    const publicPhoto = firstValueFrom(api.racePhoto(42));
    http.expectOne({ method: 'GET', url: base + '/api/v1/races/42/photo' }).flush(external);
    await expect(publicPhoto).resolves.toEqual(external);

    const discovered = firstValueFrom(api.findOrDiscoverAdminRacePhoto(42));
    http.expectOne({ method: 'POST', url: base + '/api/v1/admin/races/42/photo' }).flush(uploaded);
    await expect(discovered).resolves.toEqual({
      ...uploaded, url: base + uploaded.url, sourceUrl: base + uploaded.sourceUrl,
    });
  });

  it('sets result filters and defaults and requests club data only when selected', () => {
    api.results(7).subscribe();
    expectRequest('GET', '/api/v1/routes/7/results', { page: '0', size: '20', sort: 'overallRank,asc' }).flush({});
    api.results(7, 2, 50, 'Jane & Co', 'W40', 'F').subscribe();
    expectRequest('GET', '/api/v1/routes/7/results', {
      page: '2', size: '50', sort: 'overallRank,asc', q: 'Jane & Co', category: 'W40', gender: 'F',
    }).flush({});

    api.runners('Jane').subscribe();
    expectRequest('GET', '/api/v1/runners', { q: 'Jane', page: '0', size: '20' }).flush({});
    api.runners('Jane', 1, 10, 'club').subscribe();
    expectRequest('GET', '/api/v1/runners', { q: 'Jane', page: '1', size: '10', includeClub: 'true' }).flush({});
    api.runners('7', 0, 20, 'bib').subscribe();
    expectRequest('GET', '/api/v1/runners', { q: '7', page: '0', size: '20', searchBib: 'true' }).flush({});
  });

  it('selects the regulation asset by language and requests raw Markdown', async () => {
    for (const [language, url] of [[undefined, 'assets/reglement.md'], ['nl', 'assets/reglement.nl.md']] as const) {
      const regulation = firstValueFrom(api.regulation(language));
      const req = http.expectOne({ method: 'GET', url });
      expect(req.request.responseType).toBe('text');
      req.flush('# Regulation');
      await expect(regulation).resolves.toBe('# Regulation');
    }
  });

  it('returns badge data and catalogue metadata in the full HTTP response', async () => {
    const response = firstValueFrom(api.runnerAchievements(12, 7));
    const badges = [{ code: 'first-race' }];
    http.expectOne({ method: 'GET', url: base + '/api/v1/runners/12/seasons/7/achievements' })
      .flush(badges, { headers: { 'X-Total-Count': '37' } });
    const result = await response;
    expect(result.body).toEqual(badges);
    expect(result.headers.get('X-Total-Count')).toBe('37');
  });

  it('uses the Google navigation URL and propagates an unauthenticated profile response', async () => {
    expect(api.loginUrl()).toBe(base + '/oauth2/authorization/google');
    const profile = firstValueFrom(api.me());
    http.expectOne({ method: 'GET', url: base + '/api/v1/me' })
      .flush(null, { status: 401, statusText: 'Unauthorized' });
    await expect(profile).rejects.toMatchObject({ status: 401 });
  });

  interface RequestCase {
    name: string;
    call: (service: AcrhoApi) => Observable<unknown>;
    method: string;
    path: string;
    params?: Record<string, string>;
    body?: object;
  }

  const contracts: RequestCase[] = [
    { name: 'set a race status', call: api => api.updateRaceStatus(42, 'CANCELLED'),
      method: 'PUT', path: '/api/v1/admin/races/42/status', params: { status: 'CANCELLED' } },
    { name: 'restore automatic status', call: api => api.updateRaceStatus(42, 'AUTOMATIC'),
      method: 'DELETE', path: '/api/v1/admin/races/42/status' },
    { name: 'enable mail photo access', call: api => api.enableRacePhotoMailAccess(42, '7'),
      method: 'POST', path: '/api/v1/admin/races/42/photo/upload/mail-access', params: { v: '7' } },
    { name: 'select a photo file', call: api => api.selectAdminRacePhoto(42, 'race.jpg'),
      method: 'PUT', path: '/api/v1/admin/races/42/photo', body: { filename: 'race.jpg' } },
    { name: 'search Unsplash', call: api => api.adminUnsplashPhotoCandidates(42, 'race & trail'),
      method: 'GET', path: '/api/v1/admin/races/42/photo/unsplash/candidates', params: { query: 'race & trail' } },
    { name: 'select an Unsplash photo', call: api => api.selectAdminUnsplashPhoto(42, 'photo-7'),
      method: 'PUT', path: '/api/v1/admin/races/42/photo/unsplash', body: { id: 'photo-7' } },
    { name: 'send a test email', call: api => api.sendRaceResultsTest('Race results', '<p>Results</p>'),
      method: 'POST', path: '/api/v1/mail/race-results/test', body: { subject: 'Race results', html: '<p>Results</p>' } },
    { name: 'fetch import reports including reviewed issues', call: api => api.importReports(2025),
      method: 'GET', path: '/api/v1/legacy/import-reports', params: { year: '2025', includeReviewed: 'true' } },
    { name: 'review an import issue', call: api => api.reviewImportIssue(9, 'MODIFY_CATEGORY'),
      method: 'PUT', path: '/api/v1/legacy/import-reports/issues/9/review', params: { action: 'MODIFY_CATEGORY' } },
    { name: 'correct an imported club', call: api => api.correctImportClub(9, 'AC Tournai'),
      method: 'PUT', path: '/api/v1/legacy/import-reports/issues/9/club', body: { clubName: 'AC Tournai' } },
    { name: 'send a boost', call: api => api.toggleRaceBoost(42, 12, true),
      method: 'PUT', path: '/api/v1/me/race-boosts/42/12' },
    { name: 'remove a boost', call: api => api.toggleRaceBoost(42, 12, false),
      method: 'DELETE', path: '/api/v1/me/race-boosts/42/12' },
    { name: 'fetch a standing with a year', call: api => api.runnerStanding(12, 2025),
      method: 'GET', path: '/api/v1/runners/12/standing', params: { year: '2025' } },
    { name: 'fetch a standing without a year', call: api => api.runnerStanding(12),
      method: 'GET', path: '/api/v1/runners/12/standing' },
    { name: 'fetch a rank change', call: api => api.runnerRaceRankChange(12, 42, 2025),
      method: 'GET', path: '/api/v1/runners/12/races/42/rank-change', params: { year: '2025' } },
    { name: 'fetch favorite suggestions', call: api => api.favoriteSuggestions(2),
      method: 'GET', path: '/api/v1/me/favorites/suggestions', params: { page: '2' } },
    { name: 'add a favorite', call: api => api.addFavorite(12), method: 'PUT', path: '/api/v1/me/favorites/12' },
    { name: 'remove a favorite', call: api => api.removeFavorite(12), method: 'DELETE', path: '/api/v1/me/favorites/12' },
    { name: 'link a runner', call: api => api.linkRunner(12), method: 'PUT', path: '/api/v1/me/runner', body: { runnerId: 12 } },
    { name: 'unlink a runner', call: api => api.unlinkRunner(), method: 'DELETE', path: '/api/v1/me/runner' },
    { name: 'hide a profile picture', call: api => api.changePictureVisibility(false),
      method: 'PUT', path: '/api/v1/me/picture-visibility', body: { visible: false } },
    { name: 'change a profile banner', call: api => api.changeBanner('#112233'),
      method: 'PUT', path: '/api/v1/me/runner/banner', body: { color: '#112233' } },
    { name: 'log out', call: api => api.logout(), method: 'POST', path: '/logout' },
    { name: 'delete an account', call: api => api.deleteAccount(), method: 'DELETE', path: '/api/v1/me' },
  ];

  it.each(contracts)('uses the HTTP contract to $name', ({ call, method, path, params, body }) => {
    call(api).subscribe();
    const req = expectRequest(method, path, params);
    expect(req.request.body).toEqual(body ?? null);
    req.flush(null);
  });

  it('returns the status from the configured health endpoint', async () => {
    const response = firstValueFrom(api.health());
    http.expectOne({ method: 'GET', url: base + '/actuator/health' }).flush({ status: 'UP' });
    await expect(response).resolves.toEqual({ status: 'UP' });
  });

  interface ReadCase {
    name: string;
    call: (service: AcrhoApi) => Observable<unknown>;
    path: string;
    params?: Record<string, string>;
    response: object | number;
  }

  const reads: ReadCase[] = [
    { name: 'seasons', call: api => api.seasons(),
      path: '/api/v1/seasons', response: [] },
    { name: 'admin version', call: api => api.adminVersion(),
      path: '/api/v1/admin/version', response: { version: '1.0.0', commit: null } },
    { name: 'admin races', call: api => api.adminRaces(2025),
      path: '/api/v1/admin/races', params: { year: '2025' }, response: [] },
    { name: 'photo candidates', call: api => api.adminRacePhotoCandidates(42),
      path: '/api/v1/admin/races/42/photo/candidates', response: [] },
    { name: 'Google Places photo previews', call: api => api.adminGooglePlacesPhotoPreviews(42),
      path: '/api/v1/admin/races/42/photo/google-places/previews', response: [] },
    { name: 'import report seasons', call: api => api.importReportSeasons(),
      path: '/api/v1/legacy/import-reports/seasons', response: [2025] },
    { name: 'club suggestions', call: api => api.importClubSuggestions(9),
      path: '/api/v1/legacy/import-reports/issues/9/club-suggestions', response: ['AC Tournai'] },
    { name: 'current standings', call: api => api.standingsPage(2026, 'V1', true, 1, 50),
      path: '/api/v1/standings/page',
      params: { page: '1', size: '50', year: '2026', category: 'V1', includeProvisional: 'true' }, response: { year: 2025, minimumParticipations: 3, categories: [], entries: [] } },
    { name: 'favorite runners', call: api => api.favorites(),
      path: '/api/v1/me/favorites', response: [] },
    { name: 'runner suggestions', call: api => api.runnerSuggestions(),
      path: '/api/v1/me/runner-suggestions', response: [] },
    { name: 'season races', call: api => api.races(2025),
      path: '/api/v1/seasons/year/2025/races', response: [] },
    { name: 'participant count', call: api => api.participantCount(2025),
      path: '/api/v1/seasons/year/2025/participants/count', response: 0 },
    { name: 'race details', call: api => api.race(42),
      path: '/api/v1/races/42', response: { id: 42, seasonId: 7, name: 'Spring race', raceDate: '2025-05-11', routes: [] } },
    { name: 'race boosts', call: api => api.raceBoosts(42),
      path: '/api/v1/me/race-boosts/42', response: { sentTo: [], participants: [] } },
    { name: 'categories', call: api => api.categories(),
      path: '/api/v1/categories', response: [] },
    { name: 'runner details', call: api => api.runner(12),
      path: '/api/v1/runners/12', response: { id: 12, firstName: 'Jane', lastName: 'Runner' } },
    { name: 'runner rank history', call: api => api.runnerRankHistory(12, 2025),
      path: '/api/v1/runners/12/standing/history', params: { year: '2025' }, response: { closed: false, points: [] } },
    { name: 'runner seasons', call: api => api.runnerSeasons(12),
      path: '/api/v1/runners/12/seasons', response: [2025] },
    { name: 'runner VDOT', call: api => api.runnerVdot(12, 7),
      path: '/api/v1/runners/12/seasons/7/vdot', response: {
        runnerId: 12, seasonId: 7, performances: [],
        statistics: {
          bestVdot: null, averageVdot: null, firstVdot: null, lastVdot: null,
          evolution: null, raceCount: 0, validRaceCount: 0,
        },
      } },
    { name: 'runner results', call: api => api.runnerResults(12, 2025),
      path: '/api/v1/runners/12/results', params: { year: '2025' }, response: [] },
  ];

  it.each(reads)('fetches $name', async ({ call, path, params, response }) => {
    const result = firstValueFrom(call(api));
    expectRequest('GET', path, params).flush(response);
    await expect(result).resolves.toEqual(response);
  });
});
