import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ImportPreview } from '../../core/api/result-import';
import { ResultImportDialog } from './result-import-dialog';

const candidate = {
  id: 21, identity: { firstName: 'Alex', lastName: 'Martin', gender: 'M', birthYear: 1985, legacyId: 99 },
  history: [{ year: 2026, category: 'V1', club: 'Club A' }],
};
const draft: ImportPreview = {
  revision: 'v1', importId: 12, routeId: 42, challenge: false,
  payload: { results: ['Alex', 'Sam', 'Lou'].map((firstName, i) => ({
    firstName, lastName: 'Martin', rank: i + 1, category: 'SE', time: '00:17:53', bib: 4001 + i,
  })) },
  decisions: [
    { status: 'REVIEW', candidates: [candidate], reasons: ['CATEGORY_CONFLICT'] },
    { status: 'AUTO', candidates: [{ ...candidate, id: 22 }], reasons: [] },
    { status: 'UNKNOWN', candidates: [], reasons: [] },
  ],
};

function render() {
  const close = vi.fn();
  TestBed.configureTestingModule({ providers: [
    provideHttpClient(), provideHttpClientTesting(),
    { provide: MAT_DIALOG_DATA, useValue: { race: 'Berlière', year: 2026, route: { id: 42, label: 'Petite distance', distanceM: 3800 } } },
    { provide: MatDialogRef, useValue: { close } },
  ] });
  const fixture = TestBed.createComponent(ResultImportDialog);
  const component = fixture.componentInstance;
  const host: HTMLElement = fixture.nativeElement;
  const http = TestBed.inject(HttpTestingController);
  const request = (path: string) => http.expectOne(req => req.url.endsWith('/api/v1/admin/' + path));
  const click = (label: string) => {
    fixture.detectChanges();
    const button = Array.from(host.querySelectorAll('button')).find(b => b.textContent.trim().startsWith(label));
    expect(button?.disabled).toBe(false);
    button!.click();
  };
  fixture.detectChanges();
  return { component, fixture, host, close, request, click };
}

describe('JSON result import', () => {
  afterEach(() => {
    localStorage.removeItem('result-import:42');
    TestBed.inject(HttpTestingController).verify();
  });

  it('previews raw JSON, compares identities and posts only explicit choices after confirmation', async () => {
    const { component, fixture, host, request, click, close } = render();
    const json = JSON.stringify(draft.payload);
    await component.upload({ name: 'course.json', text: async () => json } as File);
    const upload = request('routes/42/result-imports');
    expect(upload.request.params.get('filename')).toBe('course.json');
    expect(upload.request.body).toBe(json);
    expect(upload.request.headers.get('Content-Type')).toBe('application/json');
    upload.flush(draft);
    fixture.detectChanges();
    for (const value of ['Catégorie différente', 'Club A', '1985', '4001', 'V1']) expect(host.textContent).toContain(value);
    expect(host.querySelector<HTMLButtonElement>('mat-dialog-actions button:last-child')?.disabled).toBe(true);
    click('Utiliser cette fiche');
    expect(component.newCount()).toBe(1);
    click('Publier');
    click('Confirmer la publication');
    const publish = request('result-imports/12/publish');
    expect(publish.request.body).toEqual({ revision: 'v1', choices: [{ rank: 1, runnerId: 21 }] });
    const result = { importId: 12, results: 3, newRunners: 1 };
    publish.flush(result);
    expect(close).toHaveBeenCalledWith(result);
  });

  it('blocks duplicate assignments including automatic matches and refreshes stale decisions', () => {
    const { component, request, close } = render();
    component.resume(12);
    request('result-imports/12').flush(draft);
    component.choose(1, { ...candidate.identity, id: 22 });
    expect(component.pending()).toBe(2);
    component.confirming.set(true);
    component.publish();
    component.choose(1, 'local');
    expect(component.pending()).toBe(0);
    component.publish();
    const publish = request('result-imports/12/publish');
    expect(publish.request.body.choices).toEqual([{ rank: 1, createLocal: true }]);
    publish.flush({}, { status: 409, statusText: 'Conflict' });
    expect(close).not.toHaveBeenCalled();
    expect(component.error()).toContain('Conflit');
    component.resume(12);
    request('result-imports/12').flush({ ...draft, revision: 'v2' });
    expect(component.pending()).toBe(1);
    expect(component.confirming()).toBe(false);
  });

  it('distinguishes the calculated race category from the last recorded season', () => {
    const { component, fixture, host, request } = render();
    component.resume(12);
    request('result-imports/12').flush({
      ...draft, payload: { results: [{ ...draft.payload.results[0], category: 'V3' }] },
      decisions: [{ status: 'AUTO', reasons: [], candidates: [{
        ...candidate, identity: { ...candidate.identity, birthYear: 1963 }, calculatedCategory: 'V3',
        history: [{ year: 2017, category: 'V2', club: null }],
      }] }],
    });
    fixture.detectChanges();
    expect(host.textContent).toContain('Catégorie du JSON · V3');
    expect(host.textContent).toContain('Catégorie calculée (2026) · V3');
    expect(host.textContent).toContain('Dernière catégorie connue (2017) · V2');
    expect(component.pending()).toBe(0);
  });

  it('sorts before pagination and preselects only reliable matches without changing race ranks', () => {
    const { component, fixture, host, request } = render();
    component.resume(12);
    const results = Array.from({ length: 12 }, (_, i) => ({ ...draft.payload.results[0], rank: i + 1 }));
    const decisions = results.map(row => draft.decisions[row.rank === 12 ? 0 : row.rank === 11 ? 1 : 2]);
    request('result-imports/12').flush({ ...draft, payload: { results }, decisions });
    fixture.detectChanges();
    const ranks = () => component.visible().map(row => row.source.rank);
    expect(ranks()).toEqual([12, 11, 1, 2, 3, 4, 5, 6, 7, 8]);
    const cards = host.querySelectorAll('article');
    expect(cards[0].querySelector('.chosen')).toBeNull();
    expect(cards[1].querySelector('.chosen')?.textContent).toContain('Fiche sélectionnée');
    expect(component.selections().size).toBe(0);
    component.choose(12, { id: 21, ...candidate.identity });
    expect(ranks().slice(0, 3)).toEqual([11, 12, 1]);
    component.choose(1, { id: 22, ...candidate.identity });
    expect(ranks().slice(0, 3)).toEqual([1, 11, 12]);
    expect(component.pending()).toBe(2);
    expect(component.preview()?.payload.results[0].rank).toBe(1);
  });

  it('rejects invalid files and drafts from another route', async () => {
    const { component, request } = render();
    await component.upload({ text: async () => 'invalid' } as File);
    expect(component.error()).toContain('JSON');
    component.resume(12);
    request('result-imports/12').flush({ ...draft, routeId: 99 });
    expect(component.preview()).toBeNull();
    expect(component.error()).toContain('autre parcours');
  });
});
