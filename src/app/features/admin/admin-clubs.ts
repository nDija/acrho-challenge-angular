import { ClubProfileEditor } from './club-profile-editor';
import { DatePipe } from '@angular/common';
import { Component, computed, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { AcrhoApi } from '../../core/api/acrho-api.service';
import type { Club, ClubAction, ClubDirectory, ClubPreview, ClubRequest, Reason } from '../../core/api/clubs';

// Match TextNormalizer without collapsing word boundaries as the search box does.
function officialKey(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}+/gu, '')
    .replaceAll('œ', 'oe').replaceAll('æ', 'ae').replaceAll('ø', 'o').replaceAll('ß', 'ss')
    .replaceAll('ł', 'l').replace(/[đð]/g, 'd').replaceAll('þ', 'th').replaceAll('ı', 'i')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

function key(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/œ/g, 'oe').replace(/[^a-z0-9]/g, '');
}

@Component({
  selector: 'app-admin-clubs',
  imports: [ClubProfileEditor, DatePipe, MatButtonModule],
  templateUrl: './admin-clubs.html',
  styleUrl: './admin-clubs.scss',
})
export class AdminClubs {
  private readonly api = inject(AcrhoApi);
  private readonly destroy = inject(DestroyRef);
  readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  readonly profileLabels = {MISSING: 'Aucune fiche', DRAFT: 'Brouillon', PUBLISHED: 'Publiée'};

  profileSaved(id: number, published: boolean) {
    this.data.update(data => data && ({
      ...data,
      clubs: data.clubs.map(c => c.id === id
        ? {...c, profileStatus: published ? 'PUBLISHED' : 'DRAFT'} : c),
    }));
  }

  readonly editing = signal<Club | null>(null);
  readonly data = signal<ClubDirectory | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly message = signal('');
  readonly tabs = ['Répertoire', 'Doublons potentiels', 'Alias et historique'];
  readonly tab = signal(0);
  readonly query = signal('');
  readonly limit = signal(20);
  readonly reason = signal('');
  readonly labels: Record<Reason, string> = {
    SPELLING: 'Graphie équivalente', TYPO: 'Faute possible', PREFIX: 'Variante de préfixe',
  };
  readonly actions: Record<ClubAction, string> = {
    RENAME: 'Renommer', ADD_ALIAS: 'Ajouter un alias', REMOVE_ALIAS: 'Retirer cet alias',
    MERGE: 'Fusionner', SPLIT: 'Annuler la fusion', IGNORE: 'Ignorer cette paire', RESTORE: 'Rétablir la paire',
  };
  readonly request = signal<ClubRequest | null>(null);
  readonly input = signal('');
  readonly preview = signal<ClubPreview | null>(null);
  readonly byId = computed(() => new Map(this.data()?.clubs.map(c => [c.id, c])));
  readonly names = computed(() => {
    const names = new Map(this.data()?.clubs.map(c => [c.id, c.name]));
    for (const a of this.data()?.aliases ?? []) if (a.mergedId) names.set(a.mergedId, a.name);
    return names;
  });
  readonly matches = computed(() => {
    const filter = key(this.query());
    const ids = new Set(this.data()?.clubs.filter(c => key(c.name).includes(filter)).map(c => c.id));
    for (const a of this.data()?.aliases ?? []) if (key(a.name).includes(filter)) ids.add(a.root);
    return ids;
  });
  readonly clubs = computed(() => this.data()?.clubs.filter(c => this.matches().has(c.id)) ?? []);
  readonly groups = computed(() => {
    const components = new Map<number, Set<number>>();
    const pairs = this.data()?.suggestions.filter(p => !this.reason() || p.reason === this.reason()) ?? [];
    for (const {first, second} of pairs) {
      const left = components.get(first) ?? new Set([first]);
      const right = components.get(second) ?? new Set([second]);
      if (left === right) continue;
      components.set(first, left);
      for (const id of right) {
        left.add(id);
        components.set(id, left);
      }
    }
    const grouped = new Map<Set<number>, typeof pairs>();
    for (const pair of pairs) {
      const ids = components.get(pair.first)!;
      if (!grouped.has(ids)) grouped.set(ids, []);
      grouped.get(ids)!.push(pair);
    }
    return [...grouped].map(([ids, pairs]) =>
      ({ids: [...ids], pairs})).filter(g => g.ids.some(id => this.matches().has(id)));
  });
  readonly selectedPairs = signal(new Map<number, number>());
  resetSelection() {
    this.selectedPairs.set(new Map());
  }
  selectPair(group: number, index: number) {
    this.selectedPairs.update(selected => new Map(selected).set(group, index));
  }
  readonly aliases = computed(() => this.data()?.aliases.filter(a => this.matches().has(a.root)) ?? []);
  readonly history = computed(() => this.data()?.history.filter(h =>
    key(h.sourceName).includes(key(this.query())) || key(h.targetName).includes(key(this.query()))) ?? []);
  readonly total = computed(() => [this.clubs().length, this.groups().length,
    Math.max(this.history().length, this.aliases().length)][this.tab()]);
  readonly totals = computed(() => this.preview()?.seasons.reduce((acc, s) => ({
    registrations: acc.registrations + s.registrations, results: acc.results + s.results,
  }), {registrations: 0, results: 0}));
  readonly variants = computed(() => {
    const source = this.request()?.source;
    if (!source) return [];
    const children = new Set([source]);
    const aliases = this.data()?.aliases ?? [];
    for (const id of children) {
      for (const a of aliases) if (a.owner === id && a.mergedId) children.add(a.mergedId);
    }
    return aliases.filter(a => children.has(a.owner)).map(a => a.name);
  });
  readonly targets = computed(() => {
    const filter = key(this.input());
    return this.data()?.clubs.filter(c => c.id !== this.request()?.source && key(c.name).includes(filter)).slice(0, 10);
  });

  constructor() { this.load(); }

  load(year = this.data()?.year) {
    if (year !== this.data()?.year) {
      this.message.set('');
      this.limit.set(20);
    }
    this.resetSelection();
    this.busy.set(true);
    this.error.set('');
    this.api.clubs(year).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: data => { this.data.set(data); this.busy.set(false); },
      error: () => { this.data.set(null); this.busy.set(false); this.error.set('Répertoire indisponible. Réessayez.'); },
    });
  }

  search(value: string) {
    this.query.set(value);
    this.limit.set(20);
  }

  readonly customMerge = signal(false);
  readonly nameOwner = computed(() => {
    if (!this.customMerge()) return undefined;
    const normalized = officialKey(this.input());
    if (!normalized) return undefined;
    const alias = this.data()?.aliases.find(a => officialKey(a.name) === normalized);
    return this.data()?.clubs.find(c => c.normalized === normalized)?.id
      ?? alias?.mergedId ?? alias?.owner;
  });

  refreshDirection() {
    const current = this.request();
    if (!current?.target || this.busy() || this.nameOwner() !== current.source) return;
    const name = this.input();
    this.openCustomMerge(current.target, current.source);
    this.input.set(name);
  }

  openCustomMerge(source: number, target: number) {
    this.open('MERGE', source, target);
    this.customMerge.set(true);
  }

  open(action: ClubAction, source: number, target?: number, name?: string) {
    this.customMerge.set(false);
    this.message.set('');
    this.error.set('');
    this.input.set(action === 'RENAME' ? this.names().get(source) ?? '' : '');
    this.preview.set(null);
    const year = this.data()?.year;
    if (!year) return;
    const request = { year, action, source, target, name };
    this.request.set(request);
    if (!this.dialog().nativeElement.open) this.dialog().nativeElement.showModal();
    if ((action === 'MERGE' || action === 'SPLIT') && target) {
      this.busy.set(true);
      this.api.previewClubs(request).pipe(takeUntilDestroyed(this.destroy)).subscribe({
        next: result => { this.preview.set(result); this.busy.set(false); },
        error: () => { this.busy.set(false); this.error.set('Comparaison indisponible. Actualisez le répertoire.'); },
      });
    }
  }

  close() {
    if (this.busy()) return;
    this.dialog().nativeElement.close();
    this.request.set(null);
    this.error.set('');
  }

  save() {
    const current = this.request();
    if (!current || this.busy()) return;
    if (this.nameOwner() != null && this.nameOwner() !== current.target) return;
    const request = { ...current };
    if (request.action === 'MERGE' || request.action === 'SPLIT') {
      if (!this.preview()) return;
      request.revision = this.preview()!.revision;
    }
    if (request.action === 'RENAME' || request.action === 'ADD_ALIAS' || this.customMerge()) {
      request.name = this.input().trim();
      if (!request.name) return;
    }
    this.busy.set(true);
    this.error.set('');
    this.api.changeClub(request).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: () => {
        this.busy.set(false);
        this.close();
        this.message.set('Modification enregistrée pour la saison ' + request.year + '.');
        this.load();
      },
      error: err => {
        this.busy.set(false);
        this.preview.set(null);
        this.error.set(err.status === 409
          ? 'Nom déjà utilisé ou données modifiées. Vérifiez le nom ou actualisez le répertoire.'
          : err.status === 400 ? 'Vérifiez le nom du club ou de l’alias.'
          : 'Enregistrement impossible. Actualisez le répertoire avant de réessayer.');
      },
    });
  }

  thresholds(source: number, target: number) {
    return [10, 20, 50].filter(n => source + target >= n && Math.min(source, target) < n
      && source > 0 && target > 0).join(', ') || '—';
  }

  details(c: Club) {
    return c.runners + ' coureurs · ' + c.registrations + ' affiliations saisonnières · ' + c.results + ' résultats';
  }
}
