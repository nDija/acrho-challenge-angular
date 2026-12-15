import { ChangeDetectorRef, DestroyRef, inject } from '@angular/core';
import type { HttpErrorResponse } from '@angular/common/http';
import type { Subscription } from 'rxjs';
import { AcrhoApi, type Runner, type RunnerSearchMode } from '../../core/api/acrho-api.service';

export class RunnerSearchState {
  private readonly api = inject(AcrhoApi);
  private readonly cdr = inject(ChangeDetectorRef);
  private timer?: ReturnType<typeof setTimeout>;
  private request?: Subscription;

  readonly pageSize = 20;
  mode: RunnerSearchMode = 'name';
  query = '';
  items: Runner[] = [];
  total = 0;
  page = 0;
  loading = false;
  searched = false;

  constructor(
    private readonly authenticated: () => boolean,
    private readonly clearError: () => void,
    private readonly fail: (error: HttpErrorResponse) => void,
  ) {
    inject(DestroyRef).onDestroy(() => this.cancel());
  }

  private cancel() {
    clearTimeout(this.timer);
    this.request?.unsubscribe();
    this.loading = false;
  }

  reset() {
    this.cancel();
    this.query = '';
    this.items = [];
    this.total = 0;
    this.page = 0;
    this.searched = false;
  }

  setMode(mode: RunnerSearchMode) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.reset();
    this.clearError();
  }

  updateQuery(value: string) {
    this.reset();
    this.query = value;
    this.clearError();
    if (this.authenticated() && this.valid(value.trim())) {
      this.timer = setTimeout(() => this.search(), 300);
    }
  }

  search(page = 0) {
    this.cancel();
    const query = this.query.trim();
    if (!this.authenticated() || !this.valid(query)) return;
    this.clearError();
    this.loading = true;
    this.cdr.markForCheck();
    this.request = this.api.runners(query, page, this.pageSize, this.mode).subscribe({
      next: result => {
        this.items = result.content;
        this.total = result.total;
        this.page = result.page;
        this.loading = false;
        this.searched = true;
        this.cdr.markForCheck();
      },
      error: error => {
        this.loading = false;
        this.fail(error);
        this.cdr.markForCheck();
      },
    });
  }

  private valid(query: string): boolean {
    return this.mode === 'bib'
      ? /^\d+$/.test(query) && Number(query) > 0 && Number(query) <= 2_147_483_647
      : query.length >= 2;
  }
}
