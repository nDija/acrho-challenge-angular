import { Component, Injector, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { AcrhoApi } from '../../core/api/acrho-api.service';
import type { EditableRunner, Registration } from '../../core/api/runner-edit';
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
    this.selected.clear();
  }

  changeClub(result: EditableRunner['results'][number], value: string) {
    if (value.trim() === (result.club ?? '')) this.raceClubs.delete(result.id);
    else this.raceClubs.set(result.id, value);
  }

  get seasonChanged() {
    const old = this.profile()?.seasons.find(s => s.year === this.season?.year);
    return !!old && (old.bib !== this.season?.bib || old.club !== this.season?.club);
  }

  get category() {
    const p = this.profile();
    if (!p || !this.season || !p.identity.birthYear) return null;
    const age = this.season.year - p.identity.birthYear;
    return p.bands.find(b => b.gender === p.identity.gender && age >= b.minAge
      && (b.maxAge == null || age <= b.maxAge))?.code ?? null;
  }

  get differences() {
    const category = this.category;
    return category ? this.profile()!.results.filter(r => r.year === this.season?.year && r.category !== category) : [];
  }

  save() {
    const profile = this.profile();
    if (!profile || this.saving()) return;
    this.saving.set(true);
    this.ref.disableClose = true;
    this.error.set('');
    this.api.updateRunner(this.data.id, {
      revision: profile.revision, identity: profile.identity, season: this.season,
      corrections: this.differences.filter(r => this.selected.has(r.id)).map(r => r.id),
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
