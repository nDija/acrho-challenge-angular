import { Component, computed, DestroyRef, inject, signal, viewChild } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { DomSanitizer } from '@angular/platform-browser';
import { catchError, finalize, map, of, startWith, switchMap, throwError } from 'rxjs';
import { AcrhoApi, AdminRace, RacePhoto } from '../../core/api/acrho-api.service';

import { AdminRacePhoto } from './admin-race-photo';

@Component({
  selector: 'app-admin-race-mail',
  imports: [MatButtonModule, AdminRacePhoto],
  templateUrl: './admin-race-mail.html',
  styleUrl: './admin-race-mail.scss',
})
export class AdminRaceMail {
  private readonly destroyRef = inject(DestroyRef);
  private readonly api = inject(AcrhoApi);
  private readonly document = inject(DOCUMENT);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly http = inject(HttpClient);
  private readonly template = toSignal(this.http.get('assets/race-results-mail.html', { responseType: 'text' }).pipe(
    catchError(() => of(null)),
  ));

  readonly statusLabels: Record<AdminRace['status'], string> = {
    PLANNED: 'À venir',
    RESULTS_RECEIVED: 'Résultats reçus',
    PUBLISHED: 'Publiée',
    CANCELLED: 'Annulée',
  };

  readonly year = signal<number | null>(null);
  readonly race = signal<AdminRace | null>(null);
  readonly message = signal('');
  readonly resultsUrl = signal('');
  readonly unsubscribeUrl = signal('');
  readonly seasons = toSignal(this.api.seasons().pipe(
    map(seasons => [...seasons].sort((a, b) => b.year - a.year)),
    catchError(() => of(null)),
  ));
  readonly selectedYear = computed(() => this.year() ?? this.seasons()?.[0]?.year ?? null);
  readonly races = toSignal(toObservable(this.selectedYear).pipe(
    switchMap(year => year === null ? of([]) : this.api.adminRaces(year).pipe(
      map(races => races.filter(race => race.status !== 'CANCELLED')),
      catchError(() => of(null)),
      startWith(undefined),
    )),
  ));
  readonly photoEditor = viewChild(AdminRacePhoto);
  readonly photoSaving = computed(() => this.photoEditor()?.photoSaving() ?? false);
  readonly photoResult = computed(() => this.photoEditor()?.photoResult() ?? null);
  private readonly uploadedPhotoUrl = computed(() => {
    const photo = this.photoResult()?.photo;
    return photo?.uploaded ? photo.url : null;
  });
  readonly uploadedPreview = toSignal(toObservable(this.uploadedPhotoUrl).pipe(
    switchMap(url => url ? this.http.get(url, { responseType: 'blob' }).pipe(
      switchMap(image => readPreviewImage(image)),
      map(dataUrl => ({ url, dataUrl, failed: false })),
      catchError(() => of({ url, dataUrl: null, failed: true })),
      startWith(null),
    ) : of(null)),
  ));

  readonly sending = signal(false);
  readonly sendNotice = signal<{ success: boolean; text: string } | null>(null);
  readonly canSend = computed(() => !!this.html() && !!this.photoResult() && !this.photoSaving() && !this.sending());
  readonly templateFailed = computed(() => this.template() === null);
  readonly canExport = computed(() => !!this.html() && !!httpsUrl(this.resultsUrl()) && !!httpsUrl(this.unsubscribeUrl()));

  private renderHtml(logoUrl: string, previewImage?: string | null) {
    const template = this.template();
    const race = this.race();
    if (!template || !race) return '';
    const values: Record<string, string> = {
      raceName: escapeHtml(race.name),
      message: formatAnnouncement(this.message(), race.name, formatRaceDate(race.raceDate)),
      logoUrl: escapeHtml(logoUrl),
      resultsUrl: escapeHtml(httpsUrl(this.resultsUrl()) ?? raceResultsUrl(race.id)),
      unsubscribeUrl: escapeHtml(httpsUrl(this.unsubscribeUrl()) ?? '#'),
      photo: renderMailPhoto(this.photoResult()?.photo, race.city || race.name, previewImage),
    };
    return template.replaceAll(/\{\{(\w+)\}\}/g, (token, key: string) => values[key] ?? token);
  }

  private readonly html = computed(() => this.renderHtml('https://acrho.run/assets/acrho-logo-mail.png'));

  readonly preview = computed(() => {
    const logoUrl = new URL('assets/acrho-logo-mail.png', this.document.baseURI).href;
    const uploaded = this.uploadedPreview();
    const photo = this.uploadedPhotoUrl();
    const previewImage = photo && uploaded?.url === photo ? uploaded.dataUrl : null;
    return this.sanitizer.bypassSecurityTrustHtml(this.renderHtml(logoUrl, previewImage));
  });

  selectYear(year: string) {
    this.selectRace('');
    this.year.set(Number(year));
  }

  selectRace(id: string) {
    const race = this.races()?.find(race => race.id === Number(id)) ?? null;
    this.race.set(race);
    this.sendNotice.set(null);
    this.resultsUrl.set(race ? raceResultsUrl(race.id) : '');
    this.message.set(race ? `Les résultats de la course ${race.name} du ${formatRaceDate(race.raceDate)} sont disponibles sur acrho.run.` : '');
  }

  private prepareMailPhoto(raceId: number) {
    const photo = this.photoResult()?.photo;
    if (!photo?.uploaded) return of(undefined);
    const url = httpsUrl(photo.url);
    const version = url ? new URL(url).searchParams.get('v') : null;
    return version ? this.api.enableRacePhotoMailAccess(raceId, version) : throwError(() => ({
      error: { detail: 'La photo importée doit être accessible à une adresse HTTPS pour figurer dans le mail.' },
    }));
  }

  sendTest() {
    const race = this.race();
    if (!race || !this.canSend()) return;
    this.sending.set(true);
    this.sendNotice.set(null);
    const html = this.html();
    this.prepareMailPhoto(race.id).pipe(
      switchMap(() => this.api.sendRaceResultsTest(`Résultats · ${race.name}`, html)),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.sending.set(false)),
    ).subscribe({
      next: () => this.sendNotice.set({ success: true, text: 'Mail de test accepté par le serveur SMTP.' }),
      error: error => this.sendNotice.set({
        success: false,
        text: error?.error?.detail || 'Impossible d’envoyer le mail de test.',
      }),
    });
  }

  download() {
    const race = this.race();
    if (!race || !this.canExport() || !this.photoResult() || this.photoSaving() || this.sending()) return;
    this.sending.set(true);
    this.sendNotice.set(null);
    const html = this.html();
    this.prepareMailPhoto(race.id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.sending.set(false)),
    ).subscribe({
      next: () => {
        const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
        const link = this.document.createElement('a');
        link.href = url;
        link.download = `resultats-course-${race.id}.html`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: error => this.sendNotice.set({
        success: false,
        text: error?.error?.detail || 'Impossible de préparer la photo pour le téléchargement du mail.',
      }),
    });
  }
}

function readPreviewImage(image: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && /^data:image\/(?:jpeg|png);base64,/.test(reader.result)) {
        resolve(reader.result);
      } else {
        reject(new Error('Unexpected photo format'));
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(image);
  });
}

function httpsUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function renderMailPhoto(photo: RacePhoto | null | undefined, location: string, previewImage?: string | null): string {
  if (!photo) return '';
  const photoUrl = photo.uploaded ? uploadedMailImage(photo, previewImage) : httpsUrl(photo.url);
  const sourceUrl = httpsUrl(photo.sourceUrl ?? '');
  if (!photoUrl || (!sourceUrl && !photo.uploaded)) return '';

  const credit = photo.uploaded ? uploadedPhotoCredit(photo, sourceUrl) : illustrationCredit(photo, sourceUrl);
  return `
      <tr><td><img src="${escapeHtml(photoUrl)}" alt="Photo d’illustration de ${escapeHtml(location)}" width="600" height="300" style="display:block;width:100%;max-width:600px;height:auto;aspect-ratio:2 / 1;object-fit:cover;object-position:center"></td></tr>
      <tr><td style="padding:8px 20px;text-align:center;font-size:12px;color:#304B68">
        ${credit}
      </td></tr>`;
}

function uploadedMailImage(photo: RacePhoto, previewImage?: string | null): string | null {
  if (previewImage === null) return null;
  return previewImage ?? httpsUrl(photo.url + '&mail=1');
}

function uploadedPhotoCredit(photo: RacePhoto, sourceUrl: string | null): string {
  const credit = 'Photo importée · ' + escapeHtml(photo.author);
  if (!sourceUrl) return credit;
  return credit + ' · ' + mailLink(sourceUrl, 'Source de l’image affichée');
}

function illustrationCredit(photo: RacePhoto, sourceUrl: string | null): string {
  const authorUrl = httpsUrl(photo.authorUrl ?? '');
  const licenseUrl = httpsUrl(photo.licenseUrl ?? '');
  const author = authorUrl ? mailLink(authorUrl, photo.author) : escapeHtml(photo.author);
  const provider = mailLink(sourceUrl ?? '', authorUrl ? 'Unsplash' : 'Wikimedia Commons');
  const license = licenseUrl ? mailLink(licenseUrl, photo.license) : escapeHtml(photo.license);
  return `Photo d’illustration · ${author} · ${provider} · ${license}`;
}

function mailLink(url: string, label: string): string {
  return `<a href="${escapeHtml(url)}">${escapeHtml(label)}</a>`;
}

function escapeHtml(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function formatRaceDate(date: string): string {
  return new Intl.DateTimeFormat('fr-BE', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date));
}

function formatAnnouncement(message: string, raceName: string, raceDate: string): string {
  const emphasized = [raceName, raceDate].sort((a, b) => b.length - a.length);
  const regexSpecialCharacters = String.raw`\^$.*+?()[]{}|`;
  const pattern = emphasized.map(value => Array.from(value, character =>
    regexSpecialCharacters.includes(character) ? '\\' + character : character,
  ).join('')).join('|');
  return message.split(new RegExp(`(${pattern})`, 'g')).map((part, index) =>
    index % 2 === 1 ? `<strong>${escapeHtml(part)}</strong>` : escapeHtml(part).replaceAll(/\r?\n/g, '<br>'),
  ).join('');
}

function raceResultsUrl(raceId: number): string {
  return `https://acrho.run/?course=${raceId}`;
}
