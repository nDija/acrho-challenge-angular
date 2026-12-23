import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, OnInit, ViewChild, inject, input, signal } from '@angular/core';
import { SwPush } from '@angular/service-worker';
import { firstValueFrom } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

const SW_WAIT_MS = 8000;
const RETRY_DELAY_MS = 500;

@Component({
  selector: 'app-result-notifications',
  imports: [MatButtonModule, MatIconModule, TranslatePipe],
  styles: `
    section {
      max-width: 850px;
      padding: 24px;
      margin-bottom: 22px;
      border: 1px solid var(--acrho-border);
      border-radius: 14px;
      background: #fff;
    }

    .notification-actions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }

    button.notification-info {
      color: var(--acrho-heading);
    }

    .notification-help {
      margin-top: 12px;
      padding: 14px 16px;
      border: 1px solid #f59e42;
      border-radius: 10px;
      background: #fff0dc;
      color: #663500;
    }

    .notification-help p {
      margin: 0;
    }

    .notification-help p + p {
      margin-top: 8px;
    }

    .notification-toggle {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      color: var(--acrho-heading);
      font-weight: 600;
    }

    .notification-toggle input {
      width: 18px;
      height: 18px;
      margin: 0;
    }

    .notification-error {
      margin-top: 12px;
      padding: 12px 14px;
      border: 1px solid #d9534f;
      border-radius: 10px;
      background: #fdecea;
      color: #611a15;
    }

    .notification-error p {
      margin: 0 0 10px;
    }
  `,
  template: `
    @let ready = publicKey() && subscribed() !== null;
      <section class="account-panel" [attr.aria-label]="'Notifications' | t">
        <div class="notification-actions">
          <label class="notification-toggle">
            <input #notificationCheckbox type="checkbox"
                   [checked]="subscribed() === true"
                   [disabled]="!ready || busy()"
                   (change)="toggle()">
            <span>{{ 'Notifications' | t }}</span>
          </label>
          @if (!adminTest()) {
            <button mat-icon-button class="notification-info" type="button"
                    [attr.aria-label]="'Informations sur les notifications' | t"
                    [title]="'Informations sur les notifications' | t"
                    [attr.aria-expanded]="helpOpen()"
                    aria-controls="result-notifications-help"
                    (click)="helpOpen.set(!helpOpen())">
              <mat-icon aria-hidden="true">info</mat-icon>
            </button>
          }
        </div>
        @if (!adminTest()) {
          <div id="result-notifications-help" class="notification-help" [hidden]="!helpOpen()">
            <p>{{ 'Active les notifications sur chaque appareil où tu veux être averti de la publication de nouveaux résultats, puis choisis « Autoriser » quand le navigateur te le demande.' | t }}</p>
            <p>{{ 'Sur Brave, si l’activation échoue, active « Utiliser les services Google pour la messagerie push » dans les paramètres de confidentialité, puis relance le navigateur.' | t }}</p>
            <p>{{ 'Sur iPhone ou iPad (version 16.4 ou ultérieure), ajoute acrho.run à l’écran d’accueil, puis ouvre ACRHO depuis son icône pour activer les notifications.' | t }}</p>
          </div>
        }
        @if (!adminTest() && loadError()) {
          <div class="notification-error" role="alert">
            <p>{{ loadError() | t }}</p>
            <button mat-stroked-button type="button" class="notification-retry" [disabled]="busy()" (click)="retry()">Réessayer</button>
            @if (loadAuthError()) {
              <button mat-stroked-button type="button" class="notification-retry" [disabled]="busy()" (click)="reconnect()">Se reconnecter</button>
            }
          </div>
        }
        @if (adminTest()) {
          <button mat-stroked-button type="button" [disabled]="busy()" (click)="sendTest()">
            {{ 'Envoyer un test aux appareils abonnés des administrateurs' | t }}
          </button>
        }
        @if (testMessage()) { <p role="status">{{ testMessage() | t }}</p> }
        @if (error()) { <p role="alert">{{ error() | t }}</p> }
        @if (authError()) {
          <button mat-stroked-button type="button" class="notification-retry" [disabled]="busy()" (click)="reconnect()">Se reconnecter</button>
        }
      </section>
  `,
})
export class ResultNotifications implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly push = inject(SwPush);
  private readonly url = '/api/v1/me/result-notifications';

  readonly adminTest = input(false);
  protected readonly helpOpen = signal(false);
  protected readonly testMessage = signal('');
  protected readonly publicKey = signal('');
  protected readonly subscribed = signal<boolean | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly loadError = signal('');
  protected readonly loadAuthError = signal(false);
  protected readonly authError = signal(false);
  @ViewChild('notificationCheckbox') private notificationCheckbox?: ElementRef<HTMLInputElement>;

  async ngOnInit(): Promise<void> {
    if (!this.push.isEnabled) {
      if (!('serviceWorker' in navigator) || !navigator.serviceWorker) {
        this.loadError.set('Les notifications ne sont pas prises en charge par ce navigateur.');
        return;
      }
      // The service worker can still be registering when the page opens: wait for it
      // instead of leaving the switch disabled with no explanation.
      try {
        await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<void>((resolve) => setTimeout(resolve, SW_WAIT_MS)),
        ]);
      } catch {
        this.loadError.set('Le service worker n’a pas pu être activé. Recharge la page et réessaie.');
        return;
      }
      if (!this.push.isEnabled) {
        this.loadError.set('Le service worker n’est pas encore actif. Recharge la page pour activer les notifications.');
        return;
      }
    }
    await this.load();
  }

  private async load(): Promise<void> {
    this.loadError.set('');
    this.loadAuthError.set(false);
    this.subscribed.set(null);
    try {
      const config = await this.loadConfig();
      this.publicKey.set(config.publicKey);
      const subscription = await firstValueFrom(this.push.subscription);
      if (subscription) {
        await firstValueFrom(this.http.put(this.url, subscription.toJSON()));
      }
      this.subscribed.set(subscription !== null);
    } catch (error) {
      this.loadAuthError.set(error instanceof HttpErrorResponse && error.status === 401);
      this.loadError.set(this.describeLoadError(error));
    }
  }

  private async loadConfig(): Promise<{ publicKey: string }> {
    try {
      return await firstValueFrom(this.http.get<{ publicKey: string }>(this.url));
    } catch (error) {
      if (!this.isTransient(error)) {
        throw error;
      }
      // A proxy or gateway can time out without the backend being down: retry once
      // before giving up, so a single 504 doesn't leave a greyed switch.
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      return firstValueFrom(this.http.get<{ publicKey: string }>(this.url));
    }
  }

  private isTransient(error: unknown): boolean {
    return error instanceof HttpErrorResponse && (error.status === 0 || error.status >= 500);
  }

  private describeLoadError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0 || error.status >= 500) {
        return 'Le serveur ne répond pas ou est momentanément indisponible. Vérifie ta connexion, puis réessaie.';
      }
      if (error.status === 401) {
        return 'Ta session a expiré. Reconnecte-toi pour activer les notifications.';
      }
      if (error.status === 404) {
        return 'Les notifications push ne sont pas disponibles ici.';
      }
    }
    return 'Le navigateur n’a pas pu modifier l’abonnement aux notifications push.';
  }

  protected async retry(): Promise<void> {
    this.loadAuthError.set(false);
    await this.load();
  }

  protected reconnect(): void {
    window.location.href = '/oauth2/authorization/google';
  }

  private async requestWithCsrfRetry(method: 'PUT' | 'DELETE', body: unknown): Promise<void> {
    try {
      await firstValueFrom(this.http.request(method, this.url, { body }));
    } catch (error) {
      if (!(error instanceof HttpErrorResponse) || error.status !== 403) {
        throw error;
      }
      // The CSRF cookie may be missing/stale: reload it, then retry the same mutation once.
      await firstValueFrom(this.http.get(this.url));
      await firstValueFrom(this.http.request(method, this.url, { body }));
    }
  }

  private async sendTest(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    this.testMessage.set('');
    try {
      await firstValueFrom(this.http.post('/api/v1/admin/result-notifications/test', null));
      this.testMessage.set('Envoi du test programmé pour les appareils abonnés des administrateurs.');
    } catch (error) {
      const status = error instanceof HttpErrorResponse ? error.status : undefined;
      if (status === 409) {
        this.testMessage.set('Un envoi de test est déjà en cours.');
      } else if (status === 404) {
        this.testMessage.set('Les notifications push ne sont pas disponibles ici.');
      } else {
        this.testMessage.set('Impossible d’envoyer la notification de test.');
      }
    } finally {
      this.busy.set(false);
    }
  }

  protected async toggle(): Promise<void> {
    if (this.busy()) {
      return;
    }
    if (!this.publicKey() || this.subscribed() === null) {
      this.error.set('Les notifications ne sont pas prêtes. Réessaie ou recharge la page.');
      return;
    }
    this.testMessage.set('');
    this.busy.set(true);
    this.error.set('');
    this.authError.set(false);
    try {
      if (this.subscribed()) {
        const subscription = await firstValueFrom(this.push.subscription);
        if (subscription) {
          await this.requestWithCsrfRetry('DELETE', subscription.toJSON());
          await this.push.unsubscribe();
        }
        this.subscribed.set(false);
      } else {
        const subscription = await this.push.requestSubscription({ serverPublicKey: this.publicKey() });
        try {
          await this.requestWithCsrfRetry('PUT', subscription.toJSON());
          this.subscribed.set(true);
        } catch (error) {
          await subscription.unsubscribe().catch(() => {});
          this.subscribed.set(false);
          throw error;
        }
      }
    } catch (error) {
      if (error instanceof HttpErrorResponse) {
        const status = error.status;
        this.authError.set(status === 401 || status === 403);
        this.error.set(status === 401
          ? 'Ta session a expiré. Reconnecte-toi pour activer les notifications.'
          : status === 403
            ? 'Le serveur a refusé l’abonnement. Réessaie ; si ça persiste, recharge la page et reconnecte-toi.'
            : status === 409
              ? 'Cet abonnement n’a pas pu être relié à ton compte. Réessaie.'
              : 'Le serveur n’a pas enregistré la modification des notifications.');
      } else if (error instanceof DOMException && error.name === 'NotAllowedError') {
        this.error.set('Autorise les notifications pour ce site dans les paramètres du navigateur.');
      } else {
        this.error.set('Le navigateur n’a pas pu modifier l’abonnement aux notifications push.');
      }
    } finally {
      this.busy.set(false);
      const checkbox = this.notificationCheckbox?.nativeElement;
      if (checkbox) {
        checkbox.checked = this.subscribed() === true;
      }
    }
  }
}