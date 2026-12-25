import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AccountSettings } from './account-settings';
import type { AccountState } from './account-state';
import { McpApiKeys } from './mcp-api-keys';
import { ResultNotifications } from '../results/result-notifications';
import { LanguageService } from '../../core/i18n/language.service';

@Component({ selector: 'app-mcp-api-keys', template: '<span data-test="mcp-card">mcp</span>' })
class StubMcpApiKeys {}

@Component({ selector: 'app-result-notifications', template: '' })
class StubResultNotifications {}

const languageStub = {
  t: (value: string) => value,
  locale: () => 'fr-FR',
  languages: [] as Array<{ value: string; label: string }>,
  themes: [] as Array<{ value: string; label: string }>,
  language: () => 'fr',
  theme: () => 'auto',
  setTheme: () => {},
};

function fakeState(linkStatus: string, runnerId: number | null): AccountState {
  const linkedRunner = runnerId ? { id: runnerId, firstName: 'Test', lastName: 'Coureur', club: null, bannerColor: 'blue' } : null;
  return {
    me: {
      id: 1, displayName: 'Test', email: 'test@example.org', role: 'USER',
      createdAt: null, showPicture: true, runnerId, linkStatus,
    },
    linkedRunner,
    runnerLinkSaving: false, deletingAccount: false, pictureVisibilitySaving: false,
    pictureVisibilityError: '', accountRunnerQuery: '', runnerLinkLoading: false,
    runnerLinkError: '', runnerLinkMessage: '', suggestedRunners: [],
    accountError: '', confirmAccountDeletion: false,
    saveRunnerLink() {}, loadAccountRunners() {}, changePictureVisibility() {}, deleteAccount() {},
  } as unknown as AccountState;
}

describe('AccountSettings (carte MCP)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AccountSettings],
      providers: [{ provide: LanguageService, useValue: languageStub }],
    });
    TestBed.overrideComponent(AccountSettings, {
      remove: { imports: [ResultNotifications, McpApiKeys] },
      add: { imports: [StubResultNotifications, StubMcpApiKeys] },
    });
  });

  function render(state: AccountState) {
    const fixture = TestBed.createComponent(AccountSettings);
    fixture.componentRef.setInput('state', state);
    fixture.componentRef.setInput('categories', []);
    fixture.componentRef.setInput('apiOnline', true);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('affiche toujours la carte MCP', () => {
    expect(render(fakeState('CONFIRMED', 1)).querySelector('app-mcp-api-keys')).toBeTruthy();
    expect(render(fakeState('NONE', null)).querySelector('app-mcp-api-keys')).toBeTruthy();
    expect(render(fakeState('PENDING', 7)).querySelector('app-mcp-api-keys')).toBeTruthy();
  });

  it('montre l’avertissement outils MCP quand le compte n’est pas lié et confirmé', () => {
    expect(render(fakeState('NONE', null)).querySelector('[data-test="mcp-warning"]')).toBeTruthy();
    expect(render(fakeState('PENDING', 7)).querySelector('[data-test="mcp-warning"]')).toBeTruthy();
  });

  it('masque l’avertissement quand le compte est lié et confirmé', () => {
    expect(render(fakeState('CONFIRMED', 1)).querySelector('[data-test="mcp-warning"]')).toBeNull();
  });
});