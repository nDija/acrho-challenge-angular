import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AcrhoApi, type SeasonStandings } from '../../core/api/acrho-api.service';
import { LanguageService } from '../../core/i18n/language.service';
import { Standings } from './standings';

describe('Standings', () => {
  const currentStandings = vi.fn();
  const standings: SeasonStandings = {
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

  beforeEach(() => {
    currentStandings.mockReset();
    currentStandings.mockReturnValue(of(standings));
    TestBed.configureTestingModule({
      providers: [
        { provide: AcrhoApi, useValue: { currentStandings } },
        { provide: LanguageService, useValue: { t: (value: string) => value, locale: () => 'en-US' } },
      ],
    });
  });

  function rankLabels(page: HTMLElement) {
    return Array.from(page.querySelectorAll('.result-rank'), rank => rank.getAttribute('aria-label'));
  }

  it('keeps ties across page boundaries and skips provisional ranks', () => {
    const fixture = TestBed.createComponent(Standings);
    fixture.detectChanges();
    fixture.componentInstance['changePage']({ pageIndex: 1, pageSize: 1, length: 4 });
    fixture.detectChanges();
    expect(rankLabels(fixture.nativeElement)).toEqual(['Rang 1']);
    expect(fixture.nativeElement.textContent).toContain('Morgan');
    fixture.componentInstance['changePage']({ pageIndex: 1, pageSize: 2, length: 4 });
    fixture.detectChanges();
    expect(rankLabels(fixture.nativeElement)).toEqual(['Rang 3', null]);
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
    page.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
    fixture.detectChanges();

    expect(page.querySelector('.standing-card .runner-link')?.textContent).toContain('Sacha');
    expect(rankLabels(page)).toEqual(['Rang 1', 'Rang 2', 'Rang 2', 'Rang 4']);
    expect(page.textContent).toContain('Classement indicatif');
  });

  it('displays an error and reloads the standings on retry', () => {
    currentStandings.mockReturnValueOnce(throwError(() => new Error('Unavailable')));
    const fixture = TestBed.createComponent(Standings);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;

    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Le classement est indisponible.');
    page.querySelector<HTMLButtonElement>('[role="alert"] button')!.click();
    fixture.detectChanges();

    expect(currentStandings).toHaveBeenCalledTimes(2);
    expect(page.querySelector('[role="alert"]')).toBeNull();
    expect(rankLabels(page)).toHaveLength(4);
  });
});
