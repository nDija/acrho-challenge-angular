import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, OnInit, signal } from '@angular/core';
import { SwPush } from '@angular/service-worker';
import { firstValueFrom } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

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
  `,
  template: `
    @let ready = publicKey() && subscribed() !== null;
      <section class="account-panel" [attr.aria-label]="'Notifications' | t">
        <div class="notification-actions">
          <label class="notification-toggle">
            <input #notificationCheckbox type="checkbox"
                   [checked]="subscribed() === true"
                   [disabled]="!ready || busy()"
                   (change)="notificationCheckbox.checked = subscribed() === true; toggle()">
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
        @if (adminTest()) {
          <button mat-stroked-button type="button" [disabled]="busy()" (click)="sendTest()">
            {{ 'Envoyer un test aux appareils abonnés des administrateurs' | t }}
          </button>
        }
        @if (testMessage()) { <p role="status">{{ testMessage() | t }}</p> }
        @if (error()) { <p role="alert">{{ error() | t }}</p> }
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

  ngOnInit(): void {
    if (this.push.isEnabled) {
      void this.loadSubscription();
    }
  }

  private async loadSubscription(): Promise<void> {
    try {
      const config = await firstValueFrom(this.http.get<{ publicKey: string }>(this.url));
      const subscription = await firstValueFrom(this.push.subscription);
      this.publicKey.set(config.publicKey);
      try {
        if (subscription) {
          await firstValueFrom(this.http.put(this.url, subscription.toJSON()));
        }
      } finally {
        this.subscribed.set(subscription !== null);
      }
    } catch {
      if (this.subscribed()) {
        this.error.set('Le serveur n’a pas enregistré la modification des notifications.');
      }
    }
  }

  protected async sendTest(): Promise<void> {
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
    this.testMessage.set('');
    this.busy.set(true);
    this.error.set('');
    try {
      if (this.subscribed()) {
        const subscription = await firstValueFrom(this.push.subscription);
        if (subscription) {
          await firstValueFrom(this.http.delete(this.url, { body: subscription.toJSON() }));
          await this.push.unsubscribe();
        }
        this.subscribed.set(false);
      } else {
        const subscription = await this.push.requestSubscription({ serverPublicKey: this.publicKey() });
        try {
          await firstValueFrom(this.http.put(this.url, subscription.toJSON()));
          this.subscribed.set(true);
        } catch (error) {
          await subscription.unsubscribe().catch(() => {});
          throw error;
        }
      }
    } catch (error) {
      if (error instanceof HttpErrorResponse) {
        this.error.set('Le serveur n’a pas enregistré la modification des notifications.');
      } else if (error instanceof DOMException && error.name === 'NotAllowedError') {
        this.error.set('Autorise les notifications pour ce site dans les paramètres du navigateur.');
      } else {
        this.error.set('Le navigateur n’a pas pu modifier l’abonnement aux notifications push.');
      }
    } finally {
      this.busy.set(false);
    }
  }
}
