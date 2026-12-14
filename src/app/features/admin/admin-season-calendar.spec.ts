import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AcrhoApi } from '../../core/api/acrho-api.service';
import { AdminSeasonCalendar } from './admin-season-calendar';

registerLocaleData(localeFr);

describe('Season closure', () => {
  afterEach(() => vi.restoreAllMocks());

  function render(statuses: string[], status = 'OPEN') {
    const api = {
      seasons: () => of([{ id: 8, year: 2026, status }]),
      adminRaces: () => of(statuses.map((state, id) => ({
        id, name: 'Course ' + id, raceDate: '2026-03-01', status: state,
      }))),
      updateSeason: vi.fn(),
    };
    TestBed.configureTestingModule({ providers: [{ provide: AcrhoApi, useValue: api }] });
    const fixture = TestBed.createComponent(AdminSeasonCalendar);
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    const button = () => host.querySelector<HTMLButtonElement>('.season-actions button')!;
    async function answer(confirm: boolean) {
      fixture.detectChanges();
      const dialog = document.querySelector('mat-dialog-container')!;
      expect(dialog.textContent).toContain('2026');
      dialog.querySelectorAll<HTMLButtonElement>('mat-dialog-actions button')[confirm ? 1 : 0].click();
      await vi.waitFor(() => expect(dialog.isConnected).toBe(false));
      await fixture.whenStable();
      fixture.detectChanges();
    }
    return { fixture, host, button, api, answer };
  }

  it('lists outstanding races and blocks closure', () => {
    const { host, button } = render(['PUBLISHED', 'PLANNED', 'RESULTS_RECEIVED', 'CANCELLED']);
    expect(button().disabled).toBe(true);
    expect([...host.querySelectorAll('.season-actions li')].map(li => li.textContent)).toEqual(['Course 1', 'Course 2']);
  });

  it('requires a published race', () => {
    expect(render(['CANCELLED']).button().disabled).toBe(true);
  });

  it('confirms closure, reports the podium and allows reopening', async () => {
    const { fixture, host, button, api, answer } = render(['PUBLISHED', 'CANCELLED']);
    button().click();
    await answer(false);
    expect(api.updateSeason).not.toHaveBeenCalled();
    const report = { year: 2026, status: 'CLOSED', ranked: 17, awarded: 3, removed: 0 };
    api.updateSeason.mockReturnValueOnce(of(report)).mockReturnValueOnce(of({ ...report, status: 'OPEN', removed: 3, awarded: 0 }));
    button().click();
    await answer(true);
    expect(api.updateSeason).toHaveBeenCalledWith(2026, 'close');
    expect(host.querySelector('.season-actions [role=status]')?.textContent).toContain('17');
    host.querySelectorAll<HTMLButtonElement>('.season-actions button')[1].click();
    await answer(true);
    expect(api.updateSeason).toHaveBeenCalledWith(2026, 'reopen');
    expect(fixture.componentInstance.seasonStatus()).toBe('OPEN');
  });

  it('keeps a historical season closed if recalculation fails', async () => {
    const { fixture, button, api, host, answer } = render(['PUBLISHED'], 'CLOSED');
    api.updateSeason.mockReturnValue(throwError(() => new Error('conflict')));
    button().click();
    await answer(true);
    expect(api.updateSeason).toHaveBeenCalledWith(2026, 'recalculate');
    expect(fixture.componentInstance.seasonStatus()).toBe('CLOSED');
    expect(host.querySelector('.season-actions [role=alert]')).toBeTruthy();
  });
});
