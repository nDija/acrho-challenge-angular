import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { LanguageService } from '../../core/i18n/language.service';
import { Regulation } from './regulation';

describe('Regulation', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: LanguageService, useValue: { t: (value: string) => value } }],
    });
  });

  function render(markdown: string): HTMLElement {
    const fixture = TestBed.createComponent(Regulation);
    fixture.componentRef.setInput('markdown', markdown);
    fixture.componentRef.setInput('loading', false);
    fixture.componentRef.setInput('error', '');
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it('renders headings, categories and the points formula', () => {
    const page = render([
      '# Règlement',
      'SE (Seniors) dès 20 ans\r\nV1 (Vétérans) dès 40 ans',
      'Formule de l’attribution des points:',
      'Points = 100 - rang',
    ].join('\n\n'));

    expect(page.querySelector('.regulation-sheet h1')?.textContent).toBe('Règlement');
    expect(Array.from(page.querySelectorAll('.regulation-categories li'), item => item.textContent))
      .toEqual(['Seniors dès 20 ans', 'Vétérans dès 40 ans']);
    expect(page.querySelector('.regulation-sheet h2')?.textContent).toBe('Formule de l’attribution des points:');
    expect(page.querySelector('.regulation-formula code')?.textContent).toBe('Points = 100 - rang');
  });

  it('keeps raw HTML as text while rendering emphasis and line breaks', () => {
    const page = render("**Conditions d'âge:**\n**Important**\n<img> & dossard");
    const article = page.querySelector('.regulation-sheet');

    expect(article?.querySelector('h2')?.textContent).toBe('Conditions d’âge');
    expect(article?.querySelector('strong')?.textContent).toBe('Important');
    expect(article?.querySelector('br')).not.toBeNull();
    expect(article?.querySelector('img')).toBeNull();
    expect(article?.querySelector('p')?.textContent).toBe('Important<img> & dossard');
  });

  it('renders normal paragraphs and omits the article for empty content', () => {
    expect(render('Deux lignes\nà lire').querySelector('.regulation-sheet p br')).not.toBeNull();
    expect(render('  ').querySelector('.regulation-sheet')).toBeNull();
  });

  it('renders a heading with extra spacing and leaves bare heading markers as text', () => {
    const page = render('##   Eligibility\n\n###   ');
    expect(page.querySelector('.regulation-sheet h2')?.textContent).toBe('Eligibility');
    expect(page.querySelector('.regulation-sheet p')?.textContent).toBe('###');
  });

  it('renders the Conditions and Formula headings when the markdown uses straight apostrophes', () => {
    const page = render([
      "**Conditions d'âge:**",
      "Il faut 10 ans minimum.",
      "",
      "Formule de l'attribution des points:",
      "Points = (D x D)/4",
    ].join('\n\n'));
    const headings = Array.from(page.querySelectorAll('.regulation-sheet h2'), h => h.textContent ?? '');
    expect(headings.some(h => h.startsWith('Conditions d'))).toBe(true);
    expect(headings.some(h => h.startsWith('Formule de l'))).toBe(true);
    expect(page.querySelector('.regulation-formula code')?.textContent).toBe('Points = (D x D)/4');
  });
});
