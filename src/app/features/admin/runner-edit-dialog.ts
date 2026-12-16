import { Component, Injector, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { AcrhoApi } from '../../core/api/acrho-api.service';
import type { EditableRunner, Registration, RunnerEdit } from '../../core/api/runner-edit';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

interface EditorData { id: number; year?: number; source?: string | null }

export function editProfile(injector: Injector, data: EditorData) {
  return injector.get(MatDialog).open<RunnerEditDialog, EditorData, boolean>(RunnerEditDialog, {
    panelClass: 'admin-dialog', width: '680px', maxWidth: '96vw', data,
  }).afterClosed();
}

@Component({
  selector: 'app-runner-edit-dialog',
  imports: [FormsModule, MatButtonModule, MatDialogModule, TranslatePipe],
  templateUrl: './runner-edit-dialog.html',
  styleUrl: './runner-edit-dialog.scss',
})
export class RunnerEditDialog {
  private readonly api = inject(AcrhoApi);
  private readonly ref = inject(MatDialogRef<RunnerEditDialog, boolean>);
  readonly data = inject<EditorData>(MAT_DIALOG_DATA);
  readonly profile = signal<EditableRunner | null>(null);
  readonly error = signal('');
  readonly saving = signal(false);
  readonly currentYear = new Date().getFullYear();
  scope: 'PROFILE' | RunnerEdit['scope'] = 'PROFILE';
  confirmClosed = false;
  preview: { year: number; previous: string; target: string; count: number; closed: boolean }[] = [];
  skipped = 0;
  readonly selected = new Set<number>();
  readonly raceClubs = new Map<number, string>();
  races: EditableRunner['results'] = [];
  season: Registration | null = null;

  constructor() {
    this.api.editableRunner(this.data.id).subscribe({
      next: profile => {
        this.profile.set(profile);
        this.selectYear(this.data.year);
      },
      error: () => this.error.set('Fiche indisponible'),
    });
  }

  selectYear(year?: number) {
    const seasons = this.profile()?.seasons ?? [];
    const season = seasons.find(s => s.year === year) ?? seasons[0];
    this.season = season ? { ...season } : null;
    this.races = this.profile()?.results.filter(r => r.year === season?.year) ?? [];
    this.raceClubs.clear();
    this.chooseScope('PROFILE');
  }

  changeClub(result: EditableRunner['results'][number], value: string) {
    if (value.trim() === (result.club ?? '')) this.raceClubs.delete(result.id);
    else this.raceClubs.set(result.id, value);
  }

  get seasonChanged() {
    const old = this.profile()?.seasons.find(s => s.year === this.season?.year);
    return !!old && (old.bib !== this.season?.bib || old.club !== this.season?.club);
  }

  verified(year: number) {
    return this.profile()?.seasonRules?.[year]?.rules.status === 'VERIFIED';
  }

  get hasVerifiedResults() {
    return this.profile()?.results.some(r => this.verified(r.year));
  }

  excludedYears = new Set<number>();

  private categoryFor(year: number) {
    const p = this.profile();
    if (!p?.identity.birthYear) return null;
    const rules = p.seasonRules?.[year]?.rules;
    const age = year - p.identity.birthYear - (rules?.ageBasis === 'PREVIOUS_YEAR_END' ? 1 : 0);
    return (rules?.bands ?? p.bands).find(b => b.gender === p.identity.gender && age >= b.minAge
      && (b.maxAge == null || age <= b.maxAge))?.code ?? null;
  }

  get category() {
    return this.season && this.categoryFor(this.season.year);
  }

  get differences() {
    const category = this.category;
    return category ? this.races.filter(r => r.category !== category) : [];
  }

  chooseScope(scope: typeof this.scope) {
    this.scope = scope;
    this.selected.clear();
    this.refreshPreview();
  }

  toggle(id: number, checked: boolean) {
    if (checked) this.selected.add(id);
    else this.selected.delete(id);
    this.refreshPreview();
  }

  private refreshPreview() {
    this.confirmClosed = false;
    this.excludedYears.clear();
    this.skipped = 0;
    this.preview = [];
    if (this.scope === 'PROFILE') return;
    const results = this.scope === 'CAREER' ? this.profile()!.results : this.races;
    const groups = new Map<string, typeof this.preview[number]>();
    for (const result of results) {
      if (this.scope === 'MANUAL' && !this.selected.has(result.id)) continue;
      if (this.scope !== 'MANUAL' && !this.verified(result.year)) {
        this.excludedYears.add(result.year);
        continue;
      }
      const target = this.categoryFor(result.year);
      if (!target) {
        this.skipped++;
        continue;
      }
      if (result.category === target) continue;
      this.selected.add(result.id);
      const key = result.year + '/' + result.category;
      const group = groups.get(key) ?? { year: result.year, previous: result.category ?? '—',
        target, count: 0, closed: result.closed };
      group.count++;
      groups.set(key, group);
    }
    this.preview = [...groups.values()].sort((a, b) => b.year - a.year);
  }

  get needsConfirmation() {
    return this.preview.some(row => row.closed) && !this.confirmClosed;
  }

  save() {
    const profile = this.profile();
    if (!profile || this.saving() || this.needsConfirmation) return;
    this.saving.set(true);
    this.ref.disableClose = true;
    this.error.set('');
    this.api.updateRunner(this.data.id, {
      revision: profile.revision, identity: profile.identity, season: this.season,
      scope: this.scope === 'PROFILE' || !this.selected.size ? 'MANUAL' : this.scope,
      corrections: [...this.selected], confirmClosed: this.confirmClosed,
      raceClubs: Array.from(this.raceClubs, ([resultId, name]) => ({ resultId, club: name.trim() || null })),
    }).subscribe({
      next: () => this.ref.close(true),
      error: err => {
        this.saving.set(false);
        this.ref.disableClose = false;
        this.error.set(err.status === 409 ? 'Fiche modifiée ou dossard déjà attribué' : 'Enregistrement impossible');
      },
    });
  }
}
