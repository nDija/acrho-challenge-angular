import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { AdminClubs } from './admin-clubs';

const url = '/api/v1/admin/clubs';
const data = {
  year: 2026, years: [2026, 2025],
  clubs: ['Tri Gt', 'Trigt', 'Étoile'].map((name, i) => ({
    profileStatus: ['DRAFT', 'MISSING', 'PUBLISHED'][i],
    id: i + 1, name, normalized: name.toLowerCase(), runners: 25, results: 38, registrations: 27,
  })),
  suggestions: [{ first: 1, second: 2, common: 7, reason: 'SPELLING' }],
  aliases: [{ owner: 3, root: 3, name: 'Les Astres' }],
  history: [], ignored: [],
};
let http: HttpTestingController;
beforeEach(() => {
  TestBed.configureTestingModule({providers: [provideHttpClient(), provideHttpClientTesting()]});
  http = TestBed.inject(HttpTestingController);
});
afterEach(() => http.verify());

function setup() {
  const fixture = TestBed.createComponent(AdminClubs);
  http.expectOne(r => r.url.endsWith(url)).flush(data);
  fixture.detectChanges();
  const el: HTMLElement = fixture.nativeElement;
  const dialog = el.querySelector('dialog')!;
  dialog.showModal ??= () => dialog.setAttribute('open', '');
  dialog.close ??= () => dialog.removeAttribute('open');
  function click(text: string) {
    const button = Array.from(el.querySelectorAll('button')).find(b => b.textContent.trim().startsWith(text));
    expect(button, text).toBeDefined();
    button!.click();
    fixture.detectChanges();
  }
  return { fixture, el, click };
}

it('publishes the shared profile without a season parameter', async () => {
  const {fixture, el, click} = setup();
  HTMLDialogElement.prototype.showModal ??= function () { this.setAttribute('open', ''); };
  click('Fiche du club');
  const path = url + '/1/profile';
  http.expectOne(r => r.urlWithParams.endsWith(path)).flush({published: false, locality: 'Ath'});
  fixture.detectChanges();
  await fixture.whenStable();
  const form = el.querySelector('form')!;
  expect(form.querySelector<HTMLInputElement>('[name=locality]')!.value).toBe('Ath');
  const color = form.querySelector<HTMLInputElement>('[name=logoBackground]')!;
  color.value = '#012345';
  color.dispatchEvent(new Event('input'));
  form.querySelector<HTMLInputElement>('[name=published]')!.click();
  form.dispatchEvent(new Event('submit'));
  const request = http.expectOne(r => r.method === 'PUT' && r.urlWithParams.endsWith(path));
  expect(request.request.body).toMatchObject({published: true, locality: 'Ath', logoBackground: '#012345'});
  request.flush(null);
  fixture.detectChanges();
  expect(el.textContent).toContain('Fiche publiée.');
  expect(el.querySelector('.profile-status')?.textContent).toBe('Publiée');
});

it('previews a logo without saving, replacing the email or changing publication', async () => {
  const {fixture, el, click} = setup();
  HTMLDialogElement.prototype.showModal ??= function () { this.setAttribute('open', ''); };
  click('Fiche du club');
  const path = url + '/1/profile';
  const website = 'https://cocoach.be/';
  const logo = website + 'images/Logo_cocoach_2023.png';
  http.expectOne(r => r.url.endsWith(path)).flush({published: false, website, email: 'old@example.org'});
  fixture.detectChanges();
  await fixture.whenStable();
  click('Préremplir la fiche');
  await fixture.whenStable();
  click('Rechercher');
  const preview = http.expectOne(r => r.method === 'POST' && r.url.endsWith(path + '/preview'));
  expect(preview.request.body).toEqual({name: 'Tri Gt', website, ai: false});
  preview.flush({sources: [website], warnings: [], suggestions: [
    {field: 'logoUrl', value: logo, source: website, ai: false},
    {field: 'email', value: 'info@cocoach.be', source: website, ai: false},
  ]});
  fixture.detectChanges();
  expect(el.querySelector('app-club-prefill img')?.getAttribute('src')).toBe(logo);
  el.querySelector<HTMLInputElement>('app-club-prefill article input')!.click();
  fixture.detectChanges();
  click('Appliquer la sélection');
  await fixture.whenStable();
  http.expectNone(r => r.method === 'PUT');
  click('Enregistrer');
  const save = http.expectOne(r => r.method === 'PUT' && r.url.endsWith(path));
  expect(save.request.body).toMatchObject({published: false, logoUrl: logo, email: 'old@example.org'});
  save.flush(null);
});

it('scopes the directory, preview, confirmation and refresh to the chosen season', () => {
  const {fixture, el, click} = setup();
  const season = el.querySelector<HTMLSelectElement>('select[aria-label="Saison"]')!;
  season.value = '2025';
  season.dispatchEvent(new Event('change'));
  http.expectOne(r => r.params.get('year') === '2025').flush({...data, year: 2025});
  fixture.detectChanges();
  click('Doublons');
  click('Conserver Tri Gt');
  const preview = http.expectOne(r => r.url.endsWith(url + '/preview'));
  expect(preview.request.body.year).toBe(2025);
  preview.flush({revision: 'season', seasons: []});
  fixture.detectChanges();
  expect(el.querySelector('dialog h2')?.textContent).toContain('2025');
  click('Confirmer');
  const save = http.expectOne(r => r.method === 'POST');
  expect(save.request.body).toMatchObject({year: 2025, revision: 'season'});
  save.flush(null);
  http.expectOne(r => r.params.get('year') === '2025').flush({...data, year: 2025});
});

it('searches normalized names and aliases without changing the official name', () => {
  const {fixture, el} = setup();
  const box = el.querySelector('input')!;
  for (const q of ['etoile', 'astres']) {
    box.value = q;
    box.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(el.querySelectorAll('article')).toHaveLength(1);
    expect(el.querySelector('article strong')?.textContent).toBe('Étoile');
  }
});

it('previews the chosen direction and requires a fresh revision after a conflict', () => {
  const {fixture, el, click} = setup();
  click('Doublons');
  click('Conserver Tri Gt');
  expect(el.querySelector('dialog [mat-flat-button]')).toBeNull();
  const preview = http.expectOne(r => r.url.endsWith(url + '/preview'));
  expect(preview.request.body).toMatchObject({source: 2, target: 1, action: 'MERGE'});
  preview.flush({revision: 'one', seasons: [{year: 2026, registrations: 4, results: 12, runners: 6,
    activeSource: 4, activeTarget: 7}]});
  fixture.detectChanges();
  expect(el.querySelector('tbody')?.textContent).toContain('10');
  click('Inverser');
  http.expectOne(r => r.url.endsWith(url + '/preview')).flush({revision: 'two', seasons: []});
  fixture.detectChanges();
  click('Confirmer');
  const save = http.expectOne(r => r.url.endsWith(url));
  expect(save.request.body).toMatchObject({source: 1, target: 2, revision: 'two'});
  save.flush({}, {status: 409, statusText: 'Conflict'});
  fixture.detectChanges();
  expect(el.querySelector('dialog [role=alert]')).toBeTruthy();
  expect(el.querySelector('dialog [mat-flat-button]')).toBeNull();
});

it('requires a new name and submits it with the merge revision', () => {
  const {fixture, el, click} = setup();
  click('Doublons');
  click('Fusionner sous');
  http.expectOne(r => r.url.endsWith(url + '/preview')).flush({revision: 'one', seasons: []});
  fixture.detectChanges();
  expect(el.querySelector<HTMLButtonElement>('dialog [mat-flat-button]')!.disabled).toBe(true);
  const field = el.querySelector('dialog input') as HTMLInputElement;
  field.value = ' Union ';
  field.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  click('Confirmer');
  const save = http.expectOne(r => r.method === 'POST' && r.url.endsWith(url));
  expect(save.request.body).toMatchObject({action: 'MERGE', name: 'Union', revision: 'one'});
  save.flush(null);
  http.expectOne(r => r.url.endsWith(url)).flush(data);
});

it('keeps all related rows visible and compares only the selected pair', () => {
  const {fixture, el, click} = setup();
  fixture.componentInstance.data.update(d => d && ({...d, suggestions: [...d.suggestions,
    {first: 2, second: 3, common: 1, reason: 'TYPO'}]}));
  click('Doublons');
  fixture.componentInstance.search('etoile');
  fixture.detectChanges();
  expect(el.querySelectorAll('section article')).toHaveLength(3);
  const select = el.querySelector('section select') as HTMLSelectElement;
  select.selectedIndex = 1;
  select.dispatchEvent(new Event('change'));
  fixture.detectChanges();
  click('Conserver Étoile');
  const preview = http.expectOne(r => r.url.endsWith(url + '/preview'));
  expect(preview.request.body).toMatchObject({source: 2, target: 3});
  preview.flush({revision: 'one', seasons: []});
});

it('keeps the existing club when the accented spelling matches the source', () => {
  const {fixture, el, click} = setup();
  fixture.componentInstance.data.update(d => d && ({...d, clubs:
    ['POTES O MALTES', 'LES POTES O MALTES', 'Pot O Malte'].map((name, i) =>
      ({...d.clubs[i], name, normalized: name.toLowerCase()}))}));
  click('Doublons');
  click('Fusionner sous');
  http.expectOne(r => r.url.endsWith(url + '/preview')).flush({revision: 'old', seasons: []});
  fixture.detectChanges();
  const field = el.querySelector('dialog input') as HTMLInputElement;
  field.value = 'Pot ô Malte';
  field.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  expect(el.querySelector('dialog [role=alert]')?.textContent).toContain('#3');
  expect(el.querySelector('dialog [mat-flat-button]')).toBeNull();
  field.value = 'Les Potes ô Maltés';
  field.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  click('Actualiser l’aperçu');
  const preview = http.expectOne(r => r.url.endsWith(url + '/preview'));
  expect(preview.request.body).toMatchObject({source: 1, target: 2});
  preview.flush({revision: 'new', seasons: []});
  fixture.detectChanges();
  click('Confirmer');
  const save = http.expectOne(r => r.method === 'POST' && r.url.endsWith(url));
  expect(save.request.body).toMatchObject({source: 1, target: 2, name: 'Les Potes ô Maltés', revision: 'new'});
  save.flush(null);
  http.expectOne(r => r.url.endsWith(url)).flush(data);
});

it('refreshes the directory after ignoring a suggestion', () => {
  const {fixture, el, click} = setup();
  click('Doublons');
  click('Ignorer');
  click('Confirmer');
  http.expectOne(r => r.method === 'POST' && r.body.action === 'IGNORE').flush(null);
  http.expectOne(r => r.url.endsWith(url)).flush({...data, suggestions: [], ignored: [{first: 1, second: 2}]});
  fixture.detectChanges();
  expect(el.textContent).toContain('Paires ignorées (1)');
  expect(el.querySelector('dialog')!.open).toBe(false);
});
