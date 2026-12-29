import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AcrhoApi, type SeasonStandings } from '../../core/api/acrho-api.service';
import { LanguageService } from '../../core/i18n/language.service';
import { Standings } from './standings';

describe('Standings', () => {
  const initialUrl = location.href;
  afterEach(() => history.replaceState(null, '', initialUrl));
  const standingsPage = vi.fn();
  const seasons = vi.fn();
  const source = {
    year: 2025,
    minimumParticipations: 3,
    categories: [{ id: 1, code: 'SE', label: 'Seniors' }],
    entries: [
      { runnerId: 1, firstName: 'Camille', lastName: 'Martin', category: 'SE',
        score: { participations: 3, resultPoints: 95, bonusPoints: 5 } },
      { runnerId: 2, firstName: 'Morgan', lastName: 'Dupont', category: 'SE',
        score: { participations: 4, resultPoints: 90, bonusPoints: 10 } },
      { runnerId: 3, firstName: 'Lou', lastName: 'Bernard', category: null,
        score: { participations: 3, resultPoints: 80, bonusPoints: 5 } },
      { runnerId: 4, firstName: 'Sacha', lastName: 'Robert', category: 'V1',
        score: { participations: 2, resultPoints: 110, bonusPoints: 10 } },
    ],
  };

  const standings: SeasonStandings = {
    ...source, page: 0, size: 20, total: 4,
    entries: source.entries.map((entry, i) => ({ entry, rank: [1, 1, 3, null][i] })),
  };

  beforeEach(() => {
    standingsPage.mockReset();
    standingsPage.mockReturnValue(of(standings));
    seasons.mockReset();
    seasons.mockReturnValue(of([
      { id: 2, year: 2026, status: 'OPEN' },
      { id: 1, year: 2025, status: 'CLOSED' },
    ]));
    TestBed.configureTestingModule({
      providers: [
        { provide: AcrhoApi, useValue: { standingsPage, seasons } },
        { provide: LanguageService, useValue: { t: (value: string) => value, locale: () => 'en-US' } },
      ],
    });
  });

  function rankLabels(page: HTMLElement) {
    return Array.from(page.querySelectorAll('.result-rank'), rank => rank.getAttribute('aria-label'));
  }

  it('requests only the selected page and displays server ranks', () => {
    const fixture = TestBed.createComponent(Standings);
    fixture.detectChanges();
    standingsPage.mockReturnValueOnce(of({ ...standings, page: 1, total: 21,
      entries: [{ entry: source.entries[1], rank: 20 }] }));
    fixture.componentInstance['changePage']({ pageIndex: 1, pageSize: 20, length: 21 });
    fixture.detectChanges();
    expect(standingsPage).toHaveBeenLastCalledWith(undefined, '', false, 1, 20);
    expect(rankLabels(fixture.nativeElement)).toEqual(['Rang 20']);
    expect(fixture.nativeElement.textContent).toContain('Morgan');
    fixture.componentInstance['selectCategory']('SE');
    expect(standingsPage).toHaveBeenLastCalledWith(undefined, 'se', false, 0, 20);
  });

  it('keeps the category and resets the page when the season changes', () => {
    history.replaceState(null, '', '/classements/2025/se');
    const fixture = TestBed.createComponent(Standings);
    fixture.detectChanges();
    expect(standingsPage).toHaveBeenCalledWith(2025, 'se', false, 0, 20);

    standingsPage.mockReturnValueOnce(of({ ...standings, year: 2026 }));
    fixture.componentInstance['selectSeason'](2026);
    fixture.detectChanges();

    expect(standingsPage).toHaveBeenLastCalledWith(2026, 'se', false, 0, 20);
    expect(location.pathname).toBe('/classements/2026/se');
  });

  it('shares ranks for tied totals and leaves provisional runners unranked', () => {
    const fixture = TestBed.createComponent(Standings);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;

    expect(rankLabels(page)).toEqual(['Rang 1', 'Rang 1', 'Rang 3', null]);
    expect(page.querySelector('.standing-card.provisional .category-pill')?.textContent).toContain('V1');
    expect(page.querySelector('.standing-card .category-pill')?.textContent).toContain('Seniors');
  });

  it('ranks provisional runners by total when explicitly included', () => {
    const fixture = TestBed.createComponent(Standings);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    standingsPage.mockReturnValueOnce(of({ ...standings,
      entries: [3,0,1,2].map((index, i) => ({entry: source.entries[index], rank: [1,2,2,4][i]})) }));
    page.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
    fixture.detectChanges();

    expect(standingsPage).toHaveBeenLastCalledWith(undefined, '', true, 0, 20);
    expect(page.querySelector('.standing-card .runner-link')?.textContent).toContain('Sacha');
    expect(rankLabels(page)).toEqual(['Rang 1', 'Rang 2', 'Rang 2', 'Rang 4']);
    expect(page.textContent).toContain('Classement indicatif');
  });

  it('displays an error and reloads the standings on retry', () => {
    standingsPage.mockReturnValueOnce(throwError(() => new Error('Unavailable')));
    const fixture = TestBed.createComponent(Standings);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;

    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Le classement est indisponible.');
    page.querySelector<HTMLButtonElement>('[role="alert"] button')!.click();
    fixture.detectChanges();

    expect(standingsPage).toHaveBeenCalledTimes(2);
    expect(page.querySelector('[role="alert"]')).toBeNull();
    expect(rankLabels(page)).toHaveLength(4);
  });
});
