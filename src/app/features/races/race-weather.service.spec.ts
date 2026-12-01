import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RaceWeatherService } from './race-weather.service';

describe('RaceWeatherService', () => {
  const geocodingUrl = 'https://geocoding-api.open-meteo.com/v1/search';
  const archiveUrl = 'https://archive-api.open-meteo.com/v1/archive';
  const raceDate = '2025-05-11';
  const location = { name: 'Péruwelz', latitude: 50.51, longitude: 3.59 };
  const dailyWeather = {
    temperature_2m_mean: [13.5],
    precipitation_sum: [0],
    wind_speed_10m_max: [18],
  };
  let service: RaceWeatherService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(RaceWeatherService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads and caches weather by normalized city and race date', async () => {
    const result = firstValueFrom(service.forRace('  Péruwelz ', raceDate));
    const geocoding = http.expectOne(request => request.url === geocodingUrl);
    expect(geocoding.request.params.get('name')).toBe('Péruwelz');
    expect(geocoding.request.params.get('countryCode')).toBe('BE');
    geocoding.flush({ results: [location, { ...location, name: 'Tournai' }] });

    const archive = http.expectOne(request => request.url === archiveUrl);
    expect(archive.request.params.get('latitude')).toBe('50.51');
    expect(archive.request.params.get('start_date')).toBe(raceDate);
    expect(archive.request.params.get('end_date')).toBe(raceDate);
    expect(archive.request.params.get('timezone')).toBe('Europe/Brussels');
    archive.flush({ daily: dailyWeather });

    const expected = { temperature: 13.5, precipitation: 0, wind: 18 };
    await expect(result).resolves.toEqual(expected);
    await expect(firstValueFrom(service.forRace('PERUWELZ', raceDate))).resolves.toEqual(expected);

    const anotherDate = '2025-06-08';
    const anotherResult = firstValueFrom(service.forRace('Péruwelz', anotherDate));
    const otherArchive = http.expectOne(request => request.url === archiveUrl);
    expect(otherArchive.request.params.get('start_date')).toBe(anotherDate);
    otherArchive.flush({ daily: { ...dailyWeather, temperature_2m_mean: [20] } });
    await expect(anotherResult).resolves.toEqual({ ...expected, temperature: 20 });
  });

  it('skips the archive request when geocoding returns multiple exact matches', async () => {
    const result = firstValueFrom(service.forRace('Péruwelz', raceDate));
    http.expectOne(request => request.url === geocodingUrl).flush({
      results: [location, { ...location, latitude: 50.6 }],
    });

    await expect(result).resolves.toBeNull();
  });

  it('returns null when the archive is missing a weather reading', async () => {
    const result = firstValueFrom(service.forRace('Péruwelz', raceDate));
    http.expectOne(request => request.url === geocodingUrl).flush({ results: [location] });
    http.expectOne(request => request.url === archiveUrl).flush({
      daily: { ...dailyWeather, wind_speed_10m_max: [null] },
    });

    await expect(result).resolves.toBeNull();
  });

  it('returns null when geocoding fails', async () => {
    const result = firstValueFrom(service.forRace('Péruwelz', raceDate));
    http.expectOne(request => request.url === geocodingUrl).flush(null, {
      status: 503,
      statusText: 'Service Unavailable',
    });

    await expect(result).resolves.toBeNull();
  });
});
