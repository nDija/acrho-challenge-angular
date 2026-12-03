import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, DestroyRef, inject, Injectable, input, OnChanges, output, type SimpleChanges, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { catchError, finalize, map, of, Subject, switchMap } from 'rxjs';
import { AcrhoApi, AdminRace, GooglePlacesPhotoPreview, RacePhoto, RacePhotoCandidate, UnsplashPhotoCandidate } from '../../core/api/acrho-api.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { RacePhotoCredit } from '../races/race-photo-credit';

type PhotoSelection = { raceId: number; photo: RacePhoto; failed: false };

@Injectable({ providedIn: 'root' })
class RacePhotoUpdates {
  readonly saved = new Subject<PhotoSelection>();
}

@Component({
  selector: 'app-admin-race-photo',
  imports: [MatButtonModule, MatIconModule, NgTemplateOutlet, TranslatePipe, RacePhotoCredit],
  templateUrl: './admin-race-photo.html',
  styleUrl: './admin-race-photo.scss',
})
export class AdminRacePhoto implements OnChanges {
  private readonly destroyRef = inject(DestroyRef);
  private readonly api = inject(AcrhoApi);
  private readonly updates = inject(RacePhotoUpdates);
  readonly race = input.required<Pick<AdminRace, 'id' | 'city' | 'name'>>();
  readonly disabled = input(false);
  readonly showCurrent = input(false);
  readonly idPrefix = input.required<string>();
  readonly photoSaved = output<void>();

  private readonly racePhoto = toSignal(toObservable(this.race).pipe(
    switchMap(race => this.api.findOrDiscoverAdminRacePhoto(race.id).pipe(
      map(photo => ({ raceId: race.id, photo, failed: false })),
      catchError(() => of({ raceId: race.id, photo: null, failed: true })),
    )),
  ));
  private readonly savedPhoto = signal<PhotoSelection | null>(null);
  readonly upload = signal<{ file: File; preview: string } | null>(null);
  readonly uploadAuthor = signal('');
  readonly uploadError = signal<string | null>(null);
  readonly photoPickerOpen = signal(false);
  readonly photoCandidates = signal<RacePhotoCandidate[] | null>(null);
  readonly googlePlacesPreviews = signal<GooglePlacesPhotoPreview[] | null>(null);
  readonly googlePlacesLoading = signal(false);
  readonly wikimediaRulesOpen = signal(false);
  readonly unsplashRulesOpen = signal(false);
  readonly googlePlacesRulesOpen = signal(false);
  readonly googlePlacesError = signal(false);
  readonly unsplashCandidates = signal<UnsplashPhotoCandidate[] | null>(null);
  readonly unsplashLoading = signal(false);
  readonly unsplashError = signal<string | null>(null);
  readonly photoLoading = signal(false);
  readonly photoSaving = signal(false);
  readonly photoNotice = signal<{ success: boolean; text: string } | null>(null);

  readonly photoResult = computed(() => {
    const saved = this.savedPhoto();
    if (saved?.raceId === this.race().id) return saved;
    const result = this.racePhoto();
    return result?.raceId === this.race().id ? result : null;
  });
  constructor() {
    this.destroyRef.onDestroy(() => this.clearUpload());
    this.updates.saved.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(selection => {
      if (this.race().id === selection.raceId) this.savedPhoto.set(selection);
    });
  }

  ngOnChanges(changes: SimpleChanges) {
    if (!changes['race']) return;
    this.savedPhoto.set(null);
    this.clearUpload();
    this.uploadAuthor.set('');
    this.uploadError.set(null);
    this.photoPickerOpen.set(false);
    this.googlePlacesPreviews.set(null);
    this.googlePlacesLoading.set(false);
    this.googlePlacesError.set(false);
    this.photoCandidates.set(null);
    this.unsplashCandidates.set(null);
    this.unsplashLoading.set(false);
    this.unsplashError.set(null);
    this.photoLoading.set(false);
    this.photoNotice.set(null);
  }

  private publishPhoto(raceId: number, photo: RacePhoto) {
    this.updates.saved.next({ raceId, photo, failed: false });
    this.photoSaved.emit();
  }

  loadPhotoCandidates() {
    const race = this.race();
    if (this.photoLoading() || this.photoSaving() || this.disabled()) return;
    this.photoLoading.set(true);
    this.photoNotice.set(null);
    this.api.adminRacePhotoCandidates(race.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: candidates => {
        if (this.race() !== race) return;
        this.photoCandidates.set(candidates);
        this.photoLoading.set(false);
      },
      error: () => {
        if (this.race() !== race) return;
        this.photoNotice.set({ success: false, text: 'Impossible de charger les autres photos.' });
        this.photoLoading.set(false);
      },
    });
  }

  loadUnsplashCandidates(query: string) {
    const race = this.race();
    if (this.unsplashLoading() || this.photoSaving() || this.disabled()) return;
    this.unsplashLoading.set(true);
    this.unsplashError.set(null);
    this.unsplashCandidates.set(null);
    this.api.adminUnsplashPhotoCandidates(race.id, query.trim()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: candidates => {
        if (this.race() !== race) return;
        this.unsplashCandidates.set(candidates);
        this.unsplashLoading.set(false);
      },
      error: error => {
        if (this.race() !== race) return;
        this.unsplashError.set(error?.error?.detail || 'Impossible de charger les photos Unsplash.');
        this.unsplashLoading.set(false);
      },
    });
  }

  loadGooglePlacesPreviews() {
    const race = this.race();
    if (!race.city?.trim() || this.googlePlacesLoading() || this.photoSaving() || this.disabled()) return;
    this.googlePlacesLoading.set(true);
    this.googlePlacesError.set(false);
    this.googlePlacesPreviews.set(null);
    this.api.adminGooglePlacesPhotoPreviews(race.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: previews => {
        if (this.race() !== race) return;
        this.googlePlacesPreviews.set(previews);
        this.googlePlacesLoading.set(false);
      },
      error: () => {
        if (this.race() !== race) return;
        this.googlePlacesError.set(true);
        this.googlePlacesLoading.set(false);
      },
    });
  }

  chooseUpload(input: HTMLInputElement) {
    this.clearUpload();
    this.uploadError.set(null);
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size === 0 || file.size > 8 * 1024 * 1024) {
      this.uploadError.set('Choisis une photo de 8 Mo maximum.');
      return;
    }
    this.upload.set({ file, preview: URL.createObjectURL(file) });
  }

  private clearUpload() {
    const upload = this.upload();
    if (upload) URL.revokeObjectURL(upload.preview);
    this.upload.set(null);
  }

  saveUpload() {
    const race = this.race();
    const upload = this.upload();
    const author = this.uploadAuthor().trim();
    if (!upload || !author || this.photoSaving() || this.disabled()) return;

    this.photoSaving.set(true);
    this.photoNotice.set(null);
    this.uploadError.set(null);
    this.api.uploadAdminRacePhoto(race.id, upload.file, author).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.photoSaving.set(false)),
    ).subscribe({
      next: photo => {
        this.publishPhoto(race.id, photo);
        this.photoNotice.set({ success: true, text: 'Photo enregistrée pour le mail et la fiche de course.' });
        this.clearUpload();
        this.uploadAuthor.set('');
      },
      error: error => this.uploadError.set(error?.error?.detail || 'Impossible d’importer la photo.'),
    });
  }

  choosePhoto(candidate: RacePhotoCandidate | UnsplashPhotoCandidate) {
    const race = this.race();
    if (this.photoSaving() || this.disabled()) return;
    this.photoSaving.set(true);
    this.photoNotice.set(null);
    const selection = 'id' in candidate
      ? this.api.selectAdminUnsplashPhoto(race.id, candidate.id)
      : this.api.selectAdminRacePhoto(race.id, candidate.filename);
    selection.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.photoSaving.set(false)),
    ).subscribe({
      next: photo => {
        this.publishPhoto(race.id, photo);
        this.photoNotice.set({ success: true, text: 'Photo enregistrée pour le mail et la fiche de course.' });
      },
      error: error => this.photoNotice.set({ success: false, text: error?.error?.detail || 'Impossible d’enregistrer la photo.' }),
    });
  }
}
