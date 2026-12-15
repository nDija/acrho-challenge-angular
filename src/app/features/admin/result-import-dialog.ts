import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { finalize, Observable } from 'rxjs';
import { AcrhoApi, type RouteInfo, type Runner } from '../../core/api/acrho-api.service';
import type { ImportChoice, ImportPreview, ImportPublished } from '../../core/api/result-import';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

type Selection = Pick<Runner, 'id' | 'firstName' | 'lastName'> | 'local';

@Component({
  imports: [FormsModule, MatButtonModule, MatDialogModule, TranslatePipe],
  templateUrl: './result-import-dialog.html',
  styleUrl: './result-import-dialog.scss',
})
export class ResultImportDialog {
  private readonly api = inject(AcrhoApi);
  private readonly destroy = inject(DestroyRef);
  private readonly ref = inject(MatDialogRef<ResultImportDialog, ImportPublished>);
  readonly data = inject<{ race: string; year: number; route: RouteInfo }>(MAT_DIALOG_DATA);
  readonly reasons: Record<string, string> = {
    INCOMPLETE_NAME: 'Nom incomplet', UNKNOWN_CATEGORY: 'Catégorie inconnue',
    AMBIGUOUS: 'Plusieurs candidats', NAME_CONFLICT: 'Nom différent',
    LEGACY_ID_CONFLICT: 'Identifiant officiel différent', GENDER_CONFLICT: 'Genre différent',
    BIRTH_YEAR_CONFLICT: 'Année de naissance différente', ATYPICAL_AGE: 'Âge atypique',
    CATEGORY_CONFLICT: 'Catégorie différente', CLUB_CONFLICT: 'Club différent',
    INSUFFICIENT_EVIDENCE: 'Informations insuffisantes',
  };
  private readonly key = 'result-import:' + this.data.route.id;
  draftId: number | null = this.lastDraft();
  readonly preview = signal<ImportPreview | null>(null);
  readonly selections = signal(new Map<number, Selection>());
  readonly busy = signal(false);
  readonly error = signal('');
  readonly confirming = signal(false);
  readonly reviewOnly = signal(false);
  readonly page = signal(0);
  readonly pageSize = 10;
  readonly searchRank = signal<number | null>(null);
  readonly matches = signal<Runner[] | null>(null);
  readonly rows = computed(() => {
    const draft = this.preview();
    const seen = new Set<number>();
    const duplicates = new Set<number>();
    const rows = draft?.payload.results.map((source, i) => {
      const decision = draft.decisions[i];
      const selected = this.selections().get(source.rank);
      const runner = selected ?? (decision.status === 'UNKNOWN' ? 'local' :
        decision.status === 'AUTO' ? decision.candidates[0] : undefined);
      if (runner && runner !== 'local') {
        if (seen.has(runner.id)) duplicates.add(runner.id);
        seen.add(runner.id);
      }
      return { source, decision, selected, runner };
    }) ?? [];
    return rows.map(row => {
      const duplicate = !!row.runner && row.runner !== 'local' && duplicates.has(row.runner.id);
      const pending = !row.runner || duplicate;
      const priority = pending ? 0 : row.runner === 'local' ? 2 : 1;
      return { ...row, duplicate, pending, priority };
    }).sort((a, b) => a.priority - b.priority || a.source.rank - b.source.rank);
  });
  readonly pending = computed(() => this.rows().filter(row => row.pending).length);
  readonly newCount = computed(() => this.rows().filter(row => row.runner === 'local').length);
  readonly filtered = computed(() => this.reviewOnly()
    ? this.rows().filter(row => row.decision.status === 'REVIEW' || row.duplicate)
    : this.rows());
  readonly pages = computed(() => Math.max(1, Math.ceil(this.filtered().length / this.pageSize)));
  readonly current = computed(() => Math.min(this.page(), this.pages() - 1));
  readonly visible = computed(() => this.filtered().slice(this.current() * this.pageSize, (this.current() + 1) * this.pageSize));

  private lastDraft() {
    try { return Number(localStorage.getItem(this.key)) || null; } catch { return null; }
  }

  private lock(value: boolean) {
    this.busy.set(value);
    this.ref.disableClose = value || this.selections().size > 0;
  }

  async upload(file?: File) {
    if (!file || this.busy()) return;
    this.lock(true);
    let json: string;
    try {
      json = (await file.text()).replace(/^\uFEFF/, '');
      const doc = JSON.parse(json);
      if (!Array.isArray(doc?.results) || !doc.results.length) throw new Error();
    } catch {
      this.error.set('Fichier JSON invalide ou tableau results vide');
      this.lock(false);
      return;
    }
    this.load(this.api.previewResults(this.data.route.id, file.name, json));
  }

  resume(id: number | null) {
    if (!id || id < 1 || !Number.isSafeInteger(id) || this.busy()) return;
    this.load(this.api.resumeResults(id));
  }

  private load(request: Observable<ImportPreview>) {
    this.error.set('');
    this.lock(true);
    request.pipe(takeUntilDestroyed(this.destroy), finalize(() => this.lock(false))).subscribe({
      next: draft => {
        if (draft.routeId !== this.data.route.id) {
          this.error.set('Ce brouillon concerne un autre parcours');
          return;
        }
        this.draftId = draft.importId;
        try { localStorage.setItem(this.key, String(draft.importId)); } catch { /* Manual recovery by ID. */ }
        if (this.preview()?.revision !== draft.revision) this.selections.set(new Map());
        this.preview.set(draft);
        this.reviewOnly.set(false);
        this.go(0);
      },
      error: err => this.error.set(err.status === 409
        ? 'Brouillon indisponible, fichier déjà déposé ou parcours verrouillé'
        : err.status === 400 ? 'Vérifie les rangs, temps, catégories, points, année et distance du fichier'
        : 'Impossible de charger le brouillon'),
    });
  }

  go(page: number) {
    this.page.set(page);
    this.searchRank.set(null);
  }

  choose(rank: number, selection?: Selection) {
    const next = new Map(this.selections());
    if (selection) next.set(rank, selection);
    else next.delete(rank);
    this.selections.set(next);
    this.searchRank.set(null);
    this.ref.disableClose = next.size > 0;
  }

  search(rank: number, query: string) {
    if (this.busy() || query.trim().length < 2) return;
    this.searchRank.set(rank);
    this.matches.set(null);
    this.error.set('');
    this.lock(true);
    this.api.runners(query.trim()).pipe(takeUntilDestroyed(this.destroy), finalize(() => this.lock(false))).subscribe({
      next: page => this.matches.set(page.content),
      error: () => this.error.set('Recherche impossible'),
    });
  }

  publish() {
    const draft = this.preview();
    if (!draft || this.busy() || this.pending() || !this.confirming()) return;
    const choices: ImportChoice[] = Array.from(this.selections(), ([rank, value]) =>
      value === 'local' ? { rank, createLocal: true } : { rank, runnerId: value.id });
    this.lock(true);
    this.error.set('');
    this.api.publishResults(draft.importId, draft.revision, choices).pipe(
      takeUntilDestroyed(this.destroy), finalize(() => this.lock(false)),
    ).subscribe({
      next: result => {
        try { localStorage.removeItem(this.key); } catch { /* Storage disabled. */ }
        this.ref.close(result);
      },
      error: err => {
        this.confirming.set(false);
        this.error.set(err.status === 409
          ? 'Conflit de publication. Actualise le brouillon et vérifie les choix.'
          : 'Publication impossible. Vérifie le parcours avant de réessayer.');
      },
    });
  }
}
