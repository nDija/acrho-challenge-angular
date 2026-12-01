import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AcrhoApi, type RaceBoostState } from '../../core/api/acrho-api.service';
import { LanguageService } from '../../core/i18n/language.service';
import { RaceBoosts } from './race-boosts';

describe('RaceBoosts', () => {
  const state: RaceBoostState = {
    sentTo: [2],
    participants: [{ runnerId: 1, received: 0 }, { runnerId: 2, received: 4 }],
  };
  const api = { raceBoosts: vi.fn(), toggleRaceBoost: vi.fn() };

  beforeEach(() => {
    vi.resetAllMocks();
    api.raceBoosts.mockReturnValue(of(state));
    TestBed.configureTestingModule({
      providers: [
        { provide: AcrhoApi, useValue: api },
        { provide: LanguageService, useValue: { t: (value: string) => value } },
      ],
    });
  });

  function createComponent(senderId: number | null = 1) {
    const fixture = TestBed.createComponent(RaceBoosts);
    fixture.componentRef.setInput('raceId', 42);
    fixture.componentRef.setInput('senderId', senderId);
    fixture.detectChanges();
    return fixture;
  }

  it('skips loading and saving when no sender is available', () => {
    const { componentInstance: boosts } = createComponent(null);

    expect(boosts.state()).toBeNull();
    boosts.toggle(2);
    expect(api.raceBoosts).not.toHaveBeenCalled();
    expect(api.toggleRaceBoost).not.toHaveBeenCalled();
  });

  it('removes a boost, blocks duplicate saves, and updates the count', () => {
    const { componentInstance: boosts } = createComponent();
    const save = new Subject<RaceBoostState>();
    api.toggleRaceBoost.mockReturnValue(save);

    expect(api.raceBoosts).toHaveBeenCalledWith(42);
    expect(boosts.receivedBy(2)).toBe(4);
    expect(boosts.hasBoosted(2)).toBe(true);
    expect(boosts.canToggle(1)).toBe(false);
    expect(boosts.canToggle(99)).toBe(false);

    boosts.toggle(2);
    boosts.toggle(2);
    expect(api.toggleRaceBoost).toHaveBeenCalledExactlyOnceWith(42, 2, false);
    expect(boosts.saving()).toBe(true);

    save.next({ sentTo: [], participants: [{ runnerId: 2, received: 3 }] });
    save.complete();
    expect(boosts.saving()).toBe(false);
    expect(boosts.hasBoosted(2)).toBe(false);
    expect(boosts.receivedBy(2)).toBe(3);
  });

  it('retains the loaded boosts after saving fails and clears the failure on a race change', () => {
    const fixture = createComponent();
    const boosts = fixture.componentInstance;
    api.toggleRaceBoost.mockReturnValue(throwError(() => new Error('Save failed')));

    boosts.toggle(2);
    expect(boosts.saveFailed()).toBe(true);
    expect(boosts.saving()).toBe(false);
    expect(boosts.hasBoosted(2)).toBe(true);

    api.raceBoosts.mockReturnValue(throwError(() => new Error('Load failed')));
    fixture.componentRef.setInput('raceId', 43);
    fixture.detectChanges();
    expect(boosts.saveFailed()).toBe(false);
    expect(boosts.loadFailed()).toBe(true);
    expect(boosts.state()).toBeNull();
  });
});
