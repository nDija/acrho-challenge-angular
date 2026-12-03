import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import localeFr from '@angular/common/locales/fr';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AcrhoApi, type AdminRace, type RacePhoto } from '../../core/api/acrho-api.service';
import { AdminRaceMail } from './admin-race-mail';
import { AdminSeasonCalendar } from './admin-season-calendar';

describe('AdminRaceMail', () => {
  const templateUrl = 'assets/race-results-mail.html';
  const template = '<h1>{{raceName}}</h1><p>{{message}}</p><a href="{{resultsUrl}}">Results</a>' +
    '<a href="{{unsubscribeUrl}}">Unsubscribe</a><table>{{photo}}</table>';
  const race: AdminRace = {
    id: 42, name: 'Course (A+B) & amis', raceDate: '2025-05-11', city: 'Tournai',
    status: 'PUBLISHED', statusManuallySet: false,
  };
  const illustration: RacePhoto = {
    url: 'https://images.example.test/race.jpg', sourceUrl: 'https://example.test/photo',
    author: 'Alice & Bob', authorUrl: 'https://example.test/author',
    license: 'CC BY', licenseUrl: 'https://example.test/license',
  };
  const uploadedPhoto: RacePhoto = {
    ...illustration, uploaded: true, url: 'https://images.example.test/upload.jpg?v=revision-7',
  };
  const api = {
    seasons: vi.fn(), adminRaces: vi.fn(), race: vi.fn(), findOrDiscoverAdminRacePhoto: vi.fn(),
    adminRacePhotoCandidates: vi.fn(), adminUnsplashPhotoCandidates: vi.fn(),
    adminGooglePlacesPhotoPreviews: vi.fn(), selectAdminUnsplashPhoto: vi.fn(),
    enableRacePhotoMailAccess: vi.fn(), sendRaceResultsTest: vi.fn(),
  };
  let http: HttpTestingController;

  beforeEach(() => {
    vi.resetAllMocks();
    api.seasons.mockReturnValue(of([{ id: 1, year: 2024 }, { id: 2, year: 2025 }]));
    api.adminRaces.mockReturnValue(of([race, { ...race, id: 43, status: 'CANCELLED' }]));
    api.race.mockReturnValue(of({ ...race, seasonId: 2, routes: [] }));
    api.findOrDiscoverAdminRacePhoto.mockReturnValue(of(illustration));
    api.enableRacePhotoMailAccess.mockReturnValue(of(undefined));
    api.sendRaceResultsTest.mockReturnValue(of(undefined));
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AcrhoApi, useValue: api }],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function render() {
    const fixture = TestBed.createComponent(AdminRaceMail);
    http.expectOne(templateUrl).flush(template);
    fixture.detectChanges();
    return fixture;
  }

  function selectRace() {
    const fixture = render();
    fixture.componentInstance.selectRace('42');
    fixture.detectChanges();
    return fixture;
  }

  it('defaults to the newest season, filters cancelled races and clears the selection on season change', () => {
    const fixture = selectRace();
    const mail = fixture.componentInstance;

    expect(api.adminRaces).toHaveBeenCalledWith(2025);
    expect(mail.races()?.map(item => item.id)).toEqual([42]);
    expect(mail.resultsUrl()).toBe('https://acrho.run/?course=42');
    expect(mail.message()).toContain('11 mai 2025');

    mail.selectYear('2024');
    fixture.detectChanges();
    expect(api.adminRaces).toHaveBeenLastCalledWith(2024);
    expect(mail.race()).toBeNull();
    expect(mail.resultsUrl()).toBe('');
    expect(mail.sendNotice()).toBeNull();
  });

  it('escapes the announcement and credits, and falls back to the race results URL', () => {
    const { componentInstance: mail } = selectRace();
    mail.message.set('Course (A+B) & amis\n11 mai 2025 <img>');
    mail.resultsUrl.set('http://example.test/results');
    expect(mail.canExport()).toBe(false);

    mail.sendTest();

    const [[subject, html]] = api.sendRaceResultsTest.mock.calls;
    expect(subject).toBe('Résultats · Course (A+B) & amis');
    expect(html).toContain('<strong>Course (A+B) &amp; amis</strong><br><strong>11 mai 2025</strong> &lt;img&gt;');
    expect(html).toContain('href="https://acrho.run/?course=42"');
    expect(html).toContain('Alice &amp; Bob');
    expect(html).toContain('Unsplash');
    expect(api.enableRacePhotoMailAccess).not.toHaveBeenCalled();
    expect(mail.sendNotice()?.success).toBe(true);
    expect(mail.sending()).toBe(false);
  });

  it('requires HTTPS links without credentials for exporting', () => {
    const { componentInstance: mail } = selectRace();
    mail.unsubscribeUrl.set('https://user@example.test/unsubscribe');
    expect(mail.canExport()).toBe(false);
    mail.unsubscribeUrl.set('https://example.test/unsubscribe');
    expect(mail.canExport()).toBe(true);
  });

  it('waits for versioned photo access before sending an uploaded photo', () => {
    api.findOrDiscoverAdminRacePhoto.mockReturnValue(of(uploadedPhoto));
    const access = new Subject<void>();
    api.enableRacePhotoMailAccess.mockReturnValue(access);
    const { componentInstance: mail } = selectRace();
    http.expectOne(uploadedPhoto.url).flush(new Blob(['photo'], { type: 'image/png' }));

    mail.sendTest();
    mail.sendTest();
    expect(mail.sending()).toBe(true);
    expect(api.enableRacePhotoMailAccess).toHaveBeenCalledExactlyOnceWith(42, 'revision-7');
    expect(api.sendRaceResultsTest).not.toHaveBeenCalled();

    access.next();
    access.complete();
    expect(api.sendRaceResultsTest).toHaveBeenCalledOnce();
    expect(api.sendRaceResultsTest.mock.calls[0][1]).toContain('v=revision-7&amp;mail=1');
    expect(mail.sending()).toBe(false);
  });

  it('rejects an uploaded photo without a version and surfaces SMTP errors', () => {
    const photo = { ...uploadedPhoto, url: 'https://images.example.test/upload.jpg' };
    api.findOrDiscoverAdminRacePhoto.mockReturnValueOnce(of(photo));
    const fixture = selectRace();
    const mail = fixture.componentInstance;
    http.expectOne(photo.url).flush(new Blob(['photo'], { type: 'image/png' }));

    mail.sendTest();
    expect(api.sendRaceResultsTest).not.toHaveBeenCalled();
    expect(mail.sendNotice()?.text).toContain('HTTPS');

    mail.selectRace('');
    fixture.detectChanges();
    mail.selectRace('42');
    fixture.detectChanges();
    api.sendRaceResultsTest.mockReturnValue(throwError(() => ({ error: { detail: 'SMTP indisponible' } })));
    mail.sendTest();
    expect(mail.sendNotice()).toEqual({ success: false, text: 'SMTP indisponible' });
    expect(mail.sending()).toBe(false);
  });

  it('discards photo search results after switching races', () => {
    const fixture = selectRace();
    const mail = fixture.componentInstance;
    const pending = new Subject<unknown[]>();
    api.adminRacePhotoCandidates.mockReturnValue(pending);

    const editor = mail.photoEditor()!;
    editor.loadPhotoCandidates();
    expect(editor.photoLoading()).toBe(true);
    mail.selectRace('');
    fixture.detectChanges();
    expect(pending.observed).toBe(false);
    pending.next([]);
    pending.complete();

    expect(mail.photoEditor()).toBeUndefined();
    expect(editor.photoCandidates()).toBeNull();
  });

  it('trims Unsplash queries and uses the selected photo in the mail', () => {
    const candidate = { id: 'new-photo', photo: { ...illustration, url: 'https://images.example.test/selected.jpg' } };
    api.adminUnsplashPhotoCandidates.mockReturnValue(of([candidate]));
    api.selectAdminUnsplashPhoto.mockReturnValue(of(candidate.photo));
    const { componentInstance: mail } = selectRace();

    const editor = mail.photoEditor()!;
    editor.loadUnsplashCandidates('  Tournai  ');
    expect(api.adminUnsplashPhotoCandidates).toHaveBeenCalledWith(42, 'Tournai');
    expect(editor.unsplashCandidates()).toEqual([candidate]);
    editor.choosePhoto(candidate);
    expect(api.selectAdminUnsplashPhoto).toHaveBeenCalledWith(42, 'new-photo');
    expect(editor.photoNotice()?.success).toBe(true);
    expect(mail.photoResult()?.photo).toEqual(candidate.photo);
  });

  it('updates the calendar photo and the open mail preview for the same race', () => {
    registerLocaleData(localeFr);
    const { componentInstance: mail } = selectRace();
    const fixture = TestBed.createComponent(AdminSeasonCalendar);
    fixture.detectChanges();
    const calendar = fixture.componentInstance;
    calendar.selectRace(race.id);
    fixture.detectChanges();
    const refresh = vi.fn();
    calendar.calendarChanged.subscribe(refresh);
    const calendarElement: HTMLElement = fixture.nativeElement;
    expect(calendarElement.querySelector('.current-photo img')?.getAttribute('src')).toBe(illustration.url);

    const candidate = { id: 'calendar-photo', photo: { ...illustration, url: 'https://images.example.test/calendar.jpg' } };
    api.selectAdminUnsplashPhoto.mockReturnValue(of(candidate.photo));
    calendar.photoEditor()!.choosePhoto(candidate);
    fixture.detectChanges();

    expect(api.selectAdminUnsplashPhoto).toHaveBeenCalledWith(race.id, candidate.id);
    expect(calendarElement.querySelector('.current-photo img')?.getAttribute('src')).toBe(candidate.photo.url);
    expect(mail.photoResult()?.photo).toEqual(candidate.photo);
    expect(refresh).toHaveBeenCalledWith(2025);
  });

  it('surfaces a Google Places failure and clears it on retry', () => {
    api.adminGooglePlacesPhotoPreviews
      .mockReturnValueOnce(throwError(() => new Error('Unavailable')))
      .mockReturnValueOnce(of([]));
    const editor = selectRace().componentInstance.photoEditor()!;

    editor.loadGooglePlacesPreviews();
    expect(editor.googlePlacesError()).toBe(true);
    expect(editor.googlePlacesLoading()).toBe(false);
    editor.loadGooglePlacesPreviews();
    expect(editor.googlePlacesError()).toBe(false);
    expect(editor.googlePlacesPreviews()).toEqual([]);
  });
});
