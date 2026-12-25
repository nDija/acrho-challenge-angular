import type { ClubProfilePreview, ClubProfile, ClubDirectory, ClubPreview, ClubRequest } from './clubs';
import type { AgeBand, AnomalyReview, RuleChange, RuleHistory, RuleImpact, RuleRevision, SeasonAnalysis } from './season-rules';
import type { EditableRunner, RunnerEdit } from './runner-edit';
import type { ImportChoice, ImportPreview, ImportPublished } from './result-import';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { finalize, map, Observable, shareReplay } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface StatisticsCount { label: string | null; count: number; }
export interface ApiKeyCreated { id: number; label: string | null; apiKey: string; createdAt: string; expiresAt: string | null; }
export interface ApiKeyDto { id: number; label: string | null; createdAt: string; lastUsedAt: string | null; expiresAt: string | null; revokedAt: string | null; }
export type RunnerSearchMode = 'name' | 'club' | 'bib';
export interface SeasonStatistics {
  bySeason: StatisticsCount[];
  byRace: StatisticsCount[];
  byCategory: StatisticsCount[];
  byRaceCount: StatisticsCount[];
}

export interface Season { id: number; year: number; status?: 'OPEN' | 'CLOSED' | 'DRAFT'; }
export type SeasonAction = 'close' | 'reopen' | 'recalculate';
export interface SeasonReport {
  year: number;
  status: 'OPEN' | 'CLOSED';
  ranked: number;
  awarded: number;
  removed: number;
}
export interface Race { id: number; totalDistanceM?: number | null; seasonId: number; name: string; raceDate: string; city?: string; coefficient?: number; status?: string; participantCount?: number | null; }
export interface RouteInfo { id: number; label: string; distanceM?: number; startTime?: string | null; type?: string; challenge?: boolean; openRunnerUrl?: string | null; }
export interface CalendarRoute {
  label: string;
  distanceM: number;
  startTime: string | null;
  type: 'RUN' | 'WALK' | 'OTHER';
  challenge: boolean;
  openRunnerUrl?: string;
}
export interface RacePracticalInfo { details?: Record<string, unknown>; sourceUrl?: string | null; }
export interface RacePhoto {
  mobileUrl?: string | null;
  url: string;
  sourceUrl: string;
  author: string;
  license: string;
  licenseUrl: string | null;
  authorUrl?: string | null;
  uploaded?: boolean;
}
export interface RacePhotoCandidate {
  filename: string;
  photo: RacePhoto;
}
export interface UnsplashPhotoCandidate {
  id: string;
  photo: RacePhoto;
}
export interface GooglePlacesPhotoPreview {
  url: string;
  sourceUrl: string | null;
  authors: { name: string; url: string | null }[];
}
export interface RaceDetail extends Race { photo?: RacePhoto | null; organizer?: string; routes: RouteInfo[]; practicalInfo?: RacePracticalInfo | null; }
export interface Runner { id: number; firstName: string; lastName: string; gender?: string; clubId?: number | null; club?: string; category?: string | null; categoryYear?: number | null; pictureUrl?: string | null; bannerColor?: string; }
export interface Me { showPicture?: boolean; id: number; email: string; displayName?: string; role: 'USER' | 'ADMIN'; pictureUrl?: string | null; createdAt?: string | null; runnerId?: number | null; linkStatus?: 'NONE' | 'PENDING' | 'CONFIRMED'; }
export interface AdminRunner { id: number; firstName: string; lastName: string; club: string | null; bib: number | null; anonymized: boolean; }
export interface AdminRunnerPage { content: AdminRunner[]; page: number; size: number; totalElements: number; totalPages: number; }
export type RaceStatus = 'PLANNED' | 'RESULTS_RECEIVED' | 'PUBLISHED' | 'CANCELLED';

export interface AdminLinkRequest { userId: number; email: string; displayName: string | null; runnerId: number; runnerName: string; }
export interface AdminRace {
  calendarNotes?: string | null;
  id: number;
  name: string;
  raceDate: string;
  city: string | null;
  status: RaceStatus;
  statusManuallySet: boolean;
}

export interface ImportReport {
  id: number;
  createdAt: string;
  source: 'SCHEDULED' | 'MANUAL';
  legacyRunId: number;
  runName: string | null;
  runDate: string | null;
  status: 'IMPORTED' | 'FAILED';
  error: string | null;
  issues: { id: number; runnerId?: number | null; code: string; message: string; reviewed: boolean; canModifyGender: boolean;
    proposedCategory: string | null; canCorrectClub: boolean; originalBib: number | null; proposedBib: number | null }[];
}

export interface RaceBoostState {
  sentTo: number[];
  participants: { runnerId: number; received: number }[];
}

export interface Category { id: number; code: string; label: string; }
export interface Result { overallRank?: number; categoryRank?: number; bibNumber?: number; raceBibNumber?: number | null; runner: Runner; category?: string | null; timeMs?: number | null; time?: string; status?: string; points?: number | null; }
export interface RunnerResult { raceId: number; raceName: string; raceDate: string; city?: string; routeId: number; routeLabel: string; distanceM?: number; boostsReceived?: number; boostedByViewer?: boolean; result: Result; }
export interface VdotPerformance {
  raceId: number;
  raceName: string;
  date: string;
  distanceMeters: number;
  durationSeconds: number | null;
  vdot: number | null;
  reliability: 'STANDARD' | 'ESTIMATED';
  warnings: string[];
}

export interface RunnerRankPoint {
  date: string;
  races: string;
  rank: number;
  points: number;
  provisional: boolean;
  participated: boolean;
}

export interface RunnerRankHistory {
  closed: boolean;
  points: RunnerRankPoint[];
}

export interface RunnerAchievement {
  code: string;
  group: 'PARTICIPATION' | 'SPEED' | 'CATEGORY' | 'RACE' | 'SEASON' | 'DISTANCE' | 'CLUB' | 'BOOST' | 'HIDDEN';
  title: string;
  description: string;
  condition: string;
  image: string;
  unlocked: boolean;
  unlockedAt?: string | null;
  earnedAtRaceId?: number | null;
  progress: number;
  target: number;
}

export interface RunnerVdot {
  firstCalendarRaceDate?: string | null;
  runnerId: number;
  seasonId: number;
  statistics: {
    bestVdot: number | null;
    averageVdot: number | null;
    firstVdot: number | null;
    lastVdot: number | null;
    evolution: number | null;
    raceCount: number;
    validRaceCount: number;
  };
  performances: VdotPerformance[];
}

export interface Page<T> { content: T[]; page: number; size: number; total: number; }

export interface StandingEntry {
  runnerId: number;
  pictureUrl?: string | null;
  firstName: string;
  lastName: string;
  category: string | null;
  score: { participations: number; resultPoints: number; bonusPoints: number };
}

export interface SeasonStandings {
  year: number;
  minimumParticipations: number;
  categories: Category[];
  entries: { entry: StandingEntry; rank: number | null }[];
  page: number;
  size: number;
  total: number;
}

export interface RunnerStanding {
  year: number;
  placement: {
    category: string | null;
    overallRank: number | null;
    categoryRank: number | null;
    points: number;
    participations?: number;
    provisional: boolean;
  } | null;
}

@Injectable({ providedIn: 'root' })
export class AcrhoApi {
  private readonly http = inject(HttpClient);
  private apiUrl(path: string) { return `${environment.apiBaseUrl}${path}`; }

  routeClubs(id: number) {
    return this.http.get<{id: number; name: string}[]>(this.apiUrl(`/api/v1/routes/${id}/clubs`));
  }
  // A runner's race history can request the same profile many times in one render.
  private readonly pendingProfiles = new Map<number, Observable<ClubProfile | null>>();
  clubProfile(id: number) {
    const pending = this.pendingProfiles.get(id);
    if (pending) return pending;
    const request = this.http.get<ClubProfile | null>(this.apiUrl(`/api/v1/clubs/${id}/profile`)).pipe(
      finalize(() => this.pendingProfiles.delete(id)),
      shareReplay({bufferSize: 1, refCount: true}),
    );
    this.pendingProfiles.set(id, request);
    return request;
  }
  previewClubProfile(id: number, name: string, website: string, facebook: string, ai: boolean) {
    return this.http.post<ClubProfilePreview>(this.apiUrl(`/api/v1/admin/clubs/${id}/profile/preview`),
      {name, website, ai, ...(facebook ? {facebook} : {})});
  }
  editClubProfile(id: number) {
    return this.http.get<ClubProfile>(this.apiUrl(`/api/v1/admin/clubs/${id}/profile`));
  }
  saveClubProfile(id: number, profile: ClubProfile) {
    return this.http.put<void>(this.apiUrl(`/api/v1/admin/clubs/${id}/profile`), profile);
  }
  clubs(year?: number) {
    return this.http.get<ClubDirectory>(this.apiUrl('/api/v1/admin/clubs'), {params: year ? {year} : {}});
  }
  previewClubs(request: ClubRequest) {
    return this.http.post<ClubPreview>(this.apiUrl('/api/v1/admin/clubs/preview'), request);
  }
  changeClub(request: ClubRequest) {
    return this.http.post<void>(this.apiUrl('/api/v1/admin/clubs'), request);
  }
  health() { return this.http.get<{ status: string }>(this.apiUrl('/actuator/health')); }
  seasons() { return this.http.get<Season[]>(this.apiUrl('/api/v1/seasons')); }

  acceptAnomaly(year: number, runnerId: number, fingerprint: string, comment: string) {
    return this.http.post<AnomalyReview>(
      this.apiUrl(`/api/v1/admin/seasons/${year}/anomalies/${runnerId}/accept`), { fingerprint, comment });
  }

  seasonAnomalies(year: number) {
    return this.http.get<SeasonAnalysis>(this.apiUrl(`/api/v1/admin/seasons/${year}/anomalies`));
  }

  private rulesUrl(year: number) {
    return this.apiUrl(`/api/v1/admin/seasons/${year}/rules`);
  }

  seasonRules(year: number, copyFrom?: number) {
    return this.http.get<RuleRevision>(this.rulesUrl(year), {
      params: copyFrom == null ? {} : { copyFrom },
    });
  }

  rulesHistory(year: number) {
    return this.http.get<RuleHistory[]>(this.rulesUrl(year) + '/history');
  }

  previewRules(year: number, change: RuleChange) {
    return this.http.post<RuleImpact[]>(this.rulesUrl(year) + '/preview', change);
  }

  saveRules(year: number, change: RuleChange) {
    return this.http.put<RuleRevision>(this.rulesUrl(year), change);
  }

  updateSeason(year: number, action: SeasonAction) {
    return this.http.post<SeasonReport>(this.apiUrl(`/api/v1/admin/seasons/${year}/${action}`), {});
  }

  saveCalendarRace(year: number, race: Pick<AdminRace, 'name' | 'raceDate' | 'city' | 'calendarNotes'>, id?: number) {
    const options = { params: { year } };
    if (id === undefined) {
      return this.http.post<AdminRace>(this.apiUrl('/api/v1/admin/races/calendar'), race, options);
    }
    return this.http.put<AdminRace>(this.apiUrl(`/api/v1/admin/races/${id}/calendar`), race, options);
  }

  previewResults(routeId: number, filename: string, json: string) {
    return this.http.post<ImportPreview>(this.apiUrl(`/api/v1/admin/routes/${routeId}/result-imports`), json,
      { params: { filename }, headers: { 'Content-Type': 'application/json' } });
  }

  resumeResults(id: number) {
    return this.http.get<ImportPreview>(this.apiUrl(`/api/v1/admin/result-imports/${id}`));
  }

  publishResults(id: number, revision: string, choices: ImportChoice[]) {
    return this.http.post<ImportPublished>(this.apiUrl(`/api/v1/admin/result-imports/${id}/publish`),
      { revision, choices });
  }

  deletableRoutes(raceId: number) {
    return this.http.get<number[]>(this.apiUrl(`/api/v1/admin/races/${raceId}/routes/deletable`));
  }

  deleteCalendarRoute(raceId: number, routeId: number) {
    return this.http.delete<void>(this.apiUrl(`/api/v1/admin/races/${raceId}/routes/${routeId}`));
  }

  saveCalendarRoute(raceId: number, route: CalendarRoute, id?: number) {
    const url = this.apiUrl(`/api/v1/admin/races/${raceId}/routes`);
    return id === undefined ? this.http.post<RouteInfo>(url, route) : this.http.put<RouteInfo>(`${url}/${id}`, route);
  }

  updateRacePracticalInfo(raceId: number, changes: Record<string, string>) {
    return this.http.patch<void>(this.apiUrl(`/api/v1/admin/races/${raceId}/practical-info`), changes);
  }
  adminVersion() {
    return this.http.get<{ version: string | null; commit: string | null }>(this.apiUrl('/api/v1/admin/version'));
  }

  adminLinkRequests() {
    return this.http.get<AdminLinkRequest[]>(this.apiUrl('/api/v1/admin/link-requests'));
  }

  confirmLinkRequest(runnerId: number) {
    return this.http.post<void>(this.apiUrl(`/api/v1/admin/link-requests/${runnerId}/confirm`), null);
  }

  rejectLinkRequest(runnerId: number) {
    return this.http.post<void>(this.apiUrl(`/api/v1/admin/link-requests/${runnerId}/reject`), null);
  }

  adminRaces(year: number) {
    return this.http.get<AdminRace[]>(this.apiUrl('/api/v1/admin/races'), { params: { year } });
  }

  private resolvePhotoUrl(photo: RacePhoto | null): RacePhoto | null {
    return photo?.uploaded ? this.resolveUploadedPhotoUrl(photo) : photo;
  }

  enableRacePhotoMailAccess(id: number, version: string) {
    return this.http.post<void>(this.apiUrl(`/api/v1/admin/races/${id}/photo/upload/mail-access`), null, {
      params: { v: version },
    });
  }

  uploadAdminRacePhoto(id: number, file: File, author: string) {
    const body = new FormData();
    body.set('file', file);
    body.set('author', author);
    return this.http.post<RacePhoto>(this.apiUrl(`/api/v1/admin/races/${id}/photo/upload`), body)
      .pipe(map(photo => this.resolveUploadedPhotoUrl(photo)));
  }

  private resolveUploadedPhotoUrl(photo: RacePhoto): RacePhoto {
    return { ...photo, url: this.apiUrl(photo.url), sourceUrl: this.apiUrl(photo.sourceUrl) };
  }

  findOrDiscoverAdminRacePhoto(id: number) {
    return this.http.post<RacePhoto | null>(this.apiUrl(`/api/v1/admin/races/${id}/photo`), null)
      .pipe(map(photo => this.resolvePhotoUrl(photo)));
  }

  adminRacePhotoCandidates(id: number) {
    return this.http.get<RacePhotoCandidate[]>(this.apiUrl(`/api/v1/admin/races/${id}/photo/candidates`));
  }

  selectAdminRacePhoto(id: number, filename: string) {
    return this.http.put<RacePhoto>(this.apiUrl(`/api/v1/admin/races/${id}/photo`), { filename });
  }

  adminUnsplashPhotoCandidates(id: number, query: string) {
    return this.http.get<UnsplashPhotoCandidate[]>(
      this.apiUrl(`/api/v1/admin/races/${id}/photo/unsplash/candidates`), { params: { query } },
    );
  }

  selectAdminUnsplashPhoto(id: number, photoId: string) {
    return this.http.put<RacePhoto>(this.apiUrl(`/api/v1/admin/races/${id}/photo/unsplash`), { id: photoId });
  }

  adminGooglePlacesPhotoPreviews(id: number) {
    return this.http.get<GooglePlacesPhotoPreview[]>(this.apiUrl(`/api/v1/admin/races/${id}/photo/google-places/previews`));
  }

  sendRaceResultsTest(subject: string, html: string) {
    return this.http.post<void>(this.apiUrl('/api/v1/mail/race-results/test'), { subject, html });
  }

  updateRaceStatus(id: number, status: RaceStatus | 'AUTOMATIC') {
    const url = this.apiUrl(`/api/v1/admin/races/${id}/status`);
    return status === 'AUTOMATIC' ? this.http.delete<AdminRace>(url) :
      this.http.put<AdminRace>(url, null, { params: { status } });
  }

  importReportSeasons() {
    return this.http.get<number[]>(this.apiUrl('/api/v1/legacy/import-reports/seasons'));
  }

  reviewImportIssue(id: number, action: 'MODIFY' | 'MODIFY_CATEGORY' | 'REVIEW' | 'KEEP_BIB' | 'MODIFY_BIB') {
    return this.http.put<void>(this.apiUrl('/api/v1/legacy/import-reports/issues/' + id + '/review'), null, { params: { action } });
  }
  importClubSuggestions(issueId: number) {
    return this.http.get<string[]>(this.apiUrl(`/api/v1/legacy/import-reports/issues/${issueId}/club-suggestions`));
  }
  correctImportClub(issueId: number, clubName: string) {
    return this.http.put<void>(this.apiUrl(`/api/v1/legacy/import-reports/issues/${issueId}/club`), { clubName });
  }
  importReports(year: number) {
    return this.http.get<ImportReport[]>(this.apiUrl('/api/v1/legacy/import-reports'), { params: { year, includeReviewed: true } });
  }

  standingsPage(year?: number, category = '', includeProvisional = false, page = 0, size = 20) {
    let params = new HttpParams().set('page', page).set('size', size);
    if (year) params = params.set('year', year);
    if (category) params = params.set('category', category);
    if (includeProvisional) params = params.set('includeProvisional', true);
    return this.http.get<SeasonStandings>(this.apiUrl('/api/v1/standings/page'), { params });
  }
  /** The signed-in person; answers 401 when nobody is signed in. */
  me() { return this.http.get<Me>(this.apiUrl('/api/v1/me')); }
  /** Sign-in is a full-page navigation to the API, which sends the browser to Google and back to the site. */
  loginUrl() { return this.apiUrl('/oauth2/authorization/google'); }
  /** The X-XSRF-TOKEN header is added by Angular from the XSRF-TOKEN cookie (same origin). */
  favorites() { return this.http.get<Runner[]>(this.apiUrl('/api/v1/me/favorites')); }
  favoriteSuggestions(page: number) {
    return this.http.get<Page<Runner>>(this.apiUrl('/api/v1/me/favorites/suggestions'), { params: { page } });
  }
  addFavorite(id: number) { return this.http.put<void>(this.apiUrl(`/api/v1/me/favorites/${id}`), null); }
  removeFavorite(id: number) { return this.http.delete<void>(this.apiUrl(`/api/v1/me/favorites/${id}`)); }
  changeBanner(color: string) { return this.http.put<void>(this.apiUrl('/api/v1/me/runner/banner'), { color }); }
  changePictureVisibility(visible: boolean) { return this.http.put<void>(this.apiUrl('/api/v1/me/picture-visibility'), { visible }); }
  runnerSuggestions() { return this.http.get<Runner[]>(this.apiUrl('/api/v1/me/runner-suggestions')); }
  linkRunner(runnerId: number) { return this.http.put<void>(this.apiUrl('/api/v1/me/runner'), { runnerId }); }
  unlinkRunner() { return this.http.delete<void>(this.apiUrl('/api/v1/me/runner')); }
  deleteAccount() { return this.http.delete<void>(this.apiUrl('/api/v1/me')); }
  apiKeys() { return this.http.get<ApiKeyDto[]>(this.apiUrl('/api/v1/me/api-keys')); }
  createApiKey(label?: string) { return this.http.post<ApiKeyCreated>(this.apiUrl('/api/v1/me/api-keys'), label ? { label } : {}); }
  revokeApiKey(id: number) { return this.http.delete<void>(this.apiUrl(`/api/v1/me/api-keys/${id}`)); }
  logout() { return this.http.post(this.apiUrl('/logout'), null); }
  regulation(language = 'fr') { return this.http.get(`assets/reglement${language === 'fr' ? '' : '.' + language}.md`, { responseType: 'text' }); }
  seasonStatistics(year: number) {
    return this.http.get<SeasonStatistics>(this.apiUrl(`/api/v1/seasons/year/${year}/statistics`));
  }

  races(year: number) { return this.http.get<Race[]>(this.apiUrl(`/api/v1/seasons/year/${year}/races`)); }
  participantCount(year: number) {
    return this.http.get<number>(this.apiUrl(`/api/v1/seasons/year/${year}/participants/count`));
  }
  racePhoto(id: number) {
    return this.http.get<RacePhoto | null>(this.apiUrl(`/api/v1/races/${id}/photo`))
      .pipe(map(photo => this.resolvePhotoUrl(photo)));
  }
  race(id: number) { return this.http.get<RaceDetail>(this.apiUrl(`/api/v1/races/${id}`)); }
  raceBoosts(raceId: number) {
    return this.http.get<RaceBoostState>(this.apiUrl(`/api/v1/me/race-boosts/${raceId}`));
  }
  toggleRaceBoost(raceId: number, runnerId: number, send: boolean) {
    const url = this.apiUrl(`/api/v1/me/race-boosts/${raceId}/${runnerId}`);
    return send ? this.http.put<RaceBoostState>(url, null) : this.http.delete<RaceBoostState>(url);
  }
  categories() { return this.http.get<(Category & AgeBand)[]>(this.apiUrl('/api/v1/categories')); }
  results(routeId: number, page = 0, size = 20, q = '', category = '', gender = ''): Observable<Page<Result>> {
    let params = new HttpParams().set('page', page).set('size', size).set('sort', 'overallRank,asc');
    if (q) params = params.set('q', q);
    if (category) params = params.set('category', category);
    if (gender) params = params.set('gender', gender);
    return this.http.get<Page<Result>>(this.apiUrl(`/api/v1/routes/${routeId}/results`), { params });
  }
  editableRunner(id: number) {
    return this.http.get<EditableRunner>(this.apiUrl(`/api/v1/admin/runners/${id}`));
  }
  updateRunner(id: number, edit: RunnerEdit) {
    return this.http.put<void>(this.apiUrl(`/api/v1/admin/runners/${id}`), edit);
  }
  adminRunners(page: number, size: number, q: string, anonymized: boolean | null) {
    let params = new HttpParams().set('page', page).set('size', size);
    if (q) params = params.set('q', q);
    if (anonymized != null) params = params.set('anonymized', anonymized);
    return this.http.get<AdminRunnerPage>(this.apiUrl('/api/v1/admin/runners'), { params });
  }
  setRunnerAnonymization(id: number, anonymized: boolean) {
    return this.http.patch<void>(this.apiUrl(`/api/v1/admin/runners/${id}/anonymization`), { anonymized });
  }
  runner(id: number) { return this.http.get<Runner>(this.apiUrl(`/api/v1/runners/${id}`)); }
  runnerStanding(id: number, year?: number) {
    return this.http.get<RunnerStanding>(this.apiUrl(`/api/v1/runners/${id}/standing`), { params: year == null ? {} : { year } });
  }
  runnerRankHistory(id: number, year: number) {
    return this.http.get<RunnerRankHistory>(this.apiUrl(`/api/v1/runners/${id}/standing/history`), { params: { year } });
  }
  runnerSeasons(id: number) { return this.http.get<number[]>(this.apiUrl(`/api/v1/runners/${id}/seasons`)); }
  runnerRaceRankChange(id: number, raceId: number, year: number) {
    return this.http.get<{ before: number | null; after: number | null; current?: number | null; latestRaceDay?: boolean }>(
      this.apiUrl(`/api/v1/runners/${id}/races/${raceId}/rank-change`), { params: { year } });
  }

  runnerAchievements(id: number, seasonId: number) {
    return this.http.get<RunnerAchievement[]>(this.apiUrl(`/api/v1/runners/${id}/seasons/${seasonId}/achievements`), { observe: 'response' });
  }
  runnerVdot(id: number, seasonId: number) {
    return this.http.get<RunnerVdot>(this.apiUrl(`/api/v1/runners/${id}/seasons/${seasonId}/vdot`));
  }
  runnerResults(id: number, year: number) {
    return this.http.get<RunnerResult[]>(this.apiUrl(`/api/v1/runners/${id}/results`), { params: { year } });
  }
  runners(q: string, page = 0, size = 20, mode: RunnerSearchMode = 'name') {
    const params = { q, page, size, ...(mode === 'club' ? { includeClub: true } : {}),
      ...(mode === 'bib' ? { searchBib: true } : {}) };
    return this.http.get<Page<Runner>>(this.apiUrl('/api/v1/runners'), { params });
  }
}



