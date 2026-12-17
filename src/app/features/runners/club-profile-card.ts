import { Component, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { AcrhoApi } from '../../core/api/acrho-api.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

@Component({
  selector: 'app-club-profile-card',
  imports: [TranslatePipe],
  templateUrl: './club-profile-card.html',
  styleUrl: './club-profile-card.scss',
})
export class ClubProfileCard {
  readonly clubId = input.required<number>();
  readonly expanded = input(false);
  readonly name = input.required<string>();
  private readonly api = inject(AcrhoApi);
  readonly profile = rxResource({
    params: () => this.clubId(),
    stream: ({params}) => this.api.clubProfile(params).pipe(catchError(() => of(null))),
  });
  readonly links = [['website', 'Site officiel'], ['facebook', 'Facebook'],
    ['instagram', 'Instagram'], ['strava', 'Strava']] as const;
}
