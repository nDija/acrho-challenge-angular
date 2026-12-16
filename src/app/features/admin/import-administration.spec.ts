import { MatDialog } from '@angular/material/dialog';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AcrhoApi, type ImportReport } from '../../core/api/acrho-api.service';
import { ImportAdministration } from './import-administration';
import { LanguageService } from '../../core/i18n/language.service';

describe('ImportAdministration', () => {
  const issue: ImportReport['issues'][number] = {
    id: 11, code: 'CLUB_TRUNCATED', message: 'Club à vérifier', reviewed: false,
    canModifyGender: false, proposedCategory: null, canCorrectClub: true, originalBib: null, proposedBib: null,
  };
  const report: ImportReport = {
    id: 1, legacyRunId: 21, runName: 'Course des Collines', runDate: '2025-05-03',
    createdAt: '2025-05-04T10:00:00Z', source: 'MANUAL', status: 'IMPORTED', error: null,
    issues: [issue, { ...issue, id: 12, reviewed: true }],
  };
  const failedReport: ImportReport = {
    ...report, id: 2, legacyRunId: 22, runName: null, runDate: '2025-04-26',
    status: 'FAILED', error: 'Fichier illisible', issues: [],
  };
  const api = {
    importReportSeasons: vi.fn(),
    importReports: vi.fn(),
    importClubSuggestions: vi.fn(),
    correctImportClub: vi.fn(),
    reviewImportIssue: vi.fn(),
  };

  beforeEach(() => {
    vi.resetAllMocks();
    api.importReportSeasons.mockReturnValue(of([2025, 2024]));
    api.importReports.mockReturnValue(of([failedReport, report]));
    api.importClubSuggestions.mockReturnValue(of(['RC Péruwelz']));
    TestBed.configureTestingModule({
      providers: [
        { provide: AcrhoApi, useValue: api },
        { provide: LanguageService, useValue: { t: (value: string) => value, locale: () => 'en-US' } },
      ],
    });
  });

  function createComponent() {
    const fixture = TestBed.createComponent(ImportAdministration);
    fixture.detectChanges();
    return fixture;
  }

  it('separates the issue type, runner and description without splitting other colons', () => {
    api.importReports.mockReturnValue(of([{ ...report, issues: [
      { ...issue, message: 'Alex Martin (legacy id 42): Club : à vérifier' },
      { ...issue, id: 12, message: 'Course : donnée absente' },
    ] }]));
    const fixture = createComponent();
    fixture.detectChanges();
    const summaries = fixture.nativeElement.querySelectorAll('.issue-summary');
    const lines = (element: Element) => Array.from(element.children, child => child.textContent?.trim());
    expect(lines(summaries[0])).toEqual(['CLUB_TRUNCATED', 'Alex Martin (legacy id 42)', 'Club : à vérifier']);
    expect(lines(summaries[1])).toEqual(['CLUB_TRUNCATED', 'Course : donnée absente']);
  });

  it('opens the linked profile in the report season without reviewing the issue', async () => {
    const source = 'Lefebvre Dylan (legacy id 1041665548)';
    api.importReports.mockReturnValue(of([{ ...report, issues: [
      { ...issue, code: 'NAME_MISMATCH', runnerId: 73, message: source + ": stored as 'lefebure dylan'" },
    ] }]));
    const open = vi.fn(() => ({ afterClosed: () => of(true) }));
    TestBed.overrideProvider(MatDialog, { useValue: { open } });
    const fixture = createComponent();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.edit-runner').click();
    await vi.waitFor(() => expect(open).toHaveBeenCalledWith(expect.anything(),
      expect.objectContaining({ data: { id: 73, year: 2025, source } })));
    expect(api.reviewImportIssue).not.toHaveBeenCalled();
  });

  it.each(['KEEP_BIB', 'MODIFY_BIB'] as const)('shows both bibs and submits %s only on click', action => {
    api.importReports.mockReturnValue(of([{ ...report, issues: [
      { ...issue, code: 'BIB_MISMATCH', originalBib: 123, proposedBib: 457 },
    ] }]));
    api.reviewImportIssue.mockReturnValue(of(undefined));
    const fixture = createComponent();
    fixture.detectChanges();
    const buttons = fixture.nativeElement.querySelectorAll('.issue-actions button');
    expect(buttons[0].textContent).toContain('123');
    expect(buttons[1].textContent).toContain('457');
    expect(api.reviewImportIssue).not.toHaveBeenCalled();
    buttons[action === 'KEEP_BIB' ? 0 : 1].click();
    expect(api.reviewImportIssue).toHaveBeenCalledWith(11, action);
  });

  it('sorts races, includes failed reports, and filters reviewed issues and races', () => {
    const { componentInstance: imports } = createComponent();
    expect(api.importReports).toHaveBeenCalledWith(2025);
    expect(imports.races().map(race => imports.raceLabel(race))).toEqual(['Course des Collines', 'Course #22']);
    expect(imports.raceCards().map(card => card.errors.map(error => error.issue?.id ?? null)))
      .toEqual([[11], [null]]);

    imports.showReviewed.set(true);
    imports.selectedRace.set(21);
    expect(imports.raceCards().map(card => card.errors.map(error => error.issue?.id))).toEqual([[11, 12]]);
  });

  it('loads club suggestions and hides the corrected issue after saving', () => {
    const fixture = createComponent();
    const imports = fixture.componentInstance;
    const save = new Subject<void>();
    api.correctImportClub.mockReturnValue(save);
    imports.openClubCorrection(11);
    fixture.detectChanges();

    expect(api.importClubSuggestions).toHaveBeenCalledWith(11);
    expect(imports.clubSuggestions()).toEqual({ status: 'ready', data: ['RC Péruwelz'] });
    imports.clubName.set('  Running Club  ');
    imports.saveClubCorrection(11);
    expect(api.correctImportClub).toHaveBeenCalledWith(11, 'Running Club');
    expect(imports.reviewing()).toBe(true);

    save.next();
    save.complete();
    expect(imports.reviewFeedback()).toBe('success');
    expect(imports.reviewing()).toBe(false);
    expect(imports.clubIssue()).toBeNull();
    expect(imports.raceCards().map(card => card.race.legacyRunId)).toEqual([22]);
  });

  it('rejects an invalid club name and keeps the issue visible when review fails', () => {
    const { componentInstance: imports } = createComponent();
    imports.clubName.set('A'.repeat(151));
    imports.saveClubCorrection(11);
    expect(api.correctImportClub).not.toHaveBeenCalled();

    api.reviewImportIssue.mockReturnValue(throwError(() => new Error('Review failed')));
    imports.reviewIssue(11, 'REVIEW');
    expect(api.reviewImportIssue).toHaveBeenCalledWith(11, 'REVIEW');
    expect(imports.reviewFeedback()).toBe('error');
    expect(imports.reviewing()).toBe(false);
    expect(imports.raceCards()[0].errors[0].issue?.id).toBe(11);
  });

  it('clears the race and club selections when changing season and exposes a load error', () => {
    const fixture = createComponent();
    const imports = fixture.componentInstance;
    imports.selectedRace.set(21);
    imports.openClubCorrection(11);
    api.importReports.mockReturnValue(throwError(() => new Error('Reports unavailable')));
    imports.selectSeason(2024);
    fixture.detectChanges();

    expect(api.importReports).toHaveBeenLastCalledWith(2024);
    expect(imports.selectedRace()).toBeNull();
    expect(imports.clubIssue()).toBeNull();
    expect(imports.reports()).toEqual({ status: 'error' });
    expect(imports.raceCards()).toEqual([]);
  });
});
