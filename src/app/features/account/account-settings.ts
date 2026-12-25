import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import type { AccountState } from './account-state';
import type { Category, Runner } from '../../core/api/acrho-api.service';
import { LanguageService } from '../../core/i18n/language.service';
import { ClubNamePipe } from '../../shared/club-name.pipe';
import { ResultNotifications } from '../results/result-notifications';
import { McpApiKeys } from './mcp-api-keys';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

@Component({
  selector: 'app-account-settings',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [DatePipe, FormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule,
    MatProgressSpinnerModule, ClubNamePipe, TranslatePipe, ResultNotifications, McpApiKeys],
  templateUrl: './account-settings.html',
  styleUrl: './account-settings.scss',
})
export class AccountSettings {
  readonly state = input.required<AccountState>();
  readonly categories = input.required<Category[]>();
  readonly apiOnline = input.required<boolean>();
  readonly runnerSelected = output<Runner>();
  readonly languageSelected = output<string>();
  readonly loginRequested = output<void>();
  readonly i18n = inject(LanguageService);

  categoryLabel(code: string) {
    return this.i18n.t(this.categories().find(category => category.code === code)?.label ?? code);
  }
}
