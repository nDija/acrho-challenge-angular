import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';
import { beforeEach, expect, it, vi } from 'vitest';
import { AcrhoApi } from '../../core/api/acrho-api.service';
import { LanguageService } from '../../core/i18n/language.service';
import { RunnerEditDialog } from './runner-edit-dialog';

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
      bands: [{ code: 'V1', gender: 'M', minAge: 40, maxAge: 49 }],
      results: [{ id: 2, year: 2026, category: 'V4', race: 'Test', distance: 3800 },
        { id: 3, year: 2025, category: 'V3' }, { id: 4, year: 2026, category: 'V1' }],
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
  const boxes = el.querySelectorAll<HTMLInputElement>('[type=checkbox]');
  expect(boxes.length).toBe(1);
  expect(boxes[0].checked).toBe(false);
  if (checked) boxes[0].click();
  fixture.componentInstance.save();
  expect(updateRunner).toHaveBeenCalledWith(8, expect.objectContaining({
    corrections: checked ? [2] : [], identity: expect.objectContaining({ birthYear: 1986 }),
  }));
});
