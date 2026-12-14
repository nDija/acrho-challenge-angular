import { OverlayContainer } from '@angular/cdk/overlay';
import { HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AcrhoApi, type RunnerAchievement, type RunnerResult } from '../../core/api/acrho-api.service';
import { LanguageService } from '../../core/i18n/language.service';
import { RunnerAchievements } from './runner-achievements';

describe('RunnerAchievements', () => {
  const year = new Date().getFullYear();
  const api = { runnerAchievements: vi.fn(), runnerRaceRankChange: vi.fn() };
  const hostLanguage = { t: (value: string) => value, locale: () => 'en-US' };

  function badge(code: string, group: RunnerAchievement['group'], earnedAtRaceId?: number): RunnerAchievement {
    return {
      code, group, title: code, description: 'Badge description', condition: 'Badge condition',
      image: code + '.png', unlocked: earnedAtRaceId !== undefined, earnedAtRaceId, progress: 1, target: 2,
    };
  }

  function result(raceId: number, status?: string): RunnerResult {
    return {
      raceId, raceName: 'Spring race', raceDate: '2025-05-11', routeId: 1, routeLabel: '10 km',
      result: { runner: { id: 42, firstName: 'Alex', lastName: 'Runner' }, status },
    };
  }

  beforeEach(() => {
    vi.resetAllMocks();
    api.runnerAchievements.mockReturnValue(of(new HttpResponse<RunnerAchievement[]>({ body: [] })));
    api.runnerRaceRankChange.mockReturnValue(of({ before: 12, after: 10, current: 8, latestRaceDay: true }));
    TestBed.configureTestingModule({
      providers: [
        { provide: AcrhoApi, useValue: api },
        { provide: LanguageService, useValue: hostLanguage },
      ],
    });
  });

  afterEach(() => vi.useRealTimers());

  function render(results: RunnerResult[] = [], seasonYear: number | null = year) {
    const fixture = TestBed.createComponent(RunnerAchievements);
    fixture.componentRef.setInput('runnerId', 42);
    fixture.componentRef.setInput('seasonId', 7);
    if (seasonYear !== null) fixture.componentRef.setInput('year', seasonYear);
    fixture.componentRef.setInput('results', results);
    fixture.detectChanges();
    return fixture;
  }

  it('shows regular, hidden and recent badges and keeps the first upcoming tier per group', () => {
    const regular = badge('Regular', 'SPEED', 12);
    const hidden = badge('Hidden', 'HIDDEN', 9);
    const first = badge('First distance tier', 'DISTANCE');
    const second = badge('Second distance tier', 'DISTANCE');
    const independent = [badge('Season one', 'SEASON'), badge('Season two', 'SEASON'), badge('Club', 'CLUB')];
    api.runnerAchievements.mockReturnValue(of(new HttpResponse({
      body: [regular, hidden, first, second, ...independent], headers: new HttpResponse().headers.set('X-Total-Count', '45'),
    })));
    const finished = result(12, 'FINISHED');
    const fixture = render([result(13), result(12, 'DNF'), finished, result(9, 'FINISHED')]);
    const panel = fixture.componentInstance;
    panel.onAccordionToggle(true);
    fixture.detectChanges();

    expect(api.runnerAchievements).toHaveBeenCalledExactlyOnceWith(42, 7);
    expect(api.runnerRaceRankChange).toHaveBeenCalledExactlyOnceWith(42, 12, year);
    expect(panel.latestResult()).toBe(finished);
    expect(panel.regularUnlocked()).toEqual([regular]);
    expect(panel.specialUnlocked()).toEqual([hidden]);
    expect(panel.recentBadges()).toEqual([regular]);
    expect(panel.nextBadges()).toEqual([first, ...independent]);
    expect(fixture.nativeElement.querySelector('.earned-count').textContent.trim()).toBe('2 / 45');
    const change = fixture.nativeElement.querySelector('.rank-improved');
    expect(change.textContent).toContain('#12');
    expect(change.textContent).toContain('#8');
  });

  it('shows loading and error feedback, then retries with the fallback catalogue size', () => {
    const response = new Subject<HttpResponse<RunnerAchievement[]>>();
    api.runnerAchievements.mockReturnValueOnce(response);
    api.runnerAchievements.mockReturnValueOnce(of(new HttpResponse<RunnerAchievement[]>()));
    const fixture = render();
    const panel = fixture.componentInstance;
    panel.onAccordionToggle(true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('output')).not.toBeNull();
    expect(panel.total()).toBeNull();
    expect(panel.recentBadges()).toEqual([]);
    expect(api.runnerRaceRankChange).not.toHaveBeenCalled();

    response.error(new Error('Badges unavailable'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).not.toBeNull();

    fixture.nativeElement.querySelector('.achievements button').click();
    fixture.detectChanges();

    expect(api.runnerAchievements).toHaveBeenCalledTimes(2);
    expect(panel.unlocked()).toEqual([]);
    expect(panel.total()).toBe(37);
  });

  it('hides upcoming badges on closure and restores them on reopening without hiding earned badges', () => {
    const earned = badge('Earned', 'SPEED', 12);
    const next = badge('Next', 'BOOST');
    api.runnerAchievements.mockReturnValue(of(new HttpResponse({ body: [earned, next] })));
    const fixture = render();
    fixture.componentInstance.onAccordionToggle(true);
    fixture.componentRef.setInput('seasonStatus', 'CLOSED');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Prochains succès');
    expect(fixture.componentInstance.unlocked()).toEqual([earned]);
    fixture.componentRef.setInput('seasonStatus', 'OPEN');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Prochains succès');
    expect(fixture.componentInstance.nextBadges()).toEqual([next]);
  });

  it('suppresses upcoming badges in past seasons and keeps the race recap on ranking failure', () => {
    api.runnerAchievements.mockReturnValue(of(new HttpResponse({ body: [badge('Next', 'BOOST')] })));
    api.runnerRaceRankChange.mockReturnValue(throwError(() => new Error('Rank unavailable')));
    const disqualified = result(12, 'DSQ');
    const fixture = render([disqualified], year - 1);
    const panel = fixture.componentInstance;

    expect(panel.latestResult()).toBe(disqualified);
    expect(panel.rankChange()).toBeNull();
    expect(panel.nextBadges()).toEqual([]);
    expect(fixture.nativeElement.querySelector('.race-recap dd').textContent.trim()).toBe('DSQ');
    expect(fixture.nativeElement.querySelector('.rank-change-badge')).toBeNull();
  });

  it('waits for a year before fetching a rank and cancels obsolete ranking requests', () => {
    const initial = new Subject<{ before: number; after: number; current: number }>();
    api.runnerRaceRankChange.mockReturnValueOnce(initial);
    api.runnerRaceRankChange.mockReturnValueOnce(of({ before: 4, after: 5, current: 6 }));
    const fixture = render([result(12, 'FINISHED')], null);
    const panel = fixture.componentInstance;
    expect(api.runnerRaceRankChange).not.toHaveBeenCalled();

    fixture.componentRef.setInput('year', year);
    fixture.detectChanges();
    fixture.componentRef.setInput('results', [result(13, 'FINISHED')]);
    expect(panel.rankChange()).toBeNull();
    fixture.detectChanges();

    initial.next({ before: 1, after: 1, current: 1 });
    expect(api.runnerRaceRankChange).toHaveBeenLastCalledWith(42, 13, year);
    expect(panel.rankChange()).toEqual({ before: 4, after: 5, current: 6 });
    expect(fixture.nativeElement.querySelector('.rank-dropped').textContent).toContain('#5');
  });

  it('shows accessible badge progress on focus and closes previews on Escape or accordion close', () => {
    api.runnerAchievements.mockReturnValue(of(new HttpResponse({
      body: [{ ...badge('Distance', 'DISTANCE'), progress: 1500, target: 3000 }],
    })));
    const fixture = render();
    const panel = fixture.componentInstance;
    panel.onAccordionToggle(true);
    fixture.detectChanges();

    const trigger: HTMLButtonElement = fixture.nativeElement.querySelector('.badge-trigger');
    trigger.dispatchEvent(new Event('focus'));
    fixture.detectChanges();

    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    const progress = overlay.querySelector('progress');
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(trigger.getAttribute('aria-describedby')).toBe(overlay.querySelector('.badge-preview')?.id);
    expect(progress?.value).toBe(1500);
    expect(progress?.max).toBe(3000);
    expect(overlay.querySelector('small')?.textContent).toMatch(/1\.5\s*\/\s*3 km/);

    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    trigger.click();
    panel.onAccordionToggle(false);
    fixture.detectChanges();
    expect(panel.activeBadge()).toBeNull();
    expect(overlay.querySelector('.badge-preview')).toBeNull();
  });

  it('delays mouse dismissal, cancels it on reentry and ignores touch hover', () => {
    const { componentInstance: panel } = render();
    vi.useFakeTimers();
    const mouse = new PointerEvent('pointerenter', { pointerType: 'mouse' });
    const touch = new PointerEvent('pointerenter', { pointerType: 'touch' });

    panel.previewBadge(touch, 'first');
    expect(panel.activeBadge()).toBeNull();

    panel.previewBadge(mouse, 'first');
    panel.leaveBadge(touch, 'first');
    panel.leaveBadge(mouse, 'other');
    panel.closeBadge('other');
    vi.advanceTimersByTime(160);
    expect(panel.activeBadge()).toBe('first');

    panel.leaveBadge(mouse, 'first');
    vi.advanceTimersByTime(100);
    panel.previewBadge(mouse, 'first');
    vi.advanceTimersByTime(160);
    expect(panel.activeBadge()).toBe('first');

    panel.leaveBadge(mouse, 'first');
    vi.advanceTimersByTime(160);
    expect(panel.activeBadge()).toBeNull();
  });
});
