import { Component, inject, input, linkedSignal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { AcrhoApi } from '../../core/api/acrho-api.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { ClubProfileCard } from '../runners/club-profile-card';

@Component({
  selector: 'app-result-clubs',
  imports: [ClubProfileCard, TranslatePipe],
  template: `
    @if (clubs.value(); as items) {
      @if (items.length) {
        <label>{{ 'Fiches des clubs' | t }}
          <select #choice (change)="selected.set(items[choice.selectedIndex - 1])">
            <option value="">{{ 'Choisir un club' | t }}</option>
            @for (club of items; track club.id) {
              <option [value]="club.id">{{ club.name }}</option>
            }
          </select>
        </label>
        @if (selected(); as club) {
          <app-club-profile-card [clubId]="club.id" [name]="club.name" [expanded]="true" />
        }
      }
    }
  `,
  styles: `
    label { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-block: 12px; color: var(--acrho-heading); font-weight: 600; }
    select { max-width: 100%; padding: 9px; font: inherit; color: var(--acrho-text); background: var(--acrho-surface, #fff); border: 1px solid var(--acrho-border); border-radius: 8px; }
  `,
})
export class ResultClubs {
  readonly routeId = input.required<number>();
  private readonly api = inject(AcrhoApi);
  readonly clubs = rxResource({
    params: () => this.routeId(),
    stream: ({params}) => this.api.routeClubs(params).pipe(catchError(() => of([]))),
  });
  readonly selected = linkedSignal<number, {id: number; name: string} | undefined>({
    source: this.routeId, computation: () => undefined,
  });
}
