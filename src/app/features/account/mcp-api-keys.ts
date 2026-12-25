import { DatePipe, DOCUMENT } from '@angular/common';
import type { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AcrhoApi, type ApiKeyCreated, type ApiKeyDto } from '../../core/api/acrho-api.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

/**
 * Carte MCP de la page paramètres : URL du serveur MCP (même origine + /mcp), génération
 * d'une clé API (affichée une seule fois), liste des clés et révocation. Réservée aux
 * comptes liés à un coureur confirmé (rendu conditionnel par l'appelant).
 */
@Component({
  selector: 'app-mcp-api-keys',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [DatePipe, FormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule,
    MatProgressSpinnerModule, TranslatePipe],
  templateUrl: './mcp-api-keys.html',
  styleUrl: './mcp-api-keys.scss',
})
export class McpApiKeys {
  private readonly api = inject(AcrhoApi);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly document = inject(DOCUMENT);

  keys: ApiKeyDto[] = [];
  created: ApiKeyCreated | null = null;
  loading = false;
  saving = false;
  error = '';
  copied = false;
  revokeConfirmId: number | null = null;
  confirmReplace = false;
  label = '';

  constructor() { this.load(); }

  mcpUrl(): string {
    const origin = this.document.location?.origin || 'https://acrho.run';
    return `${origin}/mcp`;
  }

  load() {
    this.loading = true;
    this.error = '';
    this.api.apiKeys().subscribe({
      next: (keys) => { this.keys = keys; this.loading = false; this.cdr.markForCheck(); },
      error: (e: HttpErrorResponse) => {
        this.loading = false;
        this.error = this.message(e, 'Impossible de charger tes clés API. Réessaie dans un instant.');
        this.cdr.markForCheck();
      },
    });
  }

  generate() {
    if (this.saving) return;
    // One active key per account: generating a new one replaces the current active key.
    if (this.keys.length > 0 && !this.confirmReplace) {
      this.confirmReplace = true;
      this.cdr.markForCheck();
      return;
    }
    this.confirmReplace = false;
    this.saving = true;
    this.error = '';
    this.copied = false;
    this.api.createApiKey(this.label.trim() || undefined).subscribe({
      next: (key) => {
        this.saving = false;
        this.created = key;
        this.label = '';
        this.load();
        this.cdr.markForCheck();
      },
      error: (e: HttpErrorResponse) => {
        this.saving = false;
        this.error = this.message(e, 'Impossible de générer la clé. Réessaie dans un instant.');
        this.cdr.markForCheck();
      },
    });
  }

  revoke(id: number) {
    this.error = '';
    this.api.revokeApiKey(id).subscribe({
      next: () => { this.revokeConfirmId = null; this.load(); this.cdr.markForCheck(); },
      error: (e: HttpErrorResponse) => {
        this.error = this.message(e, 'Impossible de révoquer la clé. Réessaie dans un instant.');
        this.cdr.markForCheck();
      },
    });
  }

  copy(value: string) {
    if (typeof navigator === 'undefined') return;
    const text = value || this.mcpUrl();
    const done = () => { this.copied = true; this.cdr.markForCheck(); setTimeout(() => { this.copied = false; this.cdr.markForCheck(); }, 2000); };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => this.fallbackCopy(text, done));
    } else {
      this.fallbackCopy(text, done);
    }
  }

  private fallbackCopy(text: string, done: () => void) {
    const area = this.document.createElement('textarea');
    area.value = text;
    this.document.body.appendChild(area);
    area.select();
    try { this.document.execCommand('copy'); done(); } catch { /* ignore */ }
    this.document.body.removeChild(area);
  }

  dismissCreated() { this.created = null; this.cdr.markForCheck(); }

  private message(e: HttpErrorResponse, fallback: string): string {
    if (e.status === 401) return 'Ta session a expiré. Reconnecte-toi.';
    return fallback;
  }
}