import { SeasonAnomalies } from './season-anomalies';
import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { forkJoin } from 'rxjs';
import { AcrhoApi, Season } from '../../core/api/acrho-api.service';
import type { AgeBand, RuleHistory, RuleImpact, RuleRevision, SeasonRules } from '../../core/api/season-rules';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

const validInt = (n: number, min = 0) => Number.isInteger(n) && n >= min && n <= 2147483647;

export function ruleError(r: SeasonRules) {
  const { minimumParticipations: min, bestResults, bonusPerRace: bonus, bonusLimit: limit } = r.scoring;
  if (!validInt(min, 1) || !validInt(bestResults, 1) || !validInt(bonus) || !validInt(limit)
      || !validInt(bonus * (limit - min))) return 'Vérifie les seuils et le plafond du bonus';
  let distance = -1;
  let age = 0;
  for (const limit of r.ageLimits ?? []) {
    if (!validInt(limit.aboveMeters, distance + 1) || !validInt(limit.minimumAge, age + 1)) {
      return 'Les distances et les âges doivent augmenter à chaque seuil.';
    }
    distance = limit.aboveMeters;
    age = limit.minimumAge;
  }
  if (!r.bands.length) return 'Ajoute au moins une catégorie';
  for (const [i, band] of r.bands.entries()) {
    if (!validInt(band.minAge) || (band.maxAge !== null && !validInt(band.maxAge, band.minAge))) {
      return 'Âges invalides · ' + band.code;
    }
    const overlap = r.bands.slice(0, i).find(b => b.gender === band.gender
      && b.minAge <= (band.maxAge ?? Infinity) && band.minAge <= (b.maxAge ?? Infinity));
    if (overlap) return 'Tranches superposées · ' + overlap.code + ' / ' + band.code;
  }
  return '';
}

@Component({
  selector: 'app-admin-season-rules',
  imports: [SeasonAnomalies, DatePipe, FormsModule, MatButtonModule, TranslatePipe],
  templateUrl: './admin-season-rules.html',
  styleUrl: './admin-season-rules.scss',
})
export class AdminSeasonRules {
  private readonly api = inject(AcrhoApi);
  readonly busy = signal(true);
  readonly error = signal('');
  readonly statuses = {
    UNKNOWN: 'Inconnu', PROVISIONAL: 'Provisoire', VERIFIED: 'Vérifié', NO_STANDINGS: 'Sans classement',
  };
  readonly keys = Object.keys(this.statuses) as SeasonRules['status'][];
  seasons: Season[] = [];
  catalog: AgeBand[] = [];
  season?: Season;
  original?: RuleRevision;
  draft?: SeasonRules;
  history: RuleHistory[] = [];
  copyFrom: number | null = null;
  impact: RuleImpact[] | null = null;
  visible = 20;
  confirmed = false;
  message = '';
  private reviewed = '';

  constructor() {
    forkJoin({ seasons: this.api.seasons(), catalog: this.api.categories() }).pipe(takeUntilDestroyed()).subscribe({
      next: ({ seasons, catalog }) => {
        this.catalog = catalog;
        this.seasons = [...seasons].sort((a, b) => b.year - a.year);
        this.busy.set(false);
        if (seasons.length) this.load(this.seasons.find(s => s.year === new Date().getFullYear()) ?? this.seasons[0]);
        else this.error.set('Aucune saison disponible');
      },
      error: this.failed,
    });
  }

  private readonly failed = (err: { status: number }) => {
    this.busy.set(false);
    this.error.set(err.status === 409 ? 'Le règlement a changé. Recharge la saison.'
      : 'Opération impossible. Vérifie les données et réessaie.');
  };

  get dirty() {
    return JSON.stringify(this.draft) !== JSON.stringify(this.original?.rules);
  }

  load(season: Season) {
    if (this.busy() || this.dirty) return;
    this.season = season;
    this.original = this.draft = undefined;
    this.history = [];
    this.reset();
    this.busy.set(true);
    forkJoin({ revision: this.api.seasonRules(season.year), history: this.api.rulesHistory(season.year) })
      .subscribe({
        next: ({ revision, history }) => {
          this.original = revision;
          this.history = history;
          this.reset();
          this.busy.set(false);
        },
        error: this.failed,
      });
  }

  reset() {
    this.draft = this.original && structuredClone(this.original.rules);
    this.copyFrom = null;
    this.changed();
  }

  changed() {
    this.impact = null;
    this.confirmed = false;
    this.message = '';
    this.error.set('');
    this.reviewed = '';
  }

  copy() {
    if (!this.original || !this.copyFrom || this.busy() || this.dirty) return;
    this.busy.set(true);
    this.api.seasonRules(this.original.year, this.copyFrom).subscribe({
      next: revision => {
        if (revision.version !== this.original?.version) return this.failed({ status: 409 });
        this.draft = revision.rules;
        this.changed();
        this.message = 'Copie provisoire à vérifier avant enregistrement';
        this.busy.set(false);
      },
      error: this.failed,
    });
  }

  get available() {
    return this.catalog.filter(c => !this.draft?.bands.some(b => b.code === c.code));
  }

  add(code: string) {
    const item = this.available.find(b => b.code === code);
    if (!item || !this.draft) return;
    const { gender, minAge, maxAge } = item;
    this.draft.bands.push({ code, gender, minAge: minAge ?? 0, maxAge });
    this.changed();
  }

  addLimit() {
    if (!this.draft) return;
    const limits = this.draft.ageLimits ??= [];
    const previous = limits.at(-1);
    limits.push({ aboveMeters: previous ? previous.aboveMeters + 1000 : 0,
      minimumAge: previous ? previous.minimumAge + 1 : 1 });
    this.changed();
  }

  get invalid() { return this.draft ? ruleError(this.draft) : ''; }
  get closed() { return this.season?.status === 'CLOSED'; }

  preview() {
    if (!this.original || !this.draft || this.invalid || !this.dirty || this.busy()) return;
    this.changed();
    this.busy.set(true);
    const { year, version } = this.original;
    const rules = structuredClone(this.draft);
    this.api.previewRules(year, { version, rules, confirmClosed: false }).subscribe({
      next: rows => {
        this.reviewed = JSON.stringify(rules);
        this.impact = rows;
        this.visible = 20;
        this.busy.set(false);
      },
      error: this.failed,
    });
  }

  save() {
    if (!this.original || !this.draft || !this.impact || this.busy() || (this.closed && !this.confirmed)
        || this.reviewed !== JSON.stringify(this.draft)) return;
    this.busy.set(true);
    const { year, version } = this.original;
    this.api.saveRules(year, { version, rules: this.draft, confirmClosed: this.closed && this.confirmed }).subscribe({
      next: revision => {
        this.original = revision;
        this.reset();
        this.message = 'Règlement enregistré';
        this.history = [];
        this.api.rulesHistory(year).subscribe({
          next: rows => { this.history = rows; this.busy.set(false); },
          error: () => { this.busy.set(false); this.error.set('Historique indisponible'); },
        });
      },
      error: err => { this.changed(); this.failed(err); },
    });
  }
}
