import { ChangeDetectorRef, inject } from '@angular/core';
import type { HttpErrorResponse } from '@angular/common/http';
import { AcrhoApi, type Me, type Page, type Runner } from '../../core/api/acrho-api.service';

export class FavoritesState {
  private readonly api = inject(AcrhoApi);
  private readonly cdr = inject(ChangeDetectorRef);
  items: Runner[] = [];
  suggestions?: Page<Runner>;
  private suggestionsRequestId = 0;
  suggestionsError = false;
  loading = false;
  error = '';
  saving = new Set<number>();
  private requestId = 0;

  constructor(
    private readonly user: () => Me | undefined,
    private readonly showingFavorites: () => boolean,
    private readonly unauthorized: (error: HttpErrorResponse) => void,
  ) {}

  reset() {
    this.requestId++;
    this.suggestionsRequestId++;
    this.items = [];
    this.suggestions = undefined;
    this.suggestionsError = false;
    this.loading = false;
    this.error = '';
    this.saving.clear();
  }

  has(id: number) { return this.items.some(runner => runner.id === id); }

  load() {
    const user = this.user();
    if (!user) return;
    const userId = user.id;
    const requestId = ++this.requestId;
    this.loading = true;
    this.error = '';
    if (this.showingFavorites()) {
      this.suggestions = undefined;
      this.loadSuggestions(0);
    }
    this.api.favorites().subscribe({
      next: runners => {
        if (this.user()?.id !== userId || requestId !== this.requestId) return;
        this.items = runners;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        if (this.user()?.id !== userId || requestId !== this.requestId) return;
        this.loading = false;
        this.error = 'Impossible de charger les favoris.';
        if (error.status === 401) this.unauthorized(error);
        this.cdr.markForCheck();
      },
    });
  }

  loadSuggestions(page: number) {
    const userId = this.user()?.id;
    const runnerId = this.user()?.runnerId;
    const requestId = ++this.suggestionsRequestId;
    this.suggestionsError = false;
    if (!runnerId) return;

    const isCurrent = () => this.user()?.id === userId && this.user()?.runnerId === runnerId
      && requestId === this.suggestionsRequestId;
    this.api.favoriteSuggestions(page).subscribe({
      next: suggestions => {
        if (!isCurrent()) return;
        const lastPage = Math.max(0, Math.ceil(suggestions.total / suggestions.size) - 1);
        if (suggestions.page > lastPage) {
          this.loadSuggestions(lastPage);
          return;
        }
        this.suggestions = suggestions;
        this.cdr.markForCheck();
      },
      error: () => {
        if (!isCurrent()) return;
        this.suggestionsError = true;
        this.cdr.markForCheck();
      },
    });
  }

  toggle(runner: Runner) {
    const user = this.user();
    if (!user || this.saving.has(runner.id) || this.loading || this.error) return;
    const userId = user.id;
    const remove = this.has(runner.id);
    this.saving.add(runner.id);
    this.error = '';
    const request = remove ? this.api.removeFavorite(runner.id) : this.api.addFavorite(runner.id);
    request.subscribe({
      next: () => {
        this.saving.delete(runner.id);
        if (this.user()?.id !== userId) return;
        this.requestId++;
        this.loading = false;
        this.items = this.items.filter(favorite => favorite.id !== runner.id);
        if (!remove) this.items.push(runner);
        this.items.sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName));
        if (this.showingFavorites()) this.loadSuggestions(this.suggestions?.page ?? 0);
        this.cdr.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        this.saving.delete(runner.id);
        if (this.user()?.id !== userId) return;
        this.error = 'Impossible de modifier les favoris.';
        if (error.status === 401) this.unauthorized(error);
        this.cdr.markForCheck();
      },
    });
  }
}
