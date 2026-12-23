import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SwPush } from '@angular/service-worker';
import { BehaviorSubject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageService } from '../../core/i18n/language.service';
import { ResultNotifications } from './result-notifications';

describe('ResultNotifications', () => {
  const url = '/api/v1/me/result-notifications';
  const adminUrl = '/api/v1/admin/result-notifications/test';
  const subscriptionBody = { endpoint: 'https://push.example.test/results' };
  const subscription = {
    toJSON: () => subscriptionBody,
    unsubscribe: vi.fn().mockResolvedValue(true),
  };
  const subscriptions = new BehaviorSubject<typeof subscription | null>(null);
  const push = {
    isEnabled: true,
    subscription: subscriptions,
    requestSubscription: vi.fn().mockResolvedValue(subscription),
    unsubscribe: vi.fn().mockResolvedValue(undefined),
  };
  let http: HttpTestingController;

  beforeEach(() => {
    vi.clearAllMocks();
    subscriptions.next(null);
    push.isEnabled = true;
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: SwPush, useValue: push },
        { provide: LanguageService, useValue: { t: (value: string) => value } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function render(admin = false) {
    const fixture = TestBed.createComponent(ResultNotifications);
    fixture.componentRef.setInput('adminTest', admin);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    return { fixture, page, checkbox: page.querySelector('input')! };
  }

  it('disables the subscription switch when push is unavailable', () => {
    push.isEnabled = false;
    const { checkbox } = render();
    expect(checkbox.disabled).toBe(true);
    http.expectNone(url);
  });

  it('registers an enabled subscription with the server after the user opts in', async () => {
    const { checkbox } = render();
    http.expectOne({ method: 'GET', url }).flush({ publicKey: 'public-key' });
    await vi.waitFor(() => expect(checkbox.disabled).toBe(false));
    checkbox.click();

    await vi.waitFor(() => {
      const request = http.expectOne({ method: 'PUT', url });
      expect(request.request.body).toEqual(subscriptionBody);
      request.flush(null);
    });
    await vi.waitFor(() => expect(checkbox.checked).toBe(true));
    expect(push.requestSubscription).toHaveBeenCalledWith({ serverPublicKey: 'public-key' });
  });

  it('undoes the browser subscription when the server rejects registration', async () => {
    const { fixture, page, checkbox } = render();
    http.expectOne({ method: 'GET', url }).flush({ publicKey: 'public-key' });
    await vi.waitFor(() => expect(checkbox.disabled).toBe(false));
    checkbox.click();

    await vi.waitFor(() => {
      http.expectOne({ method: 'PUT', url }).flush(null, { status: 500, statusText: 'Server Error' });
    });
    await vi.waitFor(() => expect(page.querySelector('[role="alert"]')?.textContent)
      .toContain('Le serveur n’a pas enregistré'));
    expect(subscription.unsubscribe).toHaveBeenCalledOnce();
    fixture.detectChanges();
    expect(checkbox.checked).toBe(false);
  });

  it('asks to reconnect when the push config returns 401', async () => {
    const { page, checkbox } = render();
    http.expectOne({ method: 'GET', url }).flush(null, { status: 401, statusText: 'Unauthorized' });
    await vi.waitFor(() => expect(page.querySelector('.notification-error')?.textContent).toContain('session a expiré'));
    expect(checkbox.disabled).toBe(true);
    expect([...page.querySelectorAll('button')].some((button) => button.textContent?.includes('Se reconnecter'))).toBe(true);
  });

  it('asks to reconnect when registering returns 401', async () => {
    const { page, checkbox } = render();
    http.expectOne({ method: 'GET', url }).flush({ publicKey: 'public-key' });
    await vi.waitFor(() => expect(checkbox.disabled).toBe(false));
    checkbox.click();

    await vi.waitFor(() => {
      http.expectOne({ method: 'PUT', url }).flush(null, { status: 401, statusText: 'Unauthorized' });
    });
    await vi.waitFor(() => expect(page.querySelector('[role="alert"]')?.textContent).toContain('session a expiré'));
    expect([...page.querySelectorAll('button')].some((button) => button.textContent?.includes('Se reconnecter'))).toBe(true);
  });

  it('retries a 403 mutation after refreshing the CSRF token', async () => {
    const { fixture, page, checkbox } = render();
    http.expectOne({ method: 'GET', url }).flush({ publicKey: 'public-key' });
    await vi.waitFor(() => expect(checkbox.disabled).toBe(false));
    checkbox.click();

    await vi.waitFor(() => {
      http.expectOne({ method: 'PUT', url }).flush(null, { status: 403, statusText: 'Forbidden' });
    });
    http.expectOne({ method: 'GET', url }).flush({ publicKey: 'public-key' });
    await vi.waitFor(() => {
      http.expectOne({ method: 'PUT', url }).flush(null, { status: 204, statusText: 'No Content' });
    });
    fixture.detectChanges();
    await vi.waitFor(() => expect(checkbox.checked).toBe(true));
    expect(page.querySelector('[role="alert"]')).toBeNull();
  });

  it('synchronizes and disables an existing subscription on opt-out', async () => {
    subscriptions.next(subscription);
    const { fixture, checkbox } = render();
    http.expectOne({ method: 'GET', url }).flush({ publicKey: 'public-key' });
    await vi.waitFor(() => http.expectOne({ method: 'PUT', url }).flush(null));
    fixture.detectChanges();
    await vi.waitFor(() => expect(checkbox.checked).toBe(true));

    checkbox.click();
    await vi.waitFor(() => {
      const request = http.expectOne({ method: 'DELETE', url });
      expect(request.request.body).toEqual(subscriptionBody);
      request.flush(null);
    });
    fixture.detectChanges();
    await vi.waitFor(() => expect(checkbox.checked).toBe(false));
    expect(push.unsubscribe).toHaveBeenCalledOnce();
  });

  it('explains a gateway timeout and lets the user retry', async () => {
    const { fixture, page, checkbox } = render();
    http.expectOne({ method: 'GET', url }).flush(null, { status: 504, statusText: 'Gateway Time-out' });
    await new Promise((resolve) => setTimeout(resolve, 700));
    http.expectOne({ method: 'GET', url }).flush(null, { status: 504, statusText: 'Gateway Time-out' });
    await vi.waitFor(() => expect(page.querySelector('.notification-error')?.textContent)
      .toContain('serveur ne répond pas'));
    fixture.detectChanges();
    expect(checkbox.disabled).toBe(true);

    (page.querySelector('.notification-retry') as HTMLButtonElement).click();
    http.expectOne({ method: 'GET', url }).flush({ publicKey: 'public-key' });
    fixture.detectChanges();
    await vi.waitFor(() => expect(checkbox.disabled).toBe(false));
  });

  it.each([
    [409, 'Un envoi de test est déjà en cours.'],
    [404, 'Les notifications push ne sont pas disponibles ici.'],
    [500, 'Impossible d’envoyer la notification de test.'],
  ])('shows the appropriate administrative test message for HTTP %i', async (status, message) => {
    push.isEnabled = false;
    const { fixture, page } = render(true);
    const button = page.querySelector('button')!;
    button.click();
    http.expectOne({ method: 'POST', url: adminUrl }).flush(null, { status, statusText: 'Request failed' });
    await fixture.whenStable();
    expect(page.querySelector('[role="status"]')?.textContent).toContain(message);
    expect(button.disabled).toBe(false);
  });
});
