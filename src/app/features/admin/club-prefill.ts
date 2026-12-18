import { Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { AcrhoApi } from '../../core/api/acrho-api.service';
import type { Club, ClubProfile, ClubProfilePreview, ClubSuggestion } from '../../core/api/clubs';

type Field = ClubSuggestion['field'];

@Component({
  selector: 'app-club-prefill',
  imports: [FormsModule, MatButtonModule],
  templateUrl: './club-prefill.html',
  styleUrls: ['./club-profile-editor.scss', './club-prefill.scss'],
})
export class ClubPrefill {
  readonly club = input.required<Club>();
  readonly profile = input.required<ClubProfile>();
  readonly cancelled = output<void>();
  readonly applied = output<ClubProfile>();
  readonly labels: Record<Field, string> = {
    logoUrl: 'Logo', email: 'E-mail', website: 'Site officiel', facebook: 'Facebook',
    instagram: 'Instagram', strava: 'Strava', description: 'Description', history: 'Historique',
    foundedYear: 'Année de création', locality: 'Localité',
  };
  readonly busy = signal(false);
  readonly result = signal<ClubProfilePreview | null>(null);
  readonly error = signal('');
  readonly selection = new Map<Field, ClubSuggestion>();
  readonly broken = new Set<string>();
  private readonly api = inject(AcrhoApi);
  private readonly destroy = inject(DestroyRef);
  name = '';
  website = '';
  facebook = '';
  ai = false;

  ngOnInit() {
    this.name = this.club().name;
    this.website = this.profile().website ?? '';
    this.facebook = this.profile().facebook ?? '';
  }

  clear() {
    this.result.set(null);
    this.error.set('');
    this.selection.clear();
    this.broken.clear();
  }

  search() {
    if (this.busy()) return;
    this.clear();
    this.busy.set(true);
    this.api.previewClubProfile(this.club().id, this.name.trim(), this.website.trim(), this.facebook.trim(), this.ai)
      .pipe(takeUntilDestroyed(this.destroy)).subscribe({
        next: result => {
          this.result.set(result);
          this.busy.set(false);
        },
        error: () => {
          this.error.set('Recherche impossible. Vérifiez le nom et les liens puis réessayez.');
          this.busy.set(false);
        },
      });
  }

  choose(item: ClubSuggestion, checked: boolean) {
    if (checked) this.selection.set(item.field, item);
    else if (this.selection.get(item.field) === item) this.selection.delete(item.field);
  }

  apply() {
    const next = {...this.profile()};
    for (const [field, {value}] of this.selection) {
      if (field === 'foundedYear') next.foundedYear = Number(value);
      else next[field] = value;
    }
    this.applied.emit(next);
  }
}
