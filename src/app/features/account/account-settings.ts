import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import type { App } from '../../app';
import { ClubNamePipe } from '../../shared/club-name.pipe';
import { ResultNotifications } from '../results/result-notifications';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

type AccountSettingsContext = Pick<App,
  'me' | 'linkedRunner' | 'openRunner' | 'saveRunnerLink' | 'deletingAccount' | 'runnerLinkSaving'
  | 'runnerLinkLoading'
  | 'loadAccountRunners' | 'accountRunnerQuery' | 'runnerLinkError' | 'runnerLinkMessage'
  | 'suggestedRunners' | 'categoryLabel' | 'changeLanguage' | 'i18n' | 'apiOnline' | 'accountError'
  | 'confirmAccountDeletion' | 'deleteAccount' | 'login'
  | 'changePictureVisibility' | 'pictureVisibilitySaving' | 'pictureVisibilityError'>;

@Component({
  selector: 'app-account-settings',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [DatePipe, FormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule,
    MatProgressSpinnerModule, ClubNamePipe, TranslatePipe, ResultNotifications],
  templateUrl: './account-settings.html',
  styleUrl: './account-settings.scss',
})
export class AccountSettings {
  readonly context = input.required<AccountSettingsContext>();
}
