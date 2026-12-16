import { DOCUMENT, inject, InjectionToken } from '@angular/core';
import type { Race, RouteInfo } from './core/api/acrho-api.service';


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

type Course = Pick<RouteInfo, 'id' | 'distanceM' | 'challenge'>;

export function defaultRoute(routes: Course[]) {
  return routes.find(route => route.challenge) ?? routes[0];
}

export function routeSlug(routes: Course[], route: Course) {
  if (route.id === defaultRoute(routes)?.id) return '';
  if (!route.distanceM) return 'parcours-' + route.id;
  const duplicate = routes.some(r => r.id !== route.id && r.distanceM === route.distanceM);
  return route.distanceM + 'm' + (duplicate ? '-' + route.id : '');
}

export function routePath(base: string, routes: Course[], route: Course) {
  const suffix = routeSlug(routes, route);
  return suffix ? base + '/' + suffix : base;
}

export function pagePath(base: string, index: number) {
  return index ? base + '?page=' + (index + 1) : base;
}

export function parsePath(value: string) {
  const [path, query] = value.split('?');
  const pages = new URLSearchParams(query).getAll('page');
  if (pages.length > 1 || (pages.length && !/^[1-9]\d{0,6}$/.test(pages[0]))) return undefined;
  const page = Number(pages[0] ?? 1) - 1;
  const match = /^\/(calendrier|classements|resultats)\/(\d{4})(?:\/([a-z0-9-]+))?(?:\/([a-z0-9-]+))?$/.exec(path);
  if (!match) return undefined;
  const [, view, season, part, course] = match;
  if ((course && view !== 'resultats') || (view === 'calendrier' && pages.length)) return undefined;
  const id = /^(\d+)-.+/.exec(part ?? '');
  if ((view === 'calendrier' && part) || (view === 'resultats' && !id)) return undefined;
  return { view, year: Number(season), page, course:course ?? '', category: view === 'classements' ? part : undefined,
    raceId: view === 'resultats' ? Number(id![1]) : undefined };
}

export const PUBLIC_PATH = new InjectionToken<string>('Public path', {
  factory: () => {
    const location = inject(DOCUMENT).location;
    return location ? location.pathname + location.search : '/';
  },
});
