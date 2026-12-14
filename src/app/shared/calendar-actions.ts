import { Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { TranslatePipe } from '../core/i18n/translate.pipe';
import { KoFiButton } from './ko-fi-button';

@Component({
  selector: 'app-calendar-actions',
  imports: [KoFiButton, MatIconModule, MatMenuModule, TranslatePipe],
  templateUrl: './calendar-actions.html',
  styleUrl: './calendar-actions.scss',
})
export class CalendarActions {}
