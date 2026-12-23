import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatIconModule } from '@angular/material/icon';
import { CalendarImportService, CalendarImportResult, CalendarImportIssue, CalendarEvent } from './calendar-import.service';

@Component({
  selector: 'app-calendar-import',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatCardModule,
    MatInputModule,
    MatIconModule
  ],
  template: `
    <div class="calendar-import-page">
      <h1 class="mat-display-2">Import calendrier</h1>
      
      <mat-card class="import-form-card">
        <mat-card-title>Informations de connexion</mat-card-title>
        <mat-card-content>
          <form (ngSubmit)="import()">
            <div class="form-field">
              <mat-form-field appearance="outline">
                <mat-label>Année</mat-label>
                <input matInput type="number" [(ngModel)]="year" name="year" 
                       [min]="2020" [max]="2100" required>
              </mat-form-field>
            </div>

            <div class="form-field">
              <mat-form-field appearance="outline">
                <mat-label>URL du calendrier legacy</mat-label>
                <input matInput placeholder="https://acrho.org/web/calendrier_2027/..." 
                       [(ngModel)]="calendarUrl" name="calendarUrl" 
                       required>
              </mat-form-field>
            </div>

            <div class="form-actions">
              <button mat-raised-button color="primary" type="button" 
                      (click)="doImport()" [disabled]="loading">
                <mat-icon *ngIf="loading" class="spinner">autorenew</mat-icon>
                <span *ngIf="!loading">Importer</span>
              </button>
              <button mat-stroked-button type="button"
                      (click)="import()" [disabled]="loading">
                <mat-icon *ngIf="loading" class="spinner">autorenew</mat-icon>
                <span *ngIf="!loading">Aperçu</span>
              </button>
            </div>
          </form>
        </mat-card-content>
      </mat-card>

      <mat-card class="preview-card" *ngIf="sampleEvents?.length">
        <mat-card-title>Aperçu du calendrier</mat-card-title>
        <mat-card-content>
          <p class="preview-summary">
            {{ sampleEvents.length }} courses trouvées pour {{ year }}
          </p>
          
          <div class="events-list">
            <div *ngFor="let event of sampleEvents.slice(0, 10); trackBy: trackById"
                 class="event-row">
              <div class="event-name">{{ event.name }}</div>
              <div class="event-details">
                {{ event.date | date:'dd/MM/yyyy' }} à {{ event.startTime }}
                - {{ event.city }}
                - {{ event.distanceKm }} km
              </div>
            </div>
            
            <div *ngIf="sampleEvents.length > 10" class="more-events">
              +{{ sampleEvents.length - 10 }} autres courses
            </div>
          </div>
        </mat-card-content>
      </mat-card>

      <mat-card class="result-card" *ngIf="result">
        <mat-card-title>Résultat de l'import</mat-card-title>
        <mat-card-content>
          <div class="result-summary" *ngIf="result.imported > 0">
            <mat-icon color="primary">check_circle</mat-icon>
            <strong>{{ result.imported }} course(s) importée(s)</strong>
          </div>
          
          <div class="issues-list" *ngIf="result.issues?.length">
            <div class="issue-panel">
              <strong class="issue-title">
                <mat-icon>warning</mat-icon>
                {{ result.issues.length }} erreur(s)
              </strong>
              <div *ngFor="let issue of result.issues; trackBy: trackById"
                   class="issue-item">
                <strong>{{ issue.courseName }}</strong>
                <span class="issue-message">{{ issue.message }}</span>
              </div>
            </div>
          </div>
        </mat-card-content>
      </mat-card>
    </div>
  `,
  styles: [`
    .calendar-import-page {
      padding: 24px;
      max-width: 800px;
      margin: 0 auto;
    }

    h1 {
      margin-bottom: 24px;
    }

    .import-form-card {
      margin-bottom: 24px;
    }

    .form-field {
      margin-bottom: 16px;
    }

    .form-field mat-form-field {
      width: 100%;
    }

    .form-actions {
      margin-top: 16px;
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }

    .spinner {
      animation: rotate 1s linear infinite;
    }

    @keyframes rotate {
      100% { transform: rotate(360deg); }
    }

    .preview-card {
      margin-bottom: 24px;
    }

    .preview-summary {
      color: #666;
      margin-bottom: 16px;
    }

    .events-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .event-row {
      display: flex;
      flex-direction: column;
      padding: 12px;
      background: #f5f5f5;
      border-radius: 4px;
    }

    .event-name {
      font-weight: 500;
      margin-bottom: 4px;
    }

    .event-details {
      color: #666;
      font-size: 0.9em;
    }

    .more-events {
      text-align: center;
      color: #666;
      font-style: italic;
      padding: 8px;
    }

    .result-card {
      margin-bottom: 24px;
    }

    .result-summary {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 16px;
    }

    .issue-panel {
      background: #fff3e0;
      border-radius: 4px;
      padding: 16px;
      margin-bottom: 16px;
    }

    .issue-title {
      display: flex;
      align-items: center;
      gap: 4px;
      margin-bottom: 8px;
      font-weight: 500;
      color: #e65100;
    }

    .issue-item {
      display: flex;
      flex-direction: column;
      margin-bottom: 4px;
    }

    .issue-message {
      color: #666;
      font-size: 0.9em;
    }
  `]
})
export class CalendarImportPage implements OnInit {
  year = new Date().getFullYear();
  calendarUrl = '';
  loading = false;
  result: CalendarImportResult | null = null;
  sampleEvents: CalendarEvent[] = [];

  constructor(
    private calendarImportService: CalendarImportService,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    // Aucun pré-remplissage - l'utilisateur entre manuellement
  }

  import(): void {
    if (!this.year || !this.calendarUrl) {
      this.snackBar.open('Veuillez renseigner l\'année et l\'URL du calendrier', 'OK');
      return;
    }

    this.loading = true;
    this.result = null;
    this.sampleEvents = [];

    // D'abord, récupérer un aperçu
    this.calendarImportService.sample(this.year, this.calendarUrl).subscribe({
      next: (events) => {
        this.sampleEvents = events;
        this.loading = false;
      },
      error: (err) => {
        console.error('Erreur lors de la récupération de l\'aperçu', err);
        this.snackBar.open('Impossible de récupérer le calendrier. Vérifiez l\'URL.', 'OK');
        this.loading = false;
      }
    });
  }

  doImport(): void {
    if (!this.year || !this.calendarUrl) {
      this.snackBar.open('Veuillez renseigner l\'année et l\'URL du calendrier', 'OK');
      return;
    }

    this.loading = true;
    this.result = null;
    this.sampleEvents = [];

    this.calendarImportService.import(this.year, this.calendarUrl).subscribe({
      next: (result) => {
        this.result = result;
        this.snackBar.open(`${result.imported} course(s) importée(s)`, 'OK');
        this.loading = false;
      },
      error: (err) => {
        console.error('Erreur pendant l\'import', err);
        this.snackBar.open('Erreur lors de l\'import. Vérifiez les logs.', 'OK');
        this.loading = false;
      }
    });
  }

  trackById(index: number, item: any): number {
    return item?.id ?? index;
  }
}