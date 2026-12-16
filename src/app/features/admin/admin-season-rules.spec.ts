import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, expect, it } from 'vitest';
import type { SeasonRules } from '../../core/api/season-rules';
import { LanguageService } from '../../core/i18n/language.service';
import { AdminSeasonRules, ruleError } from './admin-season-rules';

const url = '/api/v1/admin/seasons/2026/rules';
const rules: SeasonRules = {
  status: 'PROVISIONAL', ageBasis: 'SEASON_YEAR', source: null,
  scoring: { minimumParticipations: 12, bestResults: 12, bonusPerRace: 1000, bonusLimit: 25 },
  bands: [
    { gender: 'M', code: 'SE', minAge: 20, maxAge: 39 },
    { gender: 'M', code: 'V1', minAge: 40, maxAge: null },
    { gender: 'F', code: 'DA', minAge: 20, maxAge: null },
  ],
};
let http: HttpTestingController;
beforeEach(() => {
  TestBed.configureTestingModule({ providers: [
    provideHttpClient(), provideHttpClientTesting(),
    { provide: LanguageService, useValue: { t: (key: string) => key } },
  ] });
  http = TestBed.inject(HttpTestingController);
});
afterEach(() => http.verify());

function setup() {
  const fixture = TestBed.createComponent(AdminSeasonRules);
  http.expectOne(r => r.url.endsWith('/api/v1/seasons')).flush([
    { year: 2025, status: 'OPEN' }, { year: 2026, status: 'CLOSED' },
  ]);
  http.expectOne(r => r.url.endsWith('/api/v1/categories')).flush(rules.bands);
  http.expectOne(r => r.url.endsWith(url)).flush({ year: 2026, version: 3, rules });
  http.expectOne(r => r.url.endsWith(url + '/history')).flush([]);
  fixture.detectChanges();
  return fixture;
}

it('validates inclusive ages per gender and open-ended intervals', () => {
  const draft = structuredClone(rules);
  expect(ruleError(draft)).toBe('');
  draft.bands[0].maxAge = 40;
  expect(ruleError(draft)).toContain('SE / V1');
  draft.bands[0].maxAge = null;
  expect(ruleError(draft)).toContain('SE / V1');
  draft.bands = [];
  expect(ruleError(draft)).toBeTruthy();
});

it('allows independent thresholds and a disabled bonus but rejects overflow', () => {
  const draft = structuredClone(rules);
  Object.assign(draft.scoring, { bestResults: 8, bonusLimit: 0 });
  expect(ruleError(draft)).toBeTruthy();
  draft.scoring.bonusPerRace = 0;
  expect(ruleError(draft)).toBe('');
  Object.assign(draft.scoring, { bonusLimit: 25, bonusPerRace: 2147483647 });
  expect(ruleError(draft)).toBeTruthy();
});

it('copies a provisional draft without saving or changing the target revision', () => {
  const editor = setup().componentInstance;
  editor.copyFrom = 2025;
  editor.copy();
  http.expectOne(r => r.url.endsWith(url) && r.params.get('copyFrom') === '2025')
    .flush({ year: 2026, version: 3, rules: { ...rules, ageBasis: 'PREVIOUS_YEAR_END' } });
  expect(editor.dirty).toBe(true);
  editor.load(editor.seasons[1]);
  expect(editor.season?.year).toBe(2026);
  editor.reset();
  expect(editor.draft).toEqual(rules);
});

it('requires preview and explicit closed season confirmation, then refreshes history', async () => {
  const fixture = setup();
  const editor = fixture.componentInstance;
  await fixture.whenStable();
  const input = fixture.nativeElement.querySelector('input[type=number]');
  input.value = '10';
  input.dispatchEvent(new Event('input'));
  editor.draft!.status = 'VERIFIED';
  editor.save();
  editor.preview();
  const preview = http.expectOne(r => r.url.endsWith(url + '/preview') && r.method === 'POST');
  expect(preview.request.body.rules.scoring.minimumParticipations).toBe(10);
  preview.flush([{ runnerId: 1234, before: null, after: { overallRank: 1, points: 9654 } }]);
  fixture.detectChanges();
  expect(fixture.nativeElement.textContent).toContain('9654 pts');
  editor.save();
  http.expectNone(r => r.method === 'PUT');
  editor.confirmed = true;
  editor.save();
  const request = http.expectOne(r => r.url.endsWith(url) && r.method === 'PUT');
  expect(request.request.body).toEqual({ version: 3, rules: editor.draft, confirmClosed: true });
  request.flush({ year: 2026, version: 4, rules: editor.draft });
  http.expectOne(r => r.url.endsWith(url + '/history')).flush([
    { version: 4, rules: editor.draft, createdAt: '2026-12-16T19:00:00Z' },
  ]);
  fixture.detectChanges();
  expect(editor.history[0].version).toBe(4);
  expect(editor.dirty).toBe(false);
  expect(editor.confirmed).toBe(false);
});

it('invalidates an empty preview after editing and restores removed bands', () => {
  const editor = setup().componentInstance;
  editor.draft!.bands.pop();
  editor.preview();
  http.expectOne(r => r.url.endsWith('/preview')).flush([]);
  editor.confirmed = true;
  editor.add('DA');
  expect(editor.impact).toBeNull();
  expect(editor.confirmed).toBe(false);
  editor.save();
  expect(editor.draft).toEqual(rules);
});

it('preserves the draft on a concurrent update without retrying the write', () => {
  const editor = setup().componentInstance;
  editor.draft!.status = 'NO_STANDINGS';
  editor.preview();
  http.expectOne(r => r.url.endsWith('/preview')).flush([]);
  editor.confirmed = true;
  editor.save();
  http.expectOne(r => r.method === 'PUT').flush({}, { status: 409, statusText: 'Conflict' });
  expect(editor.error()).toContain('changé');
  expect(editor.dirty).toBe(true);
  expect(editor.impact).toBeNull();
});
