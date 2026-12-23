// SEO service that determines page titles and descriptions based on the current route
import { DOCUMENT, inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import type { Language } from './core/i18n/translations';

export type PageType = 'home' | 'calendar' | 'standings' | 'runner';

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private format(template: string, params: Record<string, string>): string {
    let result = template;
    for (const [key, value] of Object.entries(params)) {
      result = result.split(`{${key}}`).join(value);
    }
    return result;
  }

  private readonly titles: Record<Language, Record<PageType, string>> = {
    fr: {
      home: 'Challenge ACRHO : calendrier, résultats et classements',
      calendar: 'Calendrier ACRHO {year}',
      standings: 'Classements ACRHO {year}',
      runner: 'Fiche coureur · {runnerName}',
    },
    en: {
      home: 'ACRHO Challenge: calendar, results and standings',
      calendar: 'ACRHO Calendar {year}',
      standings: 'ACRHO Standings {year}',
      runner: 'Runner profile · {runnerName}',
    },
    nl: {
      home: 'ACRHO Challenge: kalender, resultaten en standings',
      calendar: 'ACRHO Kalender {year}',
      standings: 'ACRHO Standings {year}',
      runner: 'Loperprofiel · {runnerName}',
    },
    de: {
      home: 'ACRHO Challenge: Kalender, Ergebnisse und Ranglisten',
      calendar: 'ACRHO Kalender {year}',
      standings: 'ACRHO Ranglisten {year}',
      runner: 'Läuferprofil · {runnerName}',
    },
    es: {
      home: 'Desafío ACRHO: calendario, resultados y clasificaciones',
      calendar: 'Calendario ACRHO {year}',
      standings: 'Clasificaciones ACRHO {year}',
      runner: 'Perfil de corredor · {runnerName}',
    },
  } as Record<Language, Record<PageType, string>>;

  private readonly descriptions: Record<Language, Record<PageType, string>> = {
    fr: {
      home: 'Challenge ACRHO, courses sur route en Wallonie picarde : calendrier des joggings, résultats et classements par catégorie.',
      calendar: 'Calendrier des courses ACRHO {year} en Wallonie picarde. Dates, lieux, inscriptions et résultats.',
      standings: 'Classements généraux et par catégorie du challenge ACRHO {year}. Découvrez votre position dans le classement général.',
      runner: 'Fiche du coureur {runnerName} avec ses résultats, classements et statistiques sur acrho.run.',
    },
    en: {
      home: 'ACRHO Challenge road races in Picardy: race calendar, results and category standings.',
      calendar: 'ACRHO road race calendar in Picardy for {year}. Dates, locations, registrations and results.',
      standings: 'General and category standings for ACRHO Challenge {year}. Find your position in the overall ranking.',
      runner: 'Runner profile {runnerName} with results, rankings and statistics on acrho.run.',
    },
    nl: {
      home: 'ACRHO Challenge wedstrijden in Picardie: racaleider, resultaten en categorieklassementen.',
      calendar: 'ACRHO wedstrijdenkalender in Picardie voor {year}. Data, locaties, inschrijvingen en resultaten.',
      standings: 'Algemene en categorieklassementen voor ACRHO Challenge {year}. Vind uw positie in de algemene rangschikking.',
      runner: 'Loperprofiel {runnerName} met resultaten, rangschikkingen en statistieken op acrho.run.',
    },
    de: {
      home: 'ACRHO Challenge-Strecken in Picardie: Laufkalender, Ergebnisse und Kategorieranglisten.',
      calendar: 'ACRHO-Laufkalender in Picardie für {year}. Termine, Orte, Registrierungen und Ergebnisse.',
      standings: 'Allgemeine und Kategorieranglisten für ACRHO Challenge {year}. Finden Sie Ihre Position in der Gestrangliste.',
      runner: 'Läuferprofil {runnerName} mit Ergebnissen, Ranglisten und Statistiken auf acrho.run.',
    },
    es: {
      home: 'Carreras de ruta del Desafío ACRHO en Picardía: calendario, resultados y clasificaciones por categoría.',
      calendar: 'Calendario de carreras ACRHO en Picardía para {year}. Fechas, lugares, registros y resultados.',
      standings: 'Clasificaciones generales y por categoría del Desafío ACRHO {year}. Encuentre su posición en el ranking general.',
      runner: 'Perfil de corredor {runnerName} con resultados, clasificaciones y estadísticas en acrho.run.',
    },
  } as Record<Language, Record<PageType, string>>;

  updateMeta(language: Language, view: string, year?: number, runnerName?: string) {
    const pageType = view === 'calendar' ? 'calendar' :
                     view === 'classements' ? 'standings' :
                     view === 'runner' ? 'runner' : 'home';
    
    const title = this.titles[language]?.[pageType] ?? '';
    const description = this.descriptions[language]?.[pageType] ?? '';

    // Format title
    const titleStr = this.format(title, { 
      year: String(year ?? ''),
      runnerName: runnerName ?? '',
    });

    // Update title - works both client and server via document.title
    this.document.title = titleStr;

    // Update meta description if it exists (browser only)
    if (!this.isBrowser) return;
    const descMeta = this.document.querySelector('meta[name="description"]');
    if (descMeta) {
      const descStr = this.format(description, { 
        year: String(year ?? ''),
        runnerName: runnerName ?? '',
      });
      descMeta.setAttribute('content', descStr);
    }
  }
}