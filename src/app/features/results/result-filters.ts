import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import type { Category } from '../../core/api/acrho-api.service';
import type { RaceResultsState } from './race-results-state';

@Component({
  selector: 'app-result-filters',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [TranslatePipe, FormsModule, MatFormFieldModule, MatSelectModule, MatInputModule, MatButtonModule, MatIconModule],
  templateUrl: './result-filters.html',
  styleUrl: './result-filters.scss',
})
export class ResultFilters {
  readonly state = input.required<RaceResultsState>();
  readonly categories = input.required<Category[]>();
}
