import { ChangeDetectorRef, inject } from '@angular/core';
import type { HttpErrorResponse } from '@angular/common/http';
import { catchError, forkJoin, map, of } from 'rxjs';
import { AcrhoApi, type Me, type Runner } from '../../core/api/acrho-api.service';

export type RunnerAppearance = Partial<Pick<Runner, 'bannerColor' | 'pictureUrl'>>;

export class AccountState {
  private readonly api = inject(AcrhoApi);
  private readonly cdr = inject(ChangeDetectorRef);
  me?: Me;
  confirmAccountDeletion = false;
  deletingAccount = false;
  accountError = '';
  readonly bannerColors = [
    { value: 'blue', label: 'Bleu', color: '#164e82' },
    { value: 'teal', label: 'Turquoise', color: '#115e59' },
    { value: 'green', label: 'Vert', color: '#166534' },
    { value: 'purple', label: 'Violet', color: '#6b21a8' },
    { value: 'rose', label: 'Rose', color: '#9d174d' },
    { value: 'slate', label: 'Ardoise', color: '#334155' },
    { value: 'black', label: 'Noir', color: '#111111' },
    { value: 'yellow', label: 'Jaune', color: '#facc15' },
    { value: 'orange', label: 'Orange', color: '#fb923c' },
    { value: 'sky', label: 'Bleu ciel', color: '#7dd3fc' },
    { value: 'gold', label: 'Or', color: '#d4a72c' },
    { value: 'red', label: 'Rouge', color: '#991b1b' },
    { value: 'silver', label: 'Argent', color: '#cbd5e1' },
    { value: 'bronze', label: 'Bronze', color: '#794625' },
  ];
  bannerSaving = false;
  bannerError = '';
  pictureVisibilitySaving = false;
  pictureVisibilityError = '';
  linkedRunner?: Runner;
  suggestedRunners: Runner[] = [];
  accountRunnerQuery = '';
  runnerLinkLoading = false;
  runnerLinkSaving = false;
  runnerLinkError = '';
  runnerLinkMessage = '';
  private runnerLinkRequestId = 0;

  constructor(
    private readonly appearanceChanged: (id: number, patch: RunnerAppearance) => void,
    private readonly deleted: () => void,
    private readonly fail: (error: HttpErrorResponse) => void,
  ) {}

  openSettings() {
    this.accountRunnerQuery = '';
    this.bannerError = '';
    this.runnerLinkMessage = '';
    this.loadAccountRunners();
    this.confirmAccountDeletion = false;
    this.accountError = '';
  }

  private updateRunner(id: number, patch: RunnerAppearance) {
    if (this.linkedRunner?.id === id) this.linkedRunner = { ...this.linkedRunner, ...patch };
    this.appearanceChanged(id, patch);
  }

  changeBanner(color: string) {
    const runnerId = this.linkedRunner?.id;
    if (runnerId == null || this.me?.runnerId !== runnerId || this.me?.linkStatus !== 'CONFIRMED'
            || this.bannerSaving || this.runnerLinkSaving || this.deletingAccount) return;
    const userId = this.me.id;
    this.bannerSaving = true;
    this.bannerError = '';
    this.api.changeBanner(color).subscribe({
      next: () => {
        this.bannerSaving = false;
        if (this.me?.id !== userId) return;
        this.updateRunner(runnerId, { bannerColor: color });
        this.cdr.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        this.bannerSaving = false;
        if (this.me?.id !== userId) return;
        this.bannerError = 'Impossible de changer la couleur de la bannière.';
        if (error.status === 401) this.fail(error);
        this.cdr.markForCheck();
      },
    });
  }

  changePictureVisibility(visible: boolean) {
    if (!this.me || this.pictureVisibilitySaving || this.runnerLinkSaving || this.deletingAccount) return;
    const userId = this.me.id;
    this.pictureVisibilitySaving = true;
    this.pictureVisibilityError = '';
    this.api.changePictureVisibility(visible).subscribe({
      next: () => {
        this.pictureVisibilitySaving = false;
        if (this.me?.id !== userId) return;
        this.me = { ...this.me, showPicture: visible };
        // Keep the pages already loaded in step with the choice (the next load will confirm it).
        const runnerId = this.me.runnerId;
        const pictureUrl = visible ? this.me.pictureUrl ?? null : null;
        if (runnerId != null) {
          this.updateRunner(runnerId, { pictureUrl });
        }
        this.cdr.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        this.pictureVisibilitySaving = false;
        if (this.me?.id !== userId) return;
        this.pictureVisibilityError = 'Impossible de modifier l’affichage de la photo. Réessaie dans un instant.';
        if (error.status === 401) this.fail(error);
        this.cdr.markForCheck();
      },
    });
  }

  private findAccountCandidates(query: string) {
    if (query.length < 2) return this.api.runnerSuggestions();
    return this.api.runners(query, 0, 5).pipe(map(page => page.content));
  }

  loadAccountRunners() {
    if (!this.me) return;
    const userId = this.me.id;
    const requestId = ++this.runnerLinkRequestId;
    this.runnerLinkLoading = true;
    this.runnerLinkError = '';
    this.suggestedRunners = [];
    this.linkedRunner = undefined;
    const query = this.accountRunnerQuery.trim();
    const candidates = this.me.runnerId ? of([]) : this.findAccountCandidates(query);
    forkJoin({
      candidates,
      linked: this.me.runnerId ? this.api.runner(this.me.runnerId).pipe(catchError(() => of(null))) : of(null),
    }).subscribe({
      next: ({ candidates, linked }) => {
        if (this.me?.id !== userId || requestId !== this.runnerLinkRequestId) return;
        this.suggestedRunners = candidates;
        this.linkedRunner = linked ?? undefined;
        this.runnerLinkLoading = false;
        this.cdr.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        if (this.me?.id !== userId || requestId !== this.runnerLinkRequestId) return;
        this.runnerLinkLoading = false;
        this.runnerLinkError = 'Impossible de charger les coureurs.';
        if (error.status === 401) this.fail(error);
        this.cdr.markForCheck();
      },
    });
  }

  saveRunnerLink(runner?: Runner) {
    if (!this.me || this.runnerLinkSaving || this.deletingAccount) return;
    const userId = this.me.id;
    const wasPending = this.me.runnerId != null && this.me.linkStatus === 'PENDING';
    this.runnerLinkSaving = true;
    this.runnerLinkError = '';
    this.runnerLinkMessage = '';
    const request = runner ? this.api.linkRunner(runner.id) : this.api.unlinkRunner();
    request.subscribe({
      next: () => {
        this.runnerLinkSaving = false;
        if (this.me?.id !== userId) return;
        this.runnerLinkRequestId++;
        this.runnerLinkLoading = false;
        this.me = { ...this.me, runnerId: runner?.id ?? null, linkStatus: runner ? 'PENDING' : 'NONE' };
        this.linkedRunner = runner;
        this.runnerLinkMessage = runner
            ? 'Demande de liaison envoyée à l’organisation.'
            : (wasPending ? 'La demande de liaison a été annulée.' : 'La liaison a été retirée.');
        if (!runner) {
          this.accountRunnerQuery = '';
          this.loadAccountRunners();
        }
        this.cdr.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        this.runnerLinkSaving = false;
        if (this.me?.id !== userId) return;
        this.runnerLinkError = error.status === 409 ? 'Ce coureur est déjà lié à un autre compte Google.' : 'Impossible de modifier la liaison. Réessaie dans un instant.';
        if (error.status === 401) this.fail(error);
        this.cdr.markForCheck();
      },
    });
  }

  deleteAccount() {
    if (!this.me || !this.confirmAccountDeletion || this.deletingAccount || this.runnerLinkSaving) return;
    const userId = this.me.id;
    this.deletingAccount = true;
    this.accountError = '';
    this.api.deleteAccount().subscribe({
      next: () => {
        this.deletingAccount = false;
        if (this.me?.id !== userId) return;
        this.confirmAccountDeletion = false;
        this.deleted();
        this.cdr.markForCheck();
      },
      error: (error: HttpErrorResponse) => {
        this.deletingAccount = false;
        if (this.me?.id !== userId) return;
        this.accountError = 'Impossible de supprimer le compte. Réessaie dans un instant.';
        if (error.status === 401) this.fail(error);
        this.cdr.markForCheck();
      },
    });
  }
}
