import { Component, DestroyRef, inject, Injector, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { AcrhoApi, AdminRunner, AdminRunnerPage } from '../../core/api/acrho-api.service';
import { editProfile } from './runner-edit-dialog';

@Component({
  selector: 'app-admin-runners',
  imports: [MatButtonModule],
  templateUrl: './admin-runners.html',
  styleUrl: './admin-runners.scss',
})
export class AdminRunners {
  private readonly api = inject(AcrhoApi);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly search$ = new Subject<string>();

  readonly page = signal(0);
  readonly size = signal(20);
  readonly query = signal('');
  readonly anonymized = signal<boolean | null>(null);
  readonly data = signal<AdminRunnerPage | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly confirming = signal<number | null>(null);

  constructor() {
    this.search$.pipe(debounceTime(250), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(value => {
        this.query.set(value);
        this.page.set(0);
        this.load();
      });
    this.load();
  }

  search(value: string) {
    this.search$.next(value);
  }

  filter(value: string) {
    this.anonymized.set(value === 'anonymized' ? true : value === 'visible' ? false : null);
    this.page.set(0);
    this.load();
  }

  sizeChange(value: string) {
    const size = Number(value);
    if (Number.isFinite(size) && size > 0) {
      this.size.set(Math.min(100, Math.max(1, Math.trunc(size))));
      this.page.set(0);
      this.load();
    }
  }

  previous() {
    if (this.page() > 0) {
      this.page.update(value => value - 1);
      this.load();
    }
  }

  next() {
    const totalPages = this.data()?.totalPages ?? 0;
    if (this.page() < totalPages - 1) {
      this.page.update(value => value + 1);
      this.load();
    }
  }

  load() {
    this.loading.set(true);
    this.error.set('');
    this.api.adminRunners(this.page(), this.size(), this.query().trim(), this.anonymized())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: page => {
          this.data.set(page);
          this.loading.set(false);
        },
        error: () => {
          this.error.set('Chargement impossible');
          this.loading.set(false);
        },
      });
  }

  edit(runner: AdminRunner) {
    if (runner.anonymized) return;
    editProfile(this.injector, { id: runner.id }).subscribe(saved => {
      if (saved) this.load();
    });
  }

  toggleAnonymize(runner: AdminRunner) {
    if (this.confirming() === runner.id) {
      this.confirming.set(null);
      this.api.setRunnerAnonymization(runner.id, !runner.anonymized).subscribe({
        next: () => {
          this.notice.set(runner.anonymized ? 'Coureur réactivé.' : 'Coureur anonymisé.');
          this.load();
        },
        error: () => this.error.set('Action impossible'),
      });
    } else {
      this.confirming.set(runner.id);
    }
  }

  cancelConfirm() {
    this.confirming.set(null);
  }
}