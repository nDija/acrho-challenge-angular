import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import type { RacePhoto } from '../../core/api/acrho-api.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';

@Component({
  selector: 'app-race-photo-credit',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [TranslatePipe, MatIconModule, MatMenuModule],
  templateUrl: './race-photo-credit.html',
  styleUrl: './race-photo-credit.scss',
})
export class RacePhotoCredit {
  readonly photo = input.required<RacePhoto>();
}
