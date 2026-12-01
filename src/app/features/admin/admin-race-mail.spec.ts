import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AcrhoApi, type AdminRace, type RacePhoto } from '../../core/api/acrho-api.service';
import { AdminRaceMail } from './admin-race-mail';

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
    seasons: vi.fn(), adminRaces: vi.fn(), findOrDiscoverAdminRacePhoto: vi.fn(),
    adminRacePhotoCandidates: vi.fn(), adminUnsplashPhotoCandidates: vi.fn(),
    adminGooglePlacesPhotoPreviews: vi.fn(), selectAdminUnsplashPhoto: vi.fn(),
    enableRacePhotoMailAccess: vi.fn(), sendRaceResultsTest: vi.fn(),
  };
  let http: HttpTestingController;

  beforeEach(() => {
    vi.resetAllMocks();
    api.seasons.mockReturnValue(of([{ id: 1, year: 2024 }, { id: 2, year: 2025 }]));
    api.adminRaces.mockReturnValue(of([race, { ...race, id: 43, status: 'CANCELLED' }]));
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

    mail.loadPhotoCandidates();
    expect(mail.photoLoading()).toBe(true);
    mail.selectRace('');
    pending.next([]);
    pending.complete();

    expect(mail.photoLoading()).toBe(false);
    expect(mail.photoCandidates()).toBeNull();
  });

  it('trims Unsplash queries and uses the selected photo in the mail', () => {
    const candidate = { id: 'new-photo', photo: { ...illustration, url: 'https://images.example.test/selected.jpg' } };
    api.adminUnsplashPhotoCandidates.mockReturnValue(of([candidate]));
    api.selectAdminUnsplashPhoto.mockReturnValue(of(candidate.photo));
    const { componentInstance: mail } = selectRace();

    mail.loadUnsplashCandidates('  Tournai  ');
    expect(api.adminUnsplashPhotoCandidates).toHaveBeenCalledWith(42, 'Tournai');
    expect(mail.unsplashCandidates()).toEqual([candidate]);
    mail.choosePhoto(candidate);
    expect(api.selectAdminUnsplashPhoto).toHaveBeenCalledWith(42, 'new-photo');
    expect(mail.photoNotice()?.success).toBe(true);
    expect(mail.photoResult()?.photo).toEqual(candidate.photo);
  });

  it('surfaces a Google Places failure and clears it on retry', () => {
    api.adminGooglePlacesPhotoPreviews
      .mockReturnValueOnce(throwError(() => new Error('Unavailable')))
      .mockReturnValueOnce(of([]));
    const { componentInstance: mail } = selectRace();

    mail.loadGooglePlacesPreviews();
    expect(mail.googlePlacesError()).toBe(true);
    expect(mail.googlePlacesLoading()).toBe(false);
    mail.loadGooglePlacesPreviews();
    expect(mail.googlePlacesError()).toBe(false);
    expect(mail.googlePlacesPreviews()).toEqual([]);
  });
});
