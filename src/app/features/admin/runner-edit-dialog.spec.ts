import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';
import { beforeEach, expect, it, vi } from 'vitest';
import { AcrhoApi } from '../../core/api/acrho-api.service';
import { LanguageService } from '../../core/i18n/language.service';
import { RunnerEditDialog } from './runner-edit-dialog';

const bands = [{ code: 'SE', gender: 'M', minAge: 20, maxAge: 39 }, { code: 'V1', gender: 'M', minAge: 40, maxAge: 49 }];
const verified = () => ({ rules: { status: 'VERIFIED', ageBasis: 'SEASON_YEAR', bands } });
const updateRunner = vi.fn(() => of(undefined));

beforeEach(() => {
  updateRunner.mockClear();
  TestBed.configureTestingModule({ providers: [
    { provide: MAT_DIALOG_DATA, useValue: { id: 8, year: 2026 } },
    { provide: MatDialogRef, useValue: { close: vi.fn() } },
    { provide: LanguageService, useValue: { t: (key: string) => key } },
    { provide: AcrhoApi, useValue: { updateRunner, editableRunner: () => of({
      revision: 'abc', identity: { firstName: 'Alex', lastName: 'Test', gender: 'M', birthYear: 1956 },
      seasons: [{ year: 2026, club: null, bib: 42 }, { year: 2025, club: null, bib: 43 }],
      bands, seasonRules: { 2025: verified(), 2026: verified() },
      results: [{ id: 2, year: 2026, category: 'V4', race: 'Test', distance: 3800 },
        { id: 3, closed: true, year: 2025, category: 'V3' }, { id: 4, year: 2026, category: 'V1' }],
    }) } },
  ] });
});

it('sends only edited race clubs and keeps the season registration', async () => {
  const fixture = TestBed.createComponent(RunnerEditDialog);
  fixture.detectChanges();
  await fixture.whenStable();
  const fields = fixture.nativeElement.querySelectorAll('.club-row input');
  expect(fields.length).toBe(2);
  fields[0].value = 'AS Velaines';
  fields[0].dispatchEvent(new Event('input'));
  fixture.componentInstance.save();
  expect(updateRunner).toHaveBeenCalledWith(8, expect.objectContaining({
    season: expect.objectContaining({ club: null }), raceClubs: [{ resultId: 2, club: 'AS Velaines' }],
  }));
});

it.each([true, false])('only submits explicitly selected categories (%s)', async checked => {
  const fixture = TestBed.createComponent(RunnerEditDialog);
  fixture.detectChanges();
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const year = el.querySelector<HTMLInputElement>('[name=birthYear]')!;
  year.value = '1986';
  year.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  const scope = el.querySelector<HTMLSelectElement>('[name=scope]')!;
  scope.value = 'MANUAL';
  scope.dispatchEvent(new Event('change'));
  fixture.detectChanges();
  const boxes = el.querySelectorAll<HTMLInputElement>('[type=checkbox]');
  expect(boxes.length).toBe(1);
  expect(boxes[0].checked).toBe(false);
  if (checked) boxes[0].click();
  fixture.componentInstance.save();
  expect(updateRunner).toHaveBeenCalledWith(8, expect.objectContaining({
    corrections: checked ? [2] : [], identity: expect.objectContaining({ birthYear: 1986 }),
  }));
});

it('previews each season and requires consent before changing closed seasons', () => {
  const dialog = TestBed.createComponent(RunnerEditDialog).componentInstance;
  dialog.profile()!.identity.birthYear = 1986;
  expect(dialog.selected.size).toBe(0);
  dialog.chooseScope('SEASON');
  expect([...dialog.selected]).toEqual([2]);
  dialog.chooseScope('CAREER');
  expect(dialog.preview.map(row => [row.year, row.previous, row.target, row.count]))
    .toEqual([[2026, 'V4', 'V1', 1], [2025, 'V3', 'SE', 1]]);
  dialog.save();
  expect(updateRunner).not.toHaveBeenCalled();
  dialog.confirmClosed = true;
  dialog.save();
  expect(updateRunner).toHaveBeenCalledWith(8, expect.objectContaining({
    corrections: [2, 3], scope: 'CAREER', confirmClosed: true,
  }));
});

it('clears the preview and confirmation when identity changes', async () => {
  const fixture = TestBed.createComponent(RunnerEditDialog);
  fixture.detectChanges();
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const year = el.querySelector<HTMLInputElement>('[name=birthYear]')!;
  year.value = '1986';
  year.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  const scope = el.querySelector<HTMLSelectElement>('[name=scope]')!;
  scope.value = 'CAREER';
  scope.dispatchEvent(new Event('change'));
  fixture.detectChanges();
  await fixture.whenStable();
  expect(el.querySelectorAll('.summary-row').length).toBe(2);
  const submit = el.querySelector<HTMLButtonElement>('[type=submit]')!;
  expect(submit.disabled).toBe(true);
  el.querySelector<HTMLInputElement>('[name=confirmClosed]')!.click();
  fixture.detectChanges();
  expect(submit.disabled).toBe(false);
  year.value = '1987';
  year.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  expect(fixture.componentInstance.confirmClosed).toBe(false);
  expect(fixture.componentInstance.scope).toBe('PROFILE');
  expect(fixture.componentInstance.selected.size).toBe(0);
});

it('uses the previous year when configured and skips unverified years only in bulk mode', () => {
  const dialog = TestBed.createComponent(RunnerEditDialog).componentInstance;
  const profile = dialog.profile()!;
  profile.identity.birthYear = 1986;
  profile.seasonRules[2026].rules.ageBasis = 'PREVIOUS_YEAR_END';
  profile.seasonRules[2025].rules.status = 'UNKNOWN';
  dialog.chooseScope('CAREER');
  expect(dialog.category).toBe('SE');
  expect([...dialog.selected]).toEqual([2, 4]);
  expect([...dialog.excludedYears]).toEqual([2025]);
  dialog.selectYear(2025);
  dialog.chooseScope('MANUAL');
  dialog.toggle(3, true);
  expect([...dialog.selected]).toEqual([3]);
  expect(dialog.needsConfirmation).toBe(true);
});
