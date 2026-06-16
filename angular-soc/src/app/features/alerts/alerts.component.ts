import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule, DatePipe }       from '@angular/common';
import { FormsModule }                  from '@angular/forms';
import { MatTableModule }     from '@angular/material/table';
import { MatCardModule }      from '@angular/material/card';
import { MatIconModule }      from '@angular/material/icon';
import { MatButtonModule }    from '@angular/material/button';
import { MatTooltipModule }   from '@angular/material/tooltip';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule }    from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { interval, Subscription } from 'rxjs';
import { switchMap, startWith } from 'rxjs/operators';
import { CyberdefenseApiService } from '../../core/services/cyberdefense-api.service';
import { AlertDto } from '../../core/models/models';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-alerts',
  standalone: true,
  imports: [
    CommonModule, DatePipe, FormsModule,
    MatTableModule, MatCardModule, MatIconModule,
    MatButtonModule, MatTooltipModule, MatProgressBarModule,
    MatSelectModule, MatFormFieldModule,
  ],
  template: `
<mat-card style="padding:16px">
  <div class="page-header">
    <div class="page-title">
      <mat-icon>notifications_active</mat-icon>
      Journal des alertes SOC
    </div>
    <mat-form-field appearance="outline" style="width:160px">
      <mat-label>Sévérité</mat-label>
      <mat-select [(ngModel)]="filterSeverity" (ngModelChange)="applyFilter()">
        <mat-option value="">Toutes</mat-option>
        <mat-option value="CRITIQUE">CRITIQUE</mat-option>
        <mat-option value="MOYEN">MOYEN</mat-option>
      </mat-select>
    </mat-form-field>
    <mat-form-field appearance="outline" style="width:160px">
      <mat-label>Acquittées</mat-label>
      <mat-select [(ngModel)]="filterAck" (ngModelChange)="applyFilter()">
        <mat-option value="">Toutes</mat-option>
        <mat-option value="false">Non acquittées</mat-option>
        <mat-option value="true">Acquittées</mat-option>
      </mat-select>
    </mat-form-field>
  </div>

  <div class="table-wrap">
    <table mat-table [dataSource]="filtered" class="full-width">

      <ng-container matColumnDef="severity">
        <th mat-header-cell *matHeaderCellDef>Sévérité</th>
        <td mat-cell *matCellDef="let a">
          <span class="sev-chip" [class]="'chip-' + a.severity.toLowerCase()">
            {{ a.severity }}
          </span>
        </td>
      </ng-container>

      <ng-container matColumnDef="score">
        <th mat-header-cell *matHeaderCellDef>Score</th>
        <td mat-cell *matCellDef="let a">
          <div style="display:flex;align-items:center;gap:8px">
            <span class="mono" [class]="severityColor(a.severity)">{{ a.score }}/100</span>
            <mat-progress-bar [value]="a.score" style="width:60px"
              [class]="'score-bar-' + a.severity.toLowerCase()">
            </mat-progress-bar>
          </div>
          <div class="mono" style="font-size:.65rem;color:#2a5a7a">
            IF:{{ a.scoreIforest }} · LOF:{{ a.scoreLof }}
          </div>
        </td>
      </ng-container>

      <ng-container matColumnDef="route">
        <th mat-header-cell *matHeaderCellDef>Source → Destination</th>
        <td mat-cell *matCellDef="let a">
          <div style="font-weight:600;color:var(--white);font-size:.82rem">
            {{ a.srcIp }} → {{ a.dstIp }}
          </div>
          <div style="font-size:.7rem;color:#3a6080">{{ a.srcName }} → {{ a.dstName }}</div>
        </td>
      </ng-container>

      <ng-container matColumnDef="protocol">
        <th mat-header-cell *matHeaderCellDef>Proto:Port</th>
        <td mat-cell *matCellDef="let a">
          <span class="mono" style="color:var(--cyan)">{{ a.protocol }}:{{ a.port }}</span>
          <div style="font-size:.68rem;color:#3a6080">{{ a.vlanSrc }}→{{ a.vlanDst }}</div>
        </td>
      </ng-container>

      <ng-container matColumnDef="time">
        <th mat-header-cell *matHeaderCellDef>Heure</th>
        <td mat-cell *matCellDef="let a">
          <span class="mono" style="font-size:.75rem">
            {{ a.alertedAt | date:'dd/MM HH:mm:ss' }}
          </span>
        </td>
      </ng-container>

      <ng-container matColumnDef="explanation">
        <th mat-header-cell *matHeaderCellDef>Explication IA</th>
        <td mat-cell *matCellDef="let a" style="max-width:320px">
          <span style="font-size:.7rem;color:#4a7a9a;line-height:1.4">
            {{ (a.explanation || '') | slice:0:120 }}...
          </span>
        </td>
      </ng-container>

      <ng-container matColumnDef="ack">
        <th mat-header-cell *matHeaderCellDef>ACK</th>
        <td mat-cell *matCellDef="let a">
          <button mat-icon-button
            [color]="a.acknowledged ? 'primary' : 'warn'"
            [matTooltip]="a.acknowledged ? 'Acquittée' : 'Cliquer pour acquitter'"
            (click)="acknowledge(a)"
            [disabled]="a.acknowledged">
            <mat-icon>{{ a.acknowledged ? 'check_circle' : 'radio_button_unchecked' }}</mat-icon>
          </button>
        </td>
      </ng-container>

      <tr mat-header-row *matHeaderRowDef="columns; sticky:true"></tr>
      <tr mat-row *matRowDef="let row; columns:columns"
          [class.row-acked]="row.acknowledged"></tr>
    </table>
  </div>

  <div *ngIf="!filtered.length" class="empty-state">
    <mat-icon style="font-size:3rem;color:#1a3a5a">search_off</mat-icon>
    <div>Aucune alerte correspondant aux filtres</div>
  </div>
</mat-card>
  `,
  styles: [`
    .page-header { display:flex; align-items:center; gap:16px; margin-bottom:16px; flex-wrap:wrap; }
    .page-title { display:flex; align-items:center; gap:8px; font-size:.8rem; font-weight:700;
                  color:var(--cyan); text-transform:uppercase; letter-spacing:2px; flex:1; }
    .table-wrap { overflow-x:auto; max-height:calc(100vh - 220px); overflow-y:auto; }
    .full-width { width:100%; }
    .row-acked  { opacity:.45; }
    .sev-chip { font-size:.62rem; padding:2px 8px; border-radius:2px; font-weight:700; }
    .empty-state { display:flex; flex-direction:column; align-items:center;
                   gap:12px; padding:40px; color:#2a4a6a; font-size:.85rem; }
  `]
})
export class AlertsComponent implements OnInit, OnDestroy {

  columns = ['severity','score','route','protocol','time','explanation','ack'];
  alerts:   AlertDto[] = [];
  filtered: AlertDto[] = [];
  filterSeverity = '';
  filterAck = '';
  private sub!: Subscription;

  constructor(private api: CyberdefenseApiService) {}

  ngOnInit() {
    this.sub = interval(environment.pollIntervalMs).pipe(
      startWith(0),
      switchMap(() => this.api.getAlerts(100))
    ).subscribe(data => {
      this.alerts = data;
      this.applyFilter();
    });
  }

  applyFilter() {
    this.filtered = this.alerts.filter(a => {
      const sevOk = !this.filterSeverity || a.severity === this.filterSeverity;
      const ackOk = this.filterAck === ''
        ? true : a.acknowledged === (this.filterAck === 'true');
      return sevOk && ackOk;
    });
  }

  acknowledge(a: AlertDto) {
    this.api.acknowledgeAlert(a.id).subscribe(updated => {
      const idx = this.alerts.findIndex(x => x.id === a.id);
      if (idx >= 0) this.alerts[idx] = updated;
      this.applyFilter();
    });
  }

  severityColor(sev: string): string {
    return sev === 'CRITIQUE' ? 'text-red' : sev === 'MOYEN' ? 'text-yellow' : 'text-green';
  }

  ngOnDestroy() { this.sub?.unsubscribe(); }
}
