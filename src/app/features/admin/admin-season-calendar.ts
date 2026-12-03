import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { catchError, finalize, map, of, startWith, switchMap } from 'rxjs';
import { AcrhoApi, type AdminRace, type CalendarRoute, type RouteInfo } from '../../core/api/acrho-api.service';
import { LanguageService } from '../../core/i18n/language.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { formatPracticalValue, PRACTICAL_SECTION_LABELS } from '../races/race-practical-info';
import { AdminRacePhoto } from './admin-race-photo';

type CalendarDraft = { id?: number; name: string; raceDate: string; city: string; calendarNotes: string };
type RouteDraft = Omit<CalendarRoute, 'distanceM'> & { id?: number; distanceKm: number | null; openRunnerUrl: string };

@Component({
  selector: 'app-admin-season-calendar',
  imports: [DatePipe, DecimalPipe, FormsModule, MatButtonModule, TranslatePipe, AdminRacePhoto],
  templateUrl: './admin-season-calendar.html',
  styleUrls: ['./admin-race-list.scss', './admin-season-calendar.scss'],
})
export class AdminSeasonCalendar {
  private readonly api = inject(AcrhoApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reload = signal(0);
  private readonly reloadDetails = signal(0);
  readonly i18n = inject(LanguageService);
  readonly calendarChanged = output<number>();
  readonly year = signal<number | null>(null);
  readonly raceId = signal<number | null>(null);
  readonly draft = signal<CalendarDraft | null>(null);
  readonly routeDraft = signal<RouteDraft | null>(null);
  readonly photoEditor = viewChild(AdminRacePhoto);
  readonly savingCalendar = signal(false);
  readonly saving = computed(() => this.savingCalendar() || !!this.photoEditor()?.photoSaving());
  readonly notice = signal<string | null>(null);
  readonly routeNotice = signal<string | null>(null);
  readonly practicalNotice = signal<string | null>(null);
  readonly practicalChanges = signal<Record<string, string>>({});
  readonly practicalFields = Object.entries({
    ...PRACTICAL_SECTION_LABELS,
    routeDescription: 'Informations sur le parcours',
  }).map(([key, label]) => ({
    key,
    label,
    wide: ['courseSummary', 'routeDescription', 'additionalInformation', 'otherSections'].includes(key),
  }));
  readonly hasPracticalChanges = computed(() => Object.keys(this.practicalChanges()).length > 0);
  readonly seasons = toSignal(this.api.seasons().pipe(
    map(seasons => [...seasons].sort((a, b) => b.year - a.year)),
    catchError(() => of(null)),
  ));
  readonly selectedYear = computed(() => this.year() ?? this.seasons()?.[0]?.year ?? null);
  readonly races = toSignal(toObservable(computed(() => ({
    year: this.selectedYear(), revision: this.reload(),
  }))).pipe(
    switchMap(({ year }) => year === null ? of([]) : this.api.adminRaces(year).pipe(
      map(races => [...races].sort((a, b) => a.raceDate.localeCompare(b.raceDate) || a.name.localeCompare(b.name))),
      catchError(() => of(null)),
      startWith(undefined),
    )),
  ));
  readonly selectedRace = computed(() => this.races()?.find(race => race.id === this.raceId()));
  readonly raceDetails = toSignal(toObservable(computed(() => ({
    id: this.raceId(), revision: this.reloadDetails(),
  }))).pipe(
    switchMap(({ id }) => id === null ? of(undefined) : this.api.race(id).pipe(
      catchError(() => of(null)),
      startWith(undefined),
    )),
  ));
  readonly routes = computed(() => {
    const details = this.raceDetails();
    return details ? details.routes : details;
  });
  readonly practicalValues = computed(() => {
    const details = this.raceDetails()?.practicalInfo?.details ?? {};
    const route = details['route'] as Record<string, unknown> | undefined;
    return Object.fromEntries(this.practicalFields.map(({ key }) => {
      const value = key === 'routeDescription' ? route?.['description'] : details[key];
      return [key, formatPracticalValue(value)];
    }));
  });

  selectYear(year: number) {
    this.year.set(year);
    this.selectRace(null);
  }

  selectRace(id: number | null) {
    const race = this.races()?.find(race => race.id === id);
    this.raceId.set(race?.id ?? null);
    this.draft.set(race ? this.raceDraft(race) : null);
    this.notice.set(null);
    this.routeNotice.set(null);
    this.routeDraft.set(null);
    this.resetPracticalInfo();
  }

  addRace() {
    this.selectRace(null);
    this.draft.set({ name: '', raceDate: '', city: '', calendarNotes: '' });
  }

  resetRaceDraft() {
    const race = this.races()?.find(race => race.id === this.raceId());
    this.draft.set(race ? this.raceDraft(race) : null);
    this.notice.set(null);
  }

  private raceDraft(race: AdminRace): CalendarDraft {
    return {
      id: race.id, name: race.name, raceDate: race.raceDate, city: race.city ?? '',
      calendarNotes: race.calendarNotes ?? '',
    };
  }

  save(draft: CalendarDraft) {
    const year = this.selectedYear();
    if (year === null || this.saving() || !draft.name.trim() || !draft.raceDate.startsWith(year + '-')) return;
    this.savingCalendar.set(true);
    this.notice.set(null);
    const { id, ...race } = draft;
    this.api.saveCalendarRace(year, race, id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.savingCalendar.set(false)),
    ).subscribe({
      next: saved => {
        this.raceId.set(saved.id);
        this.draft.set(this.raceDraft(saved));
        this.notice.set('Course enregistrée');
        this.reload.update(revision => revision + 1);
        this.calendarChanged.emit(year);
      },
      error: () => this.notice.set('Impossible d’enregistrer la course'),
    });
  }

  editRoute(route?: RouteInfo) {
    this.routeNotice.set(null);
    this.routeDraft.set({
      id: route?.id, label: route?.label ?? '', distanceKm: route?.distanceM ? route.distanceM / 1000 : null,
      startTime: route?.startTime ?? null, challenge: route?.challenge ?? true,
      openRunnerUrl: route?.openRunnerUrl ?? '',
      type: route?.type === 'WALK' || route?.type === 'OTHER' ? route.type : 'RUN',
    });
  }

  editPracticalField(key: string, value: string) {
    this.practicalNotice.set(null);
    this.practicalChanges.update(changes => {
      const next = { ...changes, [key]: value };
      if (value === this.practicalValues()[key]) delete next[key];
      return next;
    });
  }

  resetPracticalInfo() {
    this.practicalNotice.set(null);
    this.practicalChanges.set({});
  }

  refreshPublicCalendar() {
    const year = this.selectedYear();
    if (year !== null) this.calendarChanged.emit(year);
  }

  savePracticalInfo() {
    const raceId = this.raceId();
    const year = this.selectedYear();
    if (raceId === null || year === null || this.saving() || !this.hasPracticalChanges()) return;
    this.savingCalendar.set(true);
    this.practicalNotice.set(null);
    this.api.updateRacePracticalInfo(raceId, this.practicalChanges()).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.savingCalendar.set(false)),
    ).subscribe({
      next: () => {
        this.practicalChanges.set({});
        this.practicalNotice.set('Informations pratiques enregistrées');
        this.reloadDetails.update(revision => revision + 1);
        this.calendarChanged.emit(year);
      },
      error: () => this.practicalNotice.set('Impossible d’enregistrer les informations pratiques'),
    });
  }

  routeDistanceM(distanceKm: number | null): number {
    return Math.round((distanceKm ?? 0) * 1000);
  }

  saveRoute(draft: RouteDraft) {
    const raceId = this.raceId();
    const year = this.selectedYear();
    const { id, distanceKm, openRunnerUrl, ...route } = draft;
    const distanceM = this.routeDistanceM(distanceKm);
    if (raceId === null || year === null || this.saving() || !route.label.trim() ||
        !Number.isInteger(distanceM) || distanceM <= 0 || distanceM > 2147483647) return;
    this.savingCalendar.set(true);
    this.routeNotice.set(null);
    const previousLink = this.routes()?.find(route => route.id === id)?.openRunnerUrl ?? '';
    this.api.saveCalendarRoute(raceId, {
      ...route, distanceM, startTime: route.startTime || null,
      openRunnerUrl: openRunnerUrl === previousLink ? undefined : openRunnerUrl,
    }, id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.savingCalendar.set(false)),
    ).subscribe({
      next: () => {
        this.routeDraft.set(null);
        this.routeNotice.set('Parcours enregistré');
        this.reloadDetails.update(revision => revision + 1);
        this.calendarChanged.emit(year);
      },
      error: (error: HttpErrorResponse) => this.routeNotice.set(error.status === 409
        ? 'Un parcours porte déjà ce nom'
        : 'Impossible d’enregistrer le parcours'),
    });
  }
}
