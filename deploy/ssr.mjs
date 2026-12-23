import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { parsePath, render, resultPath, routePath, routeSlug, pagePath, slug } from '../dist/acrho-challenge-angular/server/server.mjs';

const origin = 'https://acrho.run';
const dir = new URL(process.env.SITE_URL ?? '../dist/acrho-challenge-angular/browser/', import.meta.url);
const template = await readFile(new URL('index.csr.html', dir), 'utf8');
const maintenancePage = await readFile(new URL('maintenance.html', dir), 'utf8');
const notFoundPage = await readFile(new URL('404.html', dir), 'utf8');
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function structuredData({url, title, description, type, items}) {
  const site = {'@type':'WebSite', '@id':origin + '/#website', name:'acrho.run', url:origin + '/'};
  const page = {'@type':type, name:title, description, url, isPartOf:{'@id':site['@id']}};
  if (items.length) {
    page.mainEntity = {
      '@type':'ItemList',
      itemListElement:items.map((item, index) => ({'@type':'ListItem', position:index + 1, ...item})),
    };
  }
  return {'@context':'https://schema.org', '@graph':url === site.url ? [site, page] : [page]};
}

function runnerItem(runner) {
  return {name:[runner.firstName, runner.lastName].filter(Boolean).join(' ').trim()};
}

function photoHints(photo) {
  const allowed = value => {
    if (!value || !URL.canParse(value)) return false;
    const url = new URL(value);
    return ['https://thumb.wikimedia.org', 'https://upload.wikimedia.org'].includes(url.origin)
      && !url.username && !url.password && url.protocol === 'https:';
  };
  if (!allowed(photo?.url)) return '';
  const preload = (url, media) => '<link rel="preload" as="image" fetchpriority="high" referrerpolicy="no-referrer"' +
    (media ? ' media="' + media + '"' : '') + ' href="' + escape(url) + '">';
  const connect = '<link rel="preconnect" href="' + new URL(photo.url).origin + '">';
  if (!photo.mobileUrl) return connect + preload(photo.url);
  // Match the picture source exactly, including fractional viewport widths.
  return connect + (allowed(photo.mobileUrl) ? preload(photo.mobileUrl, '(max-width: 540px)') : '') +
    preload(photo.url, 'not all and (max-width: 540px)');
}

export function publicServer({api = 'http://127.0.0.1:8080', maintenance = new URL('maintenance.json', dir)} = {}) {
  const cache = new Map();
  const pending = new Map();
  let revision;
  async function get(path) {
    const response = await fetch(api + '/api/v1/' + path, {signal: AbortSignal.timeout(10000), redirect: 'error'});
    // Keep the existing sitemap available during a rolling upgrade from v1.4.2.
    if (path === 'seasons/result-routes' && [400,404].includes(response.status)) return [];
    if (!response.ok) throw new Error('Public API ' + response.status);
    return response.json();
  }

  async function page(path) {
    const route = parsePath(path);
    const pageIndex = route?.page ?? 0;
    const seasons = (await get('seasons')).filter(s => s.status !== 'DRAFT');
    const current = Number(new Intl.DateTimeFormat('fr', {year: 'numeric', timeZone: 'Europe/Brussels'}).format());
    const homeYear = seasons.find(s => s.year === current)?.year ?? seasons[0]?.year;
    const categories = await get('categories');
    if (path === '/sitemap.xml') {
      const urls = ['/'];
      const byRace = Map.groupBy(await get('seasons/result-routes'), r => r.raceId);
      for (const {year} of seasons) {
        if (year !== homeYear) urls.push('/calendrier/' + year);
        urls.push('/classements/' + year);
        for (const c of categories) urls.push('/classements/' + year + '/' + slug(c.code));
        const races = await get('seasons/year/' + year + '/races?status=PUBLISHED');
        for (const race of races) {
          if (race.status !== 'PUBLISHED') continue;
          const base = resultPath(year, race);
          const routes = byRace.get(race.id) ?? [];
          urls.push(base);
          for (const course of routes) {
            const link = routePath(base, routes, course);
            if (link !== base && course.total) urls.push(link);
            for (let i = 1; i * 20 < course.total; i++) urls.push(pagePath(link, i));
          }
        }
      }
      return {xml: true, ttl: 3600, body: '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        urls.map(url => '<url><loc>' + origin + escape(url) + '</loc></url>').join('') + '</urlset>'};
    }
    const year = route?.year ?? homeYear;
    const season = seasons.find(s => s.year === year);
    if (!season) return {status: path === '/' ? 503 : 404};
    const data = new Map([['/api/v1/seasons', seasons], ['/api/v1/categories', categories]]);
    async function load(key, params = '') {
      const value = await get(key + params);
      data.set('/api/v1/' + key, value);
      return value;
    }
    let hints = '';
    let title;
    let description;
    let type = 'CollectionPage';
    let items = [];
    // Home page title
    if (path === '/') {
      title = 'Challenge ACRHO : calendrier, résultats et classements';
      description = 'Challenge ACRHO, courses sur route en Wallonie picarde : calendrier des joggings, résultats et classements par catégorie.';
    } else {
      title = 'Calendrier ACRHO ' + year;
      description = 'Dates, lieux et résultats des courses du challenge ACRHO ' + year + '.';
    }
    if (route?.view === 'classements') {
      const category = categories.find(c => slug(c.code) === route.category);
      if (route.category && !category) return {status: 404};
      title = 'Classement ACRHO ' + year + (category ? ' · ' + category.label : ' · Général');
      description = title + ' avec les participations, points et bonus des coureurs.';
      const params = new URLSearchParams({page: String(pageIndex), size: '20', year: String(year)});
      if (category) params.set('category', route.category);
      const standings = await load('standings/page', '?' + params);
      if (pageIndex && pageIndex * 20 >= standings.total) return {status:404};
      items = standings.entries.map(({entry}) => runnerItem(entry)).filter(item => item.name);
    } else {
      const races = await load('seasons/year/' + year + '/races');
      if (route?.raceId != null) {
        const race = races.find(r => r.id === route.raceId && r.status === 'PUBLISHED');
        if (!race) return {status:404};
        const detail = await load('races/' + race.id);
        hints = photoHints(detail.photo);
        const selected = detail.routes.find(r => routeSlug(detail.routes, r) === route.course);
        if (!selected && (route.course || pageIndex || detail.routes.length)) return {status:404};
        const base = resultPath(year, race);
        const canonical = pagePath(selected ? routePath(base, detail.routes, selected) : base, pageIndex);
        if (path !== canonical) return {status:301, location:canonical};
        if (selected) {
          const results = await load('routes/' + selected.id + '/results', '?page=' + pageIndex + '&size=20&sort=overallRank,asc');
          if (pageIndex && pageIndex * 20 >= results.total) return {status:404};
          items = results.content.map(row => runnerItem(row.runner)).filter(item => item.name);
        }
        const distance = selected?.distanceM ? ' · ' + (selected.distanceM / 1000).toLocaleString('fr-BE') + ' km' : '';
        title = 'Résultats · ' + race.name + ' ' + year + distance;
        description = 'Classement, temps et points de la course ' + race.name + ' du ' + race.raceDate + distance + '.';
        type = 'WebPage';
      } else {
        items = races.filter(race => race.status === 'PUBLISHED')
          .sort((a,b) => b.raceDate.localeCompare(a.raceDate))
          .map(race => ({name:race.name, url:origin + resultPath(year, race)}));
      }
    }
    const url = origin + (route?.view === 'calendrier' && year === homeYear ? '/' : path);
    if (pageIndex) {
      title += ' · Page ' + (pageIndex + 1);
      description += ' Page ' + (pageIndex + 1) + '.';
    }
    title += ' | acrho.run';
    const schema = structuredData({url, title, description, type, items});
    const tags = hints + '<title>' + escape(title) + '</title><link rel="canonical" href="' + url + '">' +
      '<meta name="description" content="' + escape(description) + '">' +
      Object.entries({title, description, url}).map(([key,value]) => '<meta property="og:' + key + '" content="' + escape(value) + '">').join('') +
      '<script type="application/ld+json">' + JSON.stringify(schema).replaceAll('<', '\\u003c') + '</script>';
    const document = template.replace(/<meta\s+property="og:(title|description|url)"[^>]*>/g, '')
      .replace(/<title>.*?<\/title>/, () => tags);
    const body = await render(document, path, data);
    return {body, ttl:season.status === 'CLOSED' ? 86400 : route?.view === 'classements' ? 300 : 3600};
  }

  async function cached(path) {
    const rev = await get('standings/revision');
    if (revision !== rev) {
      cache.clear();
      revision = rev;
    }
    const hit = cache.get(path);
    if (hit?.expires > Date.now()) return hit;
    const key = rev + ':' + path;
    if (pending.has(key)) return pending.get(key);
    if (pending.size >= 8) return {status:503};
    const task = page(path).then(result => {
      if (result.ttl && rev === revision) {
        if (cache.size >= 128) cache.delete(cache.keys().next().value);
        cache.set(path, {...result, expires:Date.now() + result.ttl * 1000});
      }
      return result;
    }).finally(() => pending.delete(key));
    pending.set(key, task);
    return task;
  }

  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    try {
      if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405).end();
      const url = new URL(req.url, origin);
      const path = url.pathname;
      if (JSON.parse(await readFile(maintenance, 'utf8')).enabled) {
        return res.writeHead(503, {'Retry-After':'300'}).end(maintenancePage);
      }
      if (path === '/' && url.searchParams.has('course')) return res.end(template);
      if (path !== '/' && path !== '/sitemap.xml' && !parsePath(path)) {
        return res.writeHead(404).end(notFoundPage);
      }
      let key = path;
      if (url.searchParams.has('page')) {
        const route = parsePath(path + url.search);
        if (!route) return res.writeHead(404).end(notFoundPage);
        if (!route.page) return res.writeHead(301, {Location:path}).end();
        key = pagePath(path, route.page);
      }
      const result = await cached(key);
      if (result.xml) res.setHeader('Content-Type','application/xml; charset=utf-8');
      if (result.location) res.setHeader('Location', result.location);
      const body = result.body ?? (result.status === 404 ? notFoundPage : 'Page indisponible');
      res.writeHead(result.status ?? 200).end(body);
    } catch (error) {
      console.error(error);
      if (!res.headersSent && !req.url.startsWith('/sitemap.xml')) {
        // Check only on rendering failure to avoid an extra request on healthy pages.
        const healthy = await fetch(api + '/actuator/health', {signal: AbortSignal.timeout(2500)})
          .then(async response => response.ok && (await response.json()).status === 'UP')
          .catch(() => false);
        if (!healthy) return res.writeHead(503, {'Retry-After':'15'}).end(maintenancePage);
      }
      if (!res.headersSent) res.writeHead(503, {'Retry-After':'60'});
      res.end(template);
    }
  });
}

if (import.meta.main) {
  publicServer({api:process.env.API_ORIGIN, maintenance:process.env.MAINTENANCE_FILE})
    .listen(Number(process.env.PORT ?? 4000), process.env.HOST ?? '127.0.0.1');
}
