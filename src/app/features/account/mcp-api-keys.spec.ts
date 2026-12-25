import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AcrhoApi } from '../../core/api/acrho-api.service';
import { LanguageService } from '../../core/i18n/language.service';
import { McpApiKeys } from './mcp-api-keys';

const KEYS = '/api/v1/me/api-keys';

describe('McpApiKeys', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [McpApiKeys],
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: LanguageService, useValue: { t: (value: string) => value } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function render() {
    const fixture = TestBed.createComponent(McpApiKeys);
    fixture.detectChanges();
    return fixture;
  }
  function page(fixture: ReturnType<typeof render>): HTMLElement {
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }
  function buttonText(el: HTMLElement, text: string): HTMLButtonElement {
    const button = Array.from(el.querySelectorAll('button')).find(candidate => candidate.textContent?.includes(text));
    if (!button) throw new Error(`Bouton introuvable : ${text}`);
    return button as HTMLButtonElement;
  }
  const key = (id: number, label: string | null, extra: Partial<{ lastUsedAt: string | null; expiresAt: string | null; revokedAt: string | null }> = {}) => ({
    id, label, createdAt: '2026-01-01T00:00:00Z', lastUsedAt: null, expiresAt: null, revokedAt: null, ...extra,
  });

  it('affiche l’URL MCP et l’état vide au démarrage', () => {
    const fixture = render();
    http.expectOne({ method: 'GET', url: KEYS }).flush([]);
    const pageEl = page(fixture);
    expect((pageEl.querySelector('#mcp-url') as HTMLInputElement)?.value).toMatch(/mcp$/);
    expect(pageEl.textContent).toContain('Aucune clé API');
  });

  it('liste les clés existantes avec leur nom', () => {
    const fixture = render();
    http.expectOne({ method: 'GET', url: KEYS }).flush([key(1, 'Mon assistant')]);
    expect(page(fixture).textContent).toContain('Mon assistant');
  });

  it('affiche la clé générée une seule fois puis actualise la liste', () => {
    const fixture = render();
    http.expectOne({ method: 'GET', url: KEYS }).flush([]);
    let pageEl = page(fixture);

    const input = pageEl.querySelector('input[name=keyLabel]') as HTMLInputElement;
    input.value = 'Assistant';
    fixture.componentInstance.label = 'Assistant';
    buttonText(pageEl, 'Générer une clé API').click();

    const post = http.expectOne({ method: 'POST', url: KEYS });
    expect(post.request.body).toEqual({ label: 'Assistant' });
    post.flush({ id: 2, label: 'Assistant', apiKey: 'acrho_live_secret', createdAt: '2026-02-01T00:00:00Z', expiresAt: null });
    fixture.detectChanges();
    // La clé en clair est affichée (une seule fois) dans la box de confirmation.
    expect(page(fixture).textContent).toContain('acrho_live_secret');

    // La liste est actualisée : la clé y figure par son nom, sans le secret.
    http.expectOne({ method: 'GET', url: KEYS }).flush([key(2, 'Assistant')]);
    fixture.detectChanges();
    // On enregistre/dismiss le secret : il disparaît, la liste conserve la clé par son nom.
    buttonText(page(fixture), 'J’ai enregistré ma clé').click();
    fixture.detectChanges();
    pageEl = page(fixture);
    expect(pageEl.textContent).toContain('Assistant');
    expect(pageEl.textContent).not.toContain('acrho_live_secret');
  });

  it('exige une confirmation avant de remplacer une clé active', () => {
    const fixture = render();
    http.expectOne({ method: 'GET', url: KEYS }).flush([key(1, 'Ancienne')]);
    let pageEl = page(fixture);

    // Générer sans confirmer : pas d'appel POST, la confirmation s'affiche.
    buttonText(pageEl, 'Générer une clé API').click();
    fixture.detectChanges();
    expect(page(fixture).textContent).toContain('révoque ta clé active');
    http.expectNone({ method: 'POST', url: KEYS });

    // Confirmer la rotation : POST, puis la liste ne contient plus que la nouvelle clé active.
    buttonText(page(fixture), 'Confirmer la rotation').click();
    const post = http.expectOne({ method: 'POST', url: KEYS });
    post.flush({ id: 2, label: 'Nouvelle', apiKey: 'acrho_live_new', createdAt: '2026-03-01T00:00:00Z', expiresAt: null });
    fixture.detectChanges();
    http.expectOne({ method: 'GET', url: KEYS }).flush([key(2, 'Nouvelle')]);
    fixture.detectChanges();
    expect(page(fixture).textContent).toContain('acrho_live_new');
    expect(page(fixture).textContent).not.toContain('Ancienne');
  });

  it('révoque après confirmation et retire la clé de la liste', () => {
    const fixture = render();
    http.expectOne({ method: 'GET', url: KEYS }).flush([key(7, 'À révoquer')]);
    let pageEl = page(fixture);

    buttonText(pageEl, 'Révoquer').click();
    fixture.detectChanges();
    buttonText(page(fixture), 'Confirmer la révocation').click();

    http.expectOne({ method: 'DELETE', url: `${KEYS}/7` }).flush(null);
    http.expectOne({ method: 'GET', url: KEYS }).flush([]);
    fixture.detectChanges();
    expect(page(fixture).textContent).toContain('Aucune clé API');
  });
});