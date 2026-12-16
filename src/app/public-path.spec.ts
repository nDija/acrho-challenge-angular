import { describe, expect, it } from 'vitest';
import { pagePath, parsePath, routePath } from './public-path';

describe('public results URLs', () => {
  const base = '/resultats/2026/828-le-jogging-de-la-berliere';
  const short = {id: 837, distanceM: 3800};
  const challenge = {id: 836, distanceM: 10700, challenge: true};
  const routes = [short, challenge];

  it('keeps the existing link for the default and numbers pages from one', () => {
    expect(routePath(base, routes, challenge)).toBe(base);
    expect(routePath(base, [short], short)).toBe(base);
    const url = pagePath(routePath(base, routes, short), 3);
    expect(url).toBe(base + '/3800m?page=4');
    expect(parsePath(url + '&utm_source=test')).toMatchObject({raceId:828, course:'3800m', page:3});
    expect(parsePath('/classements/2026/a1?page=2')).toMatchObject({category:'a1', page:1});
  });

  it('distinguishes identical distances and missing distances', () => {
    const same = [...routes, {id: 838, distanceM: 3800}];
    expect(routePath(base, same, short)).toBe(base + '/3800m-837');
    expect(routePath(base, same, same[2])).toBe(base + '/3800m-838');
    expect(routePath(base, routes, {id: 840})).toBe(base + '/parcours-840');
  });

  it('rejects invalid page numbers and extra segments', () => {
    for (const suffix of ['?page=2.5', '?page=0', '?page=01', '?page=1&page=2', '/3800m/extra']) {
      expect(parsePath(base + suffix)).toBeUndefined();
    }
    expect(parsePath('/calendrier/2026?page=2')).toBeUndefined();
  });
});
