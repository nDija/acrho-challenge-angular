import { AfterViewInit, Component, DestroyRef, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ClubPrefill } from './club-prefill';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { AcrhoApi } from '../../core/api/acrho-api.service';
import type { Club, ClubProfile } from '../../core/api/clubs';

@Component({
  selector: 'app-club-profile-editor',
  imports: [FormsModule, MatButtonModule, ClubPrefill],
  templateUrl: './club-profile-editor.html',
  styleUrl: './club-profile-editor.scss',
})
export class ClubProfileEditor implements AfterViewInit {
  readonly club = input.required<Club>();
  readonly saved = output<boolean>();
  readonly done = output<string>();
  readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  readonly profile = signal<ClubProfile | null>(null);
  readonly searching = signal(false);
  readonly error = signal('');
  readonly saving = signal(false);
  readonly year = new Date().getFullYear();
  readonly links = [
    ['logoUrl', 'Logo du club'], ['website', 'Site officiel'], ['facebook', 'Facebook'],
    ['instagram', 'Instagram'], ['strava', 'Strava'],
  ] as const;
  private readonly api = inject(AcrhoApi);
  private readonly destroy = inject(DestroyRef);

  ngAfterViewInit() {
    this.dialog().nativeElement.showModal();
    this.api.editClubProfile(this.club().id).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: profile => this.profile.set(profile),
      error: () => this.error.set('Impossible de charger la fiche.'),
    });
  }

  dismiss() {
    if (this.searching()) this.searching.set(false);
    else if (!this.saving()) this.done.emit('');
  }

  save(profile: ClubProfile) {
    if (this.saving()) return;
    if (profile.published && !Object.entries(profile).some(([key, value]) =>
      key !== 'published' && key !== 'logoBackground' && value != null && String(value).trim())) {
      this.error.set('Renseignez au moins une information avant de publier.');
      return;
    }
    this.error.set('');
    this.saving.set(true);
    this.api.saveClubProfile(this.club().id, profile).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: () => {
        this.saved.emit(profile.published);
        this.done.emit(profile.published ? 'Fiche publiée.' : 'Fiche enregistrée en brouillon.');
      },
      error: e => {
        this.saving.set(false);
        this.error.set(e.status === 400 ? 'Vérifiez les adresses, les liens HTTPS et l’année.' : 'Enregistrement impossible. Réessayez.');
      },
    });
  }
}
