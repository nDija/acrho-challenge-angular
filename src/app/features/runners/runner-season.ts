import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import type { RunnerProfileState } from './runner-profile-state';

@Component({
  selector: 'app-runner-season',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [TranslatePipe, FormsModule],
  templateUrl: './runner-season.html',
  styles: `
    :host { display: block; width: 100%; min-width: 0; }
  `,
})
export class RunnerSeason {
  readonly profile = input.required<RunnerProfileState>();
}
