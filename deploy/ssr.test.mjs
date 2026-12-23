import test from 'node:test';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { publicServer } from './ssr.mjs';

function metadata(html, path, type) {
  const url = 'https://acrho.run' + path;
  assert.ok(html.includes('rel="canonical" href="' + url + '"'));
  assert.ok(html.includes('property="og:url" content="' + url + '"'));
  const graph = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
  assert.doesNotMatch(JSON.stringify(graph), /SportsEvent/);
  if (path === '/') assert.equal(graph[0]['@type'], 'WebSite');
  const page = graph.at(-1);
  assert.equal(page['@type'], type);
  assert.equal(page.url, url);
  assert.ok(page.description);
  return page.mainEntity;
}

test('anonymous SSR, cache, legacy links and maintenance', async t => {
  const temp = await mkdtemp(join(tmpdir(), 'acrho-'));
  const maintenance = join(temp, 'maintenance.json');
  t.after(() => rm(temp, {recursive:true}));
  await writeFile(maintenance, '{"enabled":false}');
  const listen = async server => {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    t.after(() => server.close());
    return 'http://127.0.0.1:' + server.address().port;
  };
  const race = {id:12, name:'La Foulée', status:'PUBLISHED', raceDate:'2026-03-01', city:'Tournai'};
  const categories = [{code:'V1', label:'Vétérans'}];
  const runner = {firstName:'Alice', lastName:'Test', category:'V1', score:{participations:12, resultPoints:80, bonusPoints:2}};
  const routes = [{id:6,label:'5 km',distanceM:5000,challenge:false},{id:7,label:'10 km',distanceM:10000,challenge:true}];
  const data = {
    'seasons/result-routes':routes.map(r => ({...r,raceId:12,total:r.id === 6 ? 21 : 1})),
    'standings/revision':1, seasons:[{year:2026,status:'OPEN'},{year:2001,status:'CLOSED'}], categories,
    'seasons/year/2001/races':[],
    'seasons/year/2026/races':[race, {...race,id:13,status:'PLANNED',name:'Prochaine Course'}], 'races/12':{...race,
      photo:{url:'https://thumb.wikimedia.org/960.jpg',mobileUrl:'https://thumb.wikimedia.org/500.jpg',
        sourceUrl:'https://commons.wikimedia.org/wiki/File:Scene.jpg',author:'Example',license:'CC0'},
      routes},
    'routes/7/results':{content:[{overallRank:1,runner,time:'00:42:00'}], total:1,page:0},
    'standings/page':{year:2026,categories,page:0,size:20,total:4535,entries:[
      {entry:{...runner,runnerId:1},rank:1},{entry:{...runner,runnerId:2,firstName:'Bob',category:'V2'},rank:2}]},
  };
  let reads = 0;
  let down = false;
  const api = await listen(createServer((req,res) => {
    if (down) return res.writeHead(503).end();
    if (req.url === '/actuator/health') return res.end('{"status":"UP"}');
    assert.equal(req.headers.cookie, undefined);
    const key = req.url.split('?')[0].slice('/api/v1/'.length);
    if (key === 'seasons') reads++;
    const page = Number(new URL(req.url, 'http://localhost').searchParams.get('page'));
    if (key === 'routes/6/results') {
      const firstName = page === 0 ? 'Claire' : 'Lucie';
      return res.end(JSON.stringify({content:[{overallRank:page*20+1,runner:{...runner,firstName}}],total:21,page}));
    }
    if (key === 'standings/page') {
      const params = new URL(req.url, 'http://localhost').searchParams;
      assert.equal(params.get('year'), '2026');
      assert.equal(params.get('size'), '20');
      if (page) return res.end(JSON.stringify({...data[key],page,entries:[
        {entry:{...runner,runnerId:21,firstName:'Marie'},rank:21}
      ]}));
      if (params.get('category') === 'v1') {
        return res.end(JSON.stringify({...data[key], total:1, entries:data[key].entries.slice(0,1)}));
      }
    }
    res.end(JSON.stringify(data[key]));
  }));
  const base = await listen(publicServer({api,maintenance}));
  async function html(path, status = 200) {
    const response = await fetch(base + path,{headers:{cookie:'private=secret'}});
    assert.equal(response.status,status,path);
    return response.text();
  };
  const home = await html('/');
  assert.match(home, /<title>Challenge ACRHO : calendrier, résultats et classements \| acrho\.run<\/title>/);
  assert.match(home, /<meta property="og:title" content="Challenge ACRHO : calendrier, résultats et classements \| acrho\.run"/);
  assert.match(home, /<meta property="og:description" content="Challenge ACRHO, courses sur route en Wallonie picarde : calendrier des joggings, résultats et classements par catégorie\."/);
  const list = metadata(home, '/', 'CollectionPage');
  assert.equal(list['@type'], 'ItemList');
  assert.deepEqual(list.itemListElement, [
    {'@type':'ListItem',position:1,name:race.name,url:'https://acrho.run/resultats/2026/12-la-foulee'}
  ]);
  await html('/');
  assert.equal(reads,1);
  data['standings/revision']++;
  await html('/');
  assert.equal(reads,2);
  const calendar = await html('/calendrier/2026');
  assert.match(calendar, /La Foulée/);
  assert.match(calendar, /Prochaine Course/);
  assert.deepEqual(metadata(calendar, '/', 'CollectionPage'), list);
  assert.equal(metadata(await html('/calendrier/2001'), '/calendrier/2001', 'CollectionPage'), undefined);
  assert.match(calendar, /<title>Calendrier ACRHO 2026/);
  await html('/resultats/2026/13-prochaine-course',404);
  const general = await html('/classements/2026');
  assert.match(general, /Bob/);
  assert.ok(general.includes('href="/classements/2026?page=2"'));
  const second = await html('/classements/2026?page=2');
  assert.match(second, /Marie/);
  assert.doesNotMatch(second, /Bob/);
  assert.ok(second.includes('href="/classements/2026"'));
  metadata(second, '/classements/2026?page=2', 'CollectionPage');
  const v1Second = await html('/classements/2026/v1?page=2');
  assert.ok(v1Second.includes('href="/classements/2026/v1?page=3"'));
  assert.ok(v1Second.includes('page=1&size=20&year=2026&category=v1'));
  assert.equal(await html('/classements/2026'), general);
  const category = await html('/classements/2026/v1');
  assert.deepEqual(metadata(category, '/classements/2026/v1', 'CollectionPage').itemListElement,
    [{'@type':'ListItem',position:1,name:'Alice Test'}]);
  assert.match(category, /Alice/);
  const stateTag = category.match(/<script[^>]+id="ng-state"[^>]*>(.*?)<\/script>/s);
  assert.ok(stateTag);
  assert.doesNotMatch(category.replace(stateTag[0], ''), /Bob/);
  const transferred = JSON.parse(stateTag[1]);
  const first = transferred['/api/v1/standings/page?page=0&size=20&year=2026&category=v1'];
  assert.equal(first.entries.length, 1);
  assert.equal(first.entries[0].entry.runnerId, 1);
  assert.doesNotMatch(category, /Bob/);
  assert.equal(transferred['/api/v1/seasons/year/2026/races'], undefined);
  const results = await html('/resultats/2026/12-la-foulee');
  for (const page of [calendar, category, results]) {
    assert.match(page, /<app-root[^>]* ngh="/);
    assert.match(page, /"__nghData__"/);
  }
  assert.match(results, /Alice/);
  const short = '/resultats/2026/12-la-foulee/5000m';
  assert.ok(results.includes('href="' + short + '"'));
  const firstShort = await html(short);
  assert.match(firstShort, /Claire/);
  assert.ok(firstShort.includes('href="' + short + '?page=2"'));
  const last = await html(short + '?page=2');
  assert.match(last, /Lucie/);
  assert.doesNotMatch(last, /Claire/);
  const keys = Object.keys(JSON.parse(last.match(/<script[^>]+id="ng-state"[^>]*>(.*?)<\/script>/s)[1]));
  assert.deepEqual(keys.filter(k => k.includes('/routes/')), ['/api/v1/routes/6/results?page=1&size=20&sort=overallRank,asc']);
  assert.match(last, /<title>[^<]*5 km · Page 2/);
  metadata(last, short + '?page=2', 'WebPage');
  assert.equal(await html(short), firstShort);
  for (const invalid of ['?page=0','?page=-2','?page=3','?page=2&page=3','?page=x','/bad']) {
    await html(short + invalid,404);
  }
  await html('/resultats/2026/12-la-foulee/123m',404);
  await html('/classements/2026?page=228',404);
  const notFound = await html('/bad',404);
  assert.match(notFound, /Page introuvable/);
  assert.match(notFound, /Revenir à l'accueil/);
  assert.match(notFound, /<meta name="robots" content="noindex">/);
  assert.match(await html('/classements/2026/inconnu',404), /Page introuvable/);
  const redirect = await fetch(base + short + '?page=1',{redirect:'manual'});
  assert.equal(redirect.status,301);
  assert.equal(redirect.headers.get('location'),short);
  assert.equal(metadata(results, '/resultats/2026/12-la-foulee', 'WebPage').itemListElement[0].name, 'Alice Test');
  assert.match(results, /<meta name="viewport"[^>]*>.*?<link rel="preload" as="image"/s);
  assert.match(results, /<link rel="preconnect" href="https:\/\/thumb.wikimedia.org"/);
  assert.match(results, /<link rel="preload" as="image"[^>]* media="\(max-width: 540px\)" href="https:\/\/thumb.wikimedia.org\/500.jpg"/);
  assert.match(results, /<link rel="preload" as="image"[^>]* media="not all and \(max-width: 540px\)" href="https:\/\/thumb.wikimedia.org\/960.jpg"/);
  assert.doesNotMatch(calendar, /rel="preload" as="image"[^>]*wikimedia/);
  assert.match(results, /<source[^>]*srcset="https:\/\/thumb.wikimedia.org\/500.jpg"/);
  assert.match(results, /<img[^>]*fetchpriority="high"[^>]*src="https:\/\/thumb.wikimedia.org\/960.jpg"/);
  assert.match(results, /Example · CC0/);
  const sitemap = await html('/sitemap.xml');
  assert.match(sitemap, /12-la-foulee/);
  assert.ok(sitemap.includes('<loc>https://acrho.run/</loc>'));
  assert.ok(sitemap.includes('/calendrier/2001'));
  assert.ok(!sitemap.includes('/calendrier/2026'));
  assert.ok(sitemap.includes(short + '?page=2</loc>'));
  assert.ok(!sitemap.includes(short + '?page=3'));
  await html('/resultats/2026/40-absente',404);
  await html('/classements/2026/inconnu',404);
  assert.match(await html('/?course=12'), /<app-root><\/app-root>/);
  down = true;
  const outage = await html('/calendrier/2026',503);
  assert.match(outage, /Maintenance en cours/);
  down = false;
  assert.match(await html('/calendrier/2026'), /<app-root/);
  await writeFile(maintenance, '{"enabled":true}');
  assert.equal(await html('/',503), outage);

  let manual = true;
  let up = true;
  let reloaded = false;
  let check;
  runInNewContext(outage.match(/<script>([\s\S]*?)<\/script>/)[1], {
    document: {hidden:false}, AbortSignal,
    setTimeout: fn => { check = fn; },
    location: {pathname:'/calendrier/2026', reload: () => { reloaded = true; }},
    fetch: async path => Response.json(path === '/maintenance.json' ? {enabled:manual} : {status:up?'UP':'DOWN'}),
  });
  await check();
  assert.equal(reloaded, false);
  manual = false;
  up = false;
  await check();
  assert.equal(reloaded, false);
  up = true;
  await check();
  assert.equal(reloaded, true);
});
