import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { AlertDto, StatsDto, AttackSequence, NetworkEventDto, PageResponse } from '../models/models';

@Injectable({ providedIn: 'root' })
export class CyberdefenseApiService {

  private api = environment.apiUrl;

  constructor(private http: HttpClient) {}

  getStats(): Observable<StatsDto> {
    return this.http.get<StatsDto>(`${this.api}/stats`).pipe(
      catchError(() => of({} as StatsDto))
    );
  }

  getAlerts(limit = 50): Observable<AlertDto[]> {
    return this.http.get<AlertDto[]>(`${this.api}/alerts?limit=${limit}`).pipe(
      catchError(() => of([]))
    );
  }

  /** Journal paginé avec filtres serveur (sévérité, acquittement). */
  getAlertsPage(page = 0, size = 25, severity = '', acknowledged = ''): Observable<PageResponse<AlertDto>> {
    let params = `page=${page}&size=${size}`;
    if (severity)         params += `&severity=${encodeURIComponent(severity)}`;
    if (acknowledged !== '') params += `&acknowledged=${acknowledged}`;
    return this.http.get<PageResponse<AlertDto>>(`${this.api}/alerts/page?${params}`).pipe(
      catchError(() => of({ content: [], totalElements: 0, totalPages: 0, page, size }))
    );
  }

  /** Export du journal filtré au format CSV ou PDF (téléchargement binaire). */
  exportAlerts(format: 'csv' | 'pdf', severity = '', acknowledged = ''): Observable<Blob> {
    let params = `format=${format}`;
    if (severity)         params += `&severity=${encodeURIComponent(severity)}`;
    if (acknowledged !== '') params += `&acknowledged=${acknowledged}`;
    return this.http.get(`${this.api}/alerts/export?${params}`, { responseType: 'blob' });
  }

  acknowledgeAlert(id: number, comment = 'Acquitté via dashboard'): Observable<AlertDto> {
    return this.http.patch<AlertDto>(`${this.api}/alerts/${id}/acknowledge`, { comment });
  }

  getSequences(): Observable<AttackSequence[]> {
    return this.http.get<AttackSequence[]>(`${this.api}/sequences`).pipe(
      catchError(() => of([]))
    );
  }

  resolveSequence(id: number): Observable<AttackSequence> {
    return this.http.patch<AttackSequence>(`${this.api}/sequences/${id}/resolve`, {});
  }

  sendEvent(event: NetworkEventDto): Observable<AlertDto | null> {
    return this.http.post<AlertDto>(`${this.api}/events`, event).pipe(
      catchError(() => of(null))
    );
  }

  sendBatch(events: NetworkEventDto[]): Observable<AlertDto[]> {
    return this.http.post<AlertDto[]>(`${this.api}/events/batch`, events).pipe(
      catchError(() => of([]))
    );
  }
}
