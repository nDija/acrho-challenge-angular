import { DOCUMENT, inject, InjectionToken } from '@angular/core';
import type { Race } from './core/api/acrho-api.service';


export function slug(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'course';
}

export function calendarPath(year: number) {
  return `/calendrier/${year}`;
}

export function standingsPath(year: number) {
  return `/classements/${year}`;
}

export function resultPath(year: number, race: Pick<Race, 'id' | 'name'>) {
  return `/resultats/${year}/${race.id}-${slug(race.name)}`;
}

export function parsePath(path: string) {
  const match = /^\/(calendrier|classements|resultats)\/(\d{4})(?:\/([a-z0-9-]+))?$/.exec(path);
  if (!match) return undefined;
  const [, view, season, part] = match;
  const id = /^(\d+)-.+/.exec(part ?? '');
  if ((view === 'calendrier' && part) || (view === 'resultats' && !id)) return undefined;
  return { view, year: Number(season), category: view === 'classements' ? part : undefined,
    raceId: view === 'resultats' ? Number(id![1]) : undefined };
}

export const PUBLIC_PATH = new InjectionToken<string>('Public path', {
  factory: () => inject(DOCUMENT).location?.pathname ?? '/',
});
