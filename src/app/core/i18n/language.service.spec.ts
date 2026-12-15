import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageService } from './language.service';

describe('LanguageService', () => {
  let page: Document;
  let stylesheet: HTMLLinkElement;

  beforeEach(() => {
    localStorage.removeItem('acrho-language');
    localStorage.removeItem('acrho-theme');
    page = document.implementation.createHTMLDocument();
    stylesheet = page.createElement('link');
    stylesheet.id = 'material-theme';
    page.head.append(stylesheet);
    TestBed.configureTestingModule({ providers: [{ provide: DOCUMENT, useValue: page }] });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.removeItem('acrho-language');
    localStorage.removeItem('acrho-theme');
  });

  it('restores saved preferences and updates the document and API error messages', async () => {
    localStorage.setItem('acrho-language', 'de');
    localStorage.setItem('acrho-theme', 'rose-red');
    const service = TestBed.inject(LanguageService);

    await service.initialize();
    TestBed.tick();

    expect(service.locale()).toBe('de');
    expect(service.t('Erreur API (503)')).toBe('API-Fehler (503)');
    expect(service.t('Untranslated text')).toBe('Untranslated text');
    expect(service.t(null)).toBe('');
    expect(page.documentElement.lang).toBe('de');
    expect(page.documentElement.dataset['acrhoTheme']).toBe('rose-red');
    expect(stylesheet.getAttribute('href')).toBe('assets/material-themes/rose-red.css');
  });

  it('persists the acrho.org palette and reuses the default Material stylesheet', () => {
    const service = TestBed.inject(LanguageService);
    service.setTheme('acrho-org');
    TestBed.tick();
    expect(localStorage.getItem('acrho-theme')).toBe('acrho-org');
    expect(page.documentElement.dataset['acrhoTheme']).toBe('acrho-org');
    expect(stylesheet.getAttribute('href')).toBe('assets/material-themes/azure-blue.css');
  });

  it('switches back to the embedded default theme without fetching it again', () => {
    const embedded = page.createElement('style');
    embedded.id = 'default-material-theme';
    page.head.prepend(embedded);
    const service = TestBed.inject(LanguageService);
    service.setTheme('rose-red');
    TestBed.tick();
    expect(embedded.media).toBe('not all');
    expect(stylesheet.getAttribute('href')).toBe('assets/material-themes/rose-red.css');
    service.setTheme('azure-blue');
    TestBed.tick();
    expect(embedded.media).toBe('all');
    expect(stylesheet.hasAttribute('href')).toBe(false);
  });

  it.each([
    ['art-x-hvy', 'fr', 'art-x-hvy', 'valyrian-red', 'cyan-orange'],
    ['tlh', 'en', 'tlh', 'klingon-red', 'azure-blue'],
    ['en-x-tengwar', 'en', 'en', 'elvish-emerald', 'azure-blue'],
  ])('applies the automatic theme and locale for %s', async (language, locale, htmlLang, theme, materialTheme) => {
    const service = TestBed.inject(LanguageService);
    service.setTheme('dark');

    expect(await service.setLanguage(language)).toBe(true);
    TestBed.tick();

    expect(service.locale()).toBe(locale);
    expect(service.theme()).toBe('auto');
    expect(page.documentElement.lang).toBe(htmlLang);
    expect(page.documentElement.dataset['acrhoLanguage']).toBe(language);
    expect(page.documentElement.dataset['acrhoTheme']).toBe(theme);
    expect(stylesheet.getAttribute('href')).toBe('assets/material-themes/' + materialTheme + '.css');
    expect(localStorage.getItem('acrho-language')).toBe(language);
    expect(localStorage.getItem('acrho-theme')).toBe('auto');
  });

  it('keeps the most recent language selection when dictionaries load concurrently', async () => {
    const service = TestBed.inject(LanguageService);
    const earlier = service.setLanguage('nl');
    const latest = service.setLanguage('es');

    expect(await Promise.all([earlier, latest])).toEqual([false, true]);
    expect(service.locale()).toBe('es');
    expect(service.t('Erreur API (404)')).toBe('Error de la API (404)');
    expect(await service.setLanguage('unsupported')).toBe(false);
    expect(await service.setLanguage('es')).toBe(false);
    expect(localStorage.getItem('acrho-language')).toBe('es');
  });

  it('falls back to French and still applies changes when storage is unavailable', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('Storage unavailable'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Storage unavailable'); });
    const service = TestBed.inject(LanguageService);

    await service.initialize();

    expect(service.language()).toBe('fr');
    expect(service.theme()).toBe('auto');
    expect(await service.setLanguage('en')).toBe(true);
    expect(service.t('Erreur API')).toBe('API error');
    service.setTheme('dark');
    expect(service.theme()).toBe('dark');
    expect(await service.setLanguage('fr')).toBe(true);
    expect(service.t('Erreur API')).toBe('Erreur API');
  });
});
