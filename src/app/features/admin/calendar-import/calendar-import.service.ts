import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class CalendarImportService {
  constructor(private http: HttpClient) {}

  import(year: number, calendarUrl: string): Observable<CalendarImportResult> {
    return this.http.post<CalendarImportResult>(
      `/api/v1/admin/calendar-imports/${year}`,
      { calendarUrl }
    );
  }

  sample(year: number, calendarUrl: string): Observable<CalendarEvent[]> {
    return this.http.get<CalendarEvent[]>(
      `/api/v1/admin/calendar-imports/${year}/sample`,
      { params: { calendarUrl } }
    );
  }
}

export interface CalendarImportResult {
  imported: number;
  issues: CalendarImportIssue[];
}

export interface CalendarImportIssue {
  courseName: string;
  message: string;
  link?: string;
}

export interface CalendarEvent {
  id: number;
  name: string;
  date: string;
  startTime: string;
  distanceKm: number;
  city: string;
  patronised: boolean;
  sourceUrl: string;
  practicalInfo?: {
    route?: {
      openrunnerEmbedUrl?: string;
    };
    [key: string]: unknown;
  };
}