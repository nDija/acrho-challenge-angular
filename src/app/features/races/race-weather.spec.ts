import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AcrhoApi, type Race } from '../../core/api/acrho-api.service';
import { LanguageService } from '../../core/i18n/language.service';
import { RaceWeather } from './race-weather';

describe('RaceWeather', () => {
  const race: Race = { id: 42, seasonId: 7, name: 'Spring race', raceDate: '2026-05-11', city: ' Tournai ' };
  const geocodingUrl = 'https://geocoding-api.open-meteo.com/v1/search';
  const forecastUrl = 'https://api.open-meteo.com/v1/forecast';
  const api = { race: vi.fn() };
  let http: HttpTestingController;

  beforeEach(() => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-05-10T12:00:00Z'));
    api.race.mockReset();
    api.race.mockReturnValue(of({
      routes: ['11:30', '09:15:00', '09:15', '10:00', '12:00', '13:00', '14:00', null]
        .map(startTime => ({ startTime })),
    }));
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: AcrhoApi, useValue: api },
        { provide: LanguageService, useValue: { locale: () => 'en-US', t: (value: string) => value } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    http.verify();
  });

  function render(input = race, compact = false) {
    const fixture = TestBed.createComponent(RaceWeather);
    fixture.componentRef.setInput('race', input);
    fixture.componentRef.setInput('compact', compact);
    fixture.detectChanges();
    return fixture;
  }

  function geocode() {
    const request = http.expectOne(req => req.url === geocodingUrl);
    expect(request.request.params.get('name')).toBe('Tournai');
    expect(request.request.params.get('countryCode')).toBe('BE');
    request.flush({ results: [{ latitude: 50.6, longitude: 3.39 }] });
    return http.expectOne(req => req.url === forecastUrl);
  }

  function weather() {
    return {
      hourly: {
        time: ['09', '10', '11', '12', '13'].map(hour => race.raceDate + 'T' + hour + ':00'),
        temperature_2m: [12.6, 14, 15, 16, null],
        precipitation_probability: [0, null, 35, null, null],
        weather_code: [61, 999, null, null, null],
        cloud_cover: [90, 20, 60, 80, null],
      },
    };
  }

  it('shows sorted unique departures, skips missing temperatures and uses cloud cover as a fallback', () => {
    const fixture = render();
    expect(fixture.nativeElement.querySelector('small')).toBeNull();
    const forecast = geocode();
    expect(forecast.request.params.get('start_date')).toBe(race.raceDate);
    expect(forecast.request.params.get('end_date')).toBe(race.raceDate);
    expect(forecast.request.params.get('timezone')).toBe('Europe/Brussels');
    expect(forecast.request.params.get('latitude')).toBe('50.6');
    forecast.flush(weather());
    fixture.detectChanges();

    const rows: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('small'));
    expect(rows).toHaveLength(4);
    expect(rows[0].textContent).toMatch(/09:15.*Pluie ou averses.*13.*0 %.*Open-Meteo/s);
    expect(rows[1].textContent).toMatch(/10:00.*Couverture nuageuse 20 %.*14/s);
    expect(rows[1].textContent).not.toContain('Risque');
    expect(rows[2].textContent).toMatch(/11:30.*Couverture nuageuse 60 %.*35 %/s);
    expect(rows[3].textContent).toMatch(/12:00.*Couverture nuageuse 80 %/s);
    const icons = rows.slice(1).map(row => row.querySelector('[aria-hidden="true"]')?.textContent);
    expect(new Set(icons).size).toBe(3);
  });

  it('shows the first forecast and an accessible icon in compact mode, reusing a normalized cached result', () => {
    const fixture = render(race, true);
    geocode().flush(weather());
    fixture.detectChanges();

    const summary = fixture.nativeElement.querySelector('.forecast-summary');
    expect(summary.textContent).toContain('13');
    expect(summary.querySelector('[role="img"]').getAttribute('aria-label')).toBe('Pluie ou averses');
    expect(fixture.nativeElement.querySelector('small')).toBeNull();

    fixture.componentRef.setInput('race', { ...race, city: 'TOURNAI' });
    fixture.detectChanges();
    expect(api.race).toHaveBeenCalledExactlyOnceWith(race.id);
    expect(fixture.nativeElement.querySelector('.forecast-summary').textContent).toContain('13');
  });

  it('renders a temperature without an icon when condition data is absent', () => {
    const fixture = render(race, true);
    geocode().flush({ hourly: {
      time: [race.raceDate + 'T09:00'],
      temperature_2m: [12],
      precipitation_probability: [],
    } });
    fixture.detectChanges();

    const summary = fixture.nativeElement.querySelector('.forecast-summary');
    expect(summary.textContent).toContain('12');
    expect(summary.querySelector('[role="img"]')).toBeNull();
  });

  it.each([
    { city: ' ' }, { raceDate: 'invalid' }, { raceDate: '2026-05-09' }, { raceDate: '2026-05-26' },
  ])('skips a race outside the forecast criteria (%j)', changes => {
    const fixture = render({ ...race, ...changes }, true);
    expect(api.race).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('.forecast-summary')).toBeNull();
  });

  it('skips forecast requests without departures or coordinates', () => {
    api.race.mockReturnValueOnce(of({ routes: [{ startTime: null }] }));
    const fixture = render();
    http.expectNone(req => req.url === geocodingUrl);

    fixture.componentRef.setInput('race', { ...race, id: 43 });
    fixture.detectChanges();
    http.expectOne(req => req.url === geocodingUrl).flush({});
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('small')).toBeNull();
  });

  it('retries a failed request and refreshes the forecast after the cache expires', () => {
    const fixture = render();
    http.expectOne(req => req.url === geocodingUrl).flush(null, {
      status: 503, statusText: 'Service Unavailable',
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('small')).toBeNull();

    fixture.componentRef.setInput('race', { ...race });
    fixture.detectChanges();
    geocode().flush(weather());
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('small')).not.toBeNull();

    vi.mocked(Date.now).mockReturnValue(Date.parse('2026-05-10T12:30:00Z'));
    fixture.componentRef.setInput('race', { ...race });
    fixture.detectChanges();
    geocode().flush(weather());
    expect(api.race).toHaveBeenCalledTimes(3);
  });
});
