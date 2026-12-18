import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { expect, it, vi } from 'vitest';
import { AcrhoApi } from '../../core/api/acrho-api.service';
import { ClubPrefill } from './club-prefill';

it('previews the saved Facebook page and only applies selected suggestions to the draft', () => {
  const facebook = 'https://www.facebook.com/club';
  const email = {field: 'email', value: 'club@example.org', source: facebook, ai: false} as const;
  const previewClubProfile = vi.fn(() => of({sources: [facebook], warnings: [], suggestions: [email]}));
  TestBed.configureTestingModule({providers: [{provide: AcrhoApi, useValue: {previewClubProfile}}]});
  const fixture = TestBed.createComponent(ClubPrefill);
  fixture.componentRef.setInput('club', {id: 5, name: 'Club'});
  const profile = {published: false, facebook};
  fixture.componentRef.setInput('profile', profile);
  fixture.detectChanges();
  const component = fixture.componentInstance;
  component.search();
  fixture.detectChanges();
  expect(previewClubProfile).toHaveBeenCalledWith(5, 'Club', '', facebook, false);
  expect(component.selection.size).toBe(0);
  const applied = vi.fn();
  component.applied.subscribe(applied);
  fixture.nativeElement.querySelector('article input').click();
  component.apply();
  expect(applied).toHaveBeenCalledWith({...profile, email: email.value});
  expect(profile).not.toHaveProperty('email');
});
