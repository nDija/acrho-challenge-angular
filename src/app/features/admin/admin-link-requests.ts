import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AcrhoApi, type AdminLinkRequest } from '../../core/api/acrho-api.service';

@Component({
  selector: 'app-admin-link-requests',
  imports: [MatButtonModule, MatProgressSpinnerModule],
  template: `
    <h2>Demandes de liaison</h2>
    @if (loading()) { <mat-spinner diameter="24" /> }
    @if (error()) { <div class="error" role="alert">{{ error() }}</div> }
    @if (!loading() && !error() && requests().length === 0) {
      <p>Aucune demande en attente.</p>
    }
    @for (link of requests(); track link.runnerId) {
      <div class="request">
        <div class="who">
          <strong>{{ link.runnerName }}</strong>
          <span>{{ link.email }}</span>
          @if (link.displayName) { <span>{{ link.displayName }}</span> }
        </div>
        <div class="actions">
          <button mat-button color="primary" [disabled]="busy() !== null" (click)="act(link.runnerId, 'confirm')">Valider</button>
          <button mat-button [disabled]="busy() !== null" (click)="act(link.runnerId, 'reject')">Refuser</button>
        </div>
      </div>
    }
  `,
  styles: [`
    :host { display: block; padding: 20px 4px; }
    h2 { margin: 0 0 12px; }
    .request { display: flex; align-items: center; justify-content: space-between; gap: 16px;
      padding: 10px 0; border-bottom: 1px solid var(--acrho-border, #ddd); }
    .who { display: flex; flex-direction: column; gap: 2px; }
    .who span { color: var(--acrho-muted); }
    .actions { display: flex; gap: 8px; }
    .error { margin-bottom: 12px; color: #b00020; }
  `],
})
export class AdminLinkRequests {
  private readonly api = inject(AcrhoApi);
  readonly requests = signal<AdminLinkRequest[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly busy = signal<number | null>(null);

  constructor() {
    this.load();
  }

  load() {
    this.loading.set(true);
    this.error.set('');
    this.api.adminLinkRequests().subscribe({
      next: (requests: AdminLinkRequest[]) => {
        this.requests.set(requests);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Impossible de charger les demandes de liaison.');
        this.loading.set(false);
      },
    });
  }

  act(runnerId: number, action: 'confirm' | 'reject') {
    if (this.busy() !== null) return;
    this.busy.set(runnerId);
    const request = action === 'confirm'
      ? this.api.confirmLinkRequest(runnerId)
      : this.api.rejectLinkRequest(runnerId);
    request.subscribe({
      next: () => {
        this.busy.set(null);
        this.load();
      },
      error: () => {
        this.busy.set(null);
        this.error.set('Action impossible : la demande a peut-être déjà été traitée.');
      },
    });
  }
}