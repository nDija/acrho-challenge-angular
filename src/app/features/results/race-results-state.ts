import { ViewportScroller } from '@angular/common';
import type { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, DestroyRef, inject } from '@angular/core';
import type { PageEvent } from '@angular/material/paginator';
import { catchError, of, type Observable, type Subscription } from 'rxjs';
import { AcrhoApi, type RaceDetail, type RacePhoto, type Result } from '../../core/api/acrho-api.service';

export class RaceResultsState {
  private readonly api = inject(AcrhoApi);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly viewport = inject(ViewportScroller);
  private raceRequest?: Subscription;
  private pageRequest?: Subscription;

  race?: RaceDetail;
  photo?: Observable<RacePhoto | null>;
  photoFailed = false;
  mobilePhotoFailed = false;
  loading = false;
  routeId?: number;
  items: Result[] = [];
  total = 0;
  page = 0;
  size = 20;
  query = '';
  category = '';
  gender = '';
  showFilters = false;

  constructor(
    private readonly browser: boolean,
    private readonly setError: (message: string) => void,
    private readonly fail: (error: HttpErrorResponse) => void,
  ) {
    inject(DestroyRef).onDestroy(() => this.close());
  }

  close() {
    this.raceRequest?.unsubscribe();
    this.pageRequest?.unsubscribe();
    this.race = undefined;
    this.photo = undefined;
    this.routeId = undefined;
    this.items = [];
    this.total = 0;
    this.page = 0;
    this.loading = false;
  }

  photoError(image: HTMLImageElement, photo: RacePhoto) {
    if (!this.mobilePhotoFailed && photo.mobileUrl && image.currentSrc === photo.mobileUrl) {
      this.mobilePhotoFailed = true;
    } else {
      this.photoFailed = true;
    }
  }

  open(id: number) {
    this.close();
    this.loading = true;
    this.setError('');
    this.raceRequest = this.api.race(id).subscribe({
      next: (x) => {
        this.race = x;
        this.viewport.scrollToPosition([0, 0]);
        this.photoFailed = this.mobilePhotoFailed = false;
        this.photo = x.photo ? of(x.photo) : this.browser
          ? this.api.racePhoto(x.id).pipe(catchError(() => of(null)))
          : undefined;
        this.loading = false;
        const selected = x.routes?.find(route => route.challenge) ?? x.routes?.[0];
        if (selected) this.load(selected.id);
        this.cdr.markForCheck();
      },
      error: (e) => {
        this.loading = false;
        this.fail(e);
        this.cdr.markForCheck();
      },
    });
  }

  load(routeId: number, page = 0) {
    this.pageRequest?.unsubscribe();
    this.setError('');
    if (this.routeId !== routeId) {
      this.items = [];
      this.total = 0;
      this.page = 0;
    }
    this.routeId = routeId;
    this.loading = true;
    this.pageRequest = this.api.results(routeId, page, this.size, this.query, this.category, this.gender).subscribe({
      next: (x) => {
        this.items = x.content;
        this.total = x.total;
        this.page = x.page;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (e) => {
        this.loading = false;
        this.items = [];
        this.total = 0;
        if (e.status === 404) this.setError('Les résultats ne sont pas publiés pour cette course.');
        else this.fail(e);
        this.cdr.markForCheck();
      },
    });
  }

  applyFilters() {
    if (this.routeId == null) return;
    this.page = 0;
    this.load(this.routeId);
  }

  clearFilters() {
    this.query = '';
    this.category = '';
    this.gender = '';
    this.applyFilters();
  }

  changePage(event: PageEvent) {
    this.size = event.pageSize;
    if (this.routeId != null) this.load(this.routeId, event.pageIndex);
  }
}
