import { Component, computed, DestroyRef, inject, Injector, input, OnChanges, signal } from '@angular/core';
import { KeyValuePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { AcrhoApi } from '../../core/api/acrho-api.service';
import type { RuleRevision, SeasonAnalysis, SeasonFinding } from '../../core/api/season-rules';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

@Component({
  selector: 'app-season-anomalies',
  imports: [KeyValuePipe, MatButtonModule, TranslatePipe],
  templateUrl: './season-anomalies.html',
  styleUrl: './season-anomalies.scss',
})
export class SeasonAnomalies implements OnChanges {
  private readonly api = inject(AcrhoApi);
  private readonly injector = inject(Injector);
  private readonly destroy = inject(DestroyRef);
  readonly revision = input.required<RuleRevision>();
  readonly report = signal<SeasonAnalysis | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly search = signal('');
  readonly reason = signal('');
  readonly showIncomplete = signal(false);
  readonly incompleteCount = computed(() =>
    this.report()?.findings.filter(f => f.reason === 'MISSING_YEAR').length ?? 0);
  readonly visible = signal(20);
  readonly labels = {
    CATEGORY_MISMATCH: 'Catégorie incohérente',
    MISSING_YEAR: 'Année de naissance manquante',
    INVALID_YEAR: 'Année de naissance invalide',
    NO_BAND: 'Aucune tranche applicable',
  };
  readonly filtered = computed(() => {
    const query = this.search().trim().toLowerCase();
    return this.report()?.findings.filter(f =>
      (this.showIncomplete() || f.reason !== 'MISSING_YEAR')
      && (!this.reason() || f.reason === this.reason())
      && [`${f.firstName} ${f.lastName}`, `${f.lastName} ${f.firstName}`, String(f.runnerId)]
        .some(value => value.toLowerCase().includes(query))) ?? [];
  });

  toggleIncomplete(show: boolean) {
    this.showIncomplete.set(show);
    if (!show && this.reason() === 'MISSING_YEAR') this.reason.set('');
    this.visible.set(20);
  }

  ngOnChanges() {
    this.showIncomplete.set(false);
    this.report.set(null);
    this.search.set('');
    this.reason.set('');
    this.error.set('');
    this.busy.set(false);
  }

  analyze() {
    const current = this.revision();
    if (this.busy() || current.rules.status !== 'VERIFIED') return;
    this.busy.set(true);
    this.error.set('');
    this.report.set(null);
    this.visible.set(20);
    this.api.seasonAnomalies(current.year).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: report => {
        if (this.revision() !== current) return;
        this.busy.set(false);
        if (report.year !== current.year || report.version !== current.version) {
          this.error.set('Le règlement a changé. Recharge la saison.');
        } else this.report.set(report);
      },
      error: err => {
        if (this.revision() !== current) return;
        this.busy.set(false);
        this.error.set(err.status === 409 ? 'Le règlement a changé. Recharge la saison.' : 'Analyse indisponible');
      },
    });
  }

  async edit(finding: SeasonFinding) {
    const current = this.revision();
    const { editProfile } = await import('./runner-edit-dialog');
    if (this.destroy.destroyed || current !== this.revision()) return;
    editProfile(this.injector, { id: finding.runnerId, year: current.year })
      .pipe(takeUntilDestroyed(this.destroy)).subscribe(saved => {
        if (saved && current === this.revision()) this.analyze();
      });
  }
}
