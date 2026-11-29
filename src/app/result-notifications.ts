import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { SwPush } from '@angular/service-worker';
import { firstValueFrom } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { TranslatePipe } from './translate.pipe';

@Component({
  selector: 'app-result-notifications',
  imports: [MatButtonModule, TranslatePipe],
  styles: `
    section {
      max-width: 850px;
      padding: 24px;
      margin-bottom: 22px;
      border: 1px solid var(--acrho-border);
      border-radius: 14px;
    }

    h2 {
      margin: 0 0 20px;
      color: var(--acrho-heading);
      font-size: 19px;
    }
  `,
  template: `
    @if (publicKey() && subscribed() !== null) {
      <section aria-labelledby="result-notifications-heading">
        <h2 id="result-notifications-heading">{{ 'Notifications' | t }}</h2>
        <button mat-stroked-button type="button" [disabled]="busy()" (click)="toggle()">
          {{ (subscribed() ? 'Désactiver les notifications de résultats' : 'Activer les notifications de résultats') | t }}
        </button>
        @if (error()) { <p role="alert">{{ 'Impossible de modifier les notifications. Vérifie les autorisations du navigateur.' | t }}</p> }
      </section>
    }
  `,
})
export class ResultNotifications {
  private readonly http = inject(HttpClient);
  private readonly push = inject(SwPush);
  private readonly url = '/api/v1/me/result-notifications';

  protected readonly publicKey = signal('');
  protected readonly subscribed = signal<boolean | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal(false);

  constructor() {
    if (this.push.isEnabled) {
      this.http.get<{ publicKey: string }>(this.url).subscribe({
        next: config => this.publicKey.set(config.publicKey),
        error: () => {},
      });
      void firstValueFrom(this.push.subscription).then(subscription => {
        this.subscribed.set(subscription !== null);
      }).catch(() => {});
    }
  }

  protected async toggle(): Promise<void> {
    this.busy.set(true);
    this.error.set(false);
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
          await subscription.unsubscribe();
          throw error;
        }
      }
    } catch {
      this.error.set(true);
    } finally {
      this.busy.set(false);
    }
  }
}
