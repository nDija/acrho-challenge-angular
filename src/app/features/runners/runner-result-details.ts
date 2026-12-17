import { ClubProfileCard } from './club-profile-card';
import { Component, input } from '@angular/core';
import type { RunnerResult } from '../../core/api/acrho-api.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { ClubNamePipe } from '../../shared/club-name.pipe';
import { ScrollableResults } from '../../shared/scrollable-results';

@Component({
  selector: 'app-runner-result-details',
  imports: [ClubProfileCard, ScrollableResults, TranslatePipe, ClubNamePipe],
  templateUrl: './runner-result-details.html',
  styleUrl: './runner-result-details.scss',
})
export class RunnerResultDetails {
  readonly entry = input.required<RunnerResult>();
  readonly category = input.required<string>();
  readonly time = input.required<string>();
  readonly pace = input.required<string>();
  readonly showBoosts = input.required<boolean>();
}
