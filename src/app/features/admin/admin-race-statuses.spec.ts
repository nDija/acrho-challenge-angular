import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AcrhoApi, type AdminRace } from '../../core/api/acrho-api.service';
import { AdminRaceStatuses } from './admin-race-statuses';

registerLocaleData(localeFr);

describe('AdminRaceStatuses', () => {
  const race: AdminRace = {
    id: 42, name: 'Spring race', raceDate: '2025-05-11', city: 'Tournai',
    status: 'PLANNED', statusManuallySet: false,
  };
  const api = { seasons: vi.fn(), adminRaces: vi.fn(), updateRaceStatus: vi.fn() };

  beforeEach(() => {
    vi.resetAllMocks();
    api.seasons.mockReturnValue(of([{ id: 1, year: 2024 }, { id: 2, year: 2025 }]));
    api.adminRaces.mockReturnValue(of([race]));
    TestBed.configureTestingModule({ providers: [{ provide: AcrhoApi, useValue: api }] });
  });

  function render() {
    const fixture = TestBed.createComponent(AdminRaceStatuses);
    fixture.detectChanges();
    return fixture;
  }

  it('loads the newest season and clears unsaved selections when switching seasons', () => {
    const fixture = render();
    const statuses = fixture.componentInstance;
    expect(statuses.seasons()?.map(season => season.year)).toEqual([2025, 2024]);
    expect(api.adminRaces).toHaveBeenCalledWith(2025);

    statuses.selectStatus(race.id, 'CANCELLED');
    statuses.selectYear(2024);
    fixture.detectChanges();

    expect(api.adminRaces).toHaveBeenLastCalledWith(2024);
    expect(statuses.choice(race)).toBe('PLANNED');
    expect(statuses.notice()).toBeNull();
  });

  it('saves a manual status once and emits the season after confirmation', () => {
    const response = new Subject<AdminRace>();
    api.updateRaceStatus.mockReturnValue(response);
    const fixture = render();
    const statuses = fixture.componentInstance;
    const changed = vi.fn();
    statuses.statusChanged.subscribe(changed);

    statuses.save(race);
    expect(api.updateRaceStatus).not.toHaveBeenCalled();
    statuses.selectStatus(race.id, 'CANCELLED');
    statuses.save(race);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('li button').disabled).toBe(true);
    statuses.save(race);
    expect(api.updateRaceStatus).toHaveBeenCalledExactlyOnceWith(race.id, 'CANCELLED');
    expect(changed).not.toHaveBeenCalled();

    const updated: AdminRace = { ...race, status: 'CANCELLED', statusManuallySet: true };
    response.next(updated);
    response.complete();
    fixture.detectChanges();

    expect(statuses.currentRace(race)).toEqual(updated);
    expect(statuses.choice(updated)).toBe('CANCELLED');
    expect(fixture.nativeElement.querySelector('li [role="status"]')).not.toBeNull();
    expect(statuses.saving()).toBeNull();
    expect(changed).toHaveBeenCalledExactlyOnceWith(2025);
  });

  it('keeps a failed automatic reset available for retry', () => {
    const manualRace = { ...race, statusManuallySet: true };
    api.adminRaces.mockReturnValue(of([manualRace]));
    api.updateRaceStatus.mockReturnValueOnce(throwError(() => new Error('Save failed')));
    api.updateRaceStatus.mockReturnValueOnce(of(race));
    const fixture = render();
    const statuses = fixture.componentInstance;
    const changed = vi.fn();
    statuses.statusChanged.subscribe(changed);

    statuses.selectStatus(race.id, 'AUTOMATIC');
    expect(statuses.canSave(race)).toBe(false);
    statuses.save(manualRace);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('li [role="alert"]')).not.toBeNull();
    expect(statuses.canSave(manualRace)).toBe(true);
    expect(changed).not.toHaveBeenCalled();

    statuses.save(manualRace);

    expect(api.updateRaceStatus).toHaveBeenLastCalledWith(race.id, 'AUTOMATIC');
    expect(statuses.currentRace(manualRace).statusManuallySet).toBe(false);
    expect(changed).toHaveBeenCalledExactlyOnceWith(2025);
  });

  it('shows a loading state and then an alert when races cannot be loaded', () => {
    const races = new Subject<AdminRace[]>();
    api.adminRaces.mockReturnValue(races);
    const fixture = render();
    expect(fixture.nativeElement.querySelector('.loading output')).not.toBeNull();

    races.error(new Error('Races unavailable'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.error-banner[role="alert"]')).not.toBeNull();
  });

  it('does not request races or save when seasons cannot be loaded', () => {
    api.seasons.mockReturnValue(throwError(() => new Error('Seasons unavailable')));
    const fixture = render();

    fixture.componentInstance.save(race);

    expect(api.adminRaces).not.toHaveBeenCalled();
    expect(api.updateRaceStatus).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('.error-banner[role="alert"]')).not.toBeNull();
  });
});
