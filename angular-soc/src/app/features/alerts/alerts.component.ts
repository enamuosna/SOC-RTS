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

    <mat-form-field appearance="outline" style="width:150px">
      <mat-label>Sévérité</mat-label>
      <mat-select [(ngModel)]="filterSeverity" (ngModelChange)="onFilterChange()">
        <mat-option value="">Toutes</mat-option>
        <mat-option value="CRITIQUE">CRITIQUE</mat-option>
        <mat-option value="MOYEN">MOYEN</mat-option>
      </mat-select>
    </mat-form-field>

    <mat-form-field appearance="outline" style="width:160px">
      <mat-label>Acquittées</mat-label>
      <mat-select [(ngModel)]="filterAck" (ngModelChange)="onFilterChange()">
        <mat-option value="">Toutes</mat-option>
        <mat-option value="false">Non acquittées</mat-option>
        <mat-option value="true">Acquittées</mat-option>
      </mat-select>
    </mat-form-field>

    <span class="spacer"></span>

    <button mat-stroked-button (click)="export('csv')" [disabled]="exporting"
            matTooltip="Exporter le journal filtré en CSV">
      <mat-icon>table_view</mat-icon> CSV
    </button>
    <button mat-stroked-button (click)="export('pdf')" [disabled]="exporting"
            matTooltip="Exporter le journal filtré en PDF">
      <mat-icon>picture_as_pdf</mat-icon> PDF
    </button>
  </div>

  <div class="table-wrap">
    <table mat-table [dataSource]="alerts" class="full-width">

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

  <div *ngIf="!alerts.length" class="empty-state">
    <mat-icon style="font-size:3rem;color:#1a3a5a">search_off</mat-icon>
    <div>Aucune alerte correspondant aux filtres</div>
  </div>

  <!-- Barre de pagination -->
  <div class="pager" *ngIf="totalElements > 0">
    <div class="pager-info mono">
      {{ totalElements | number }} alerte(s) · page {{ page + 1 }} / {{ totalPages }}
    </div>
    <span class="spacer"></span>
    <mat-form-field appearance="outline" class="size-select">
      <mat-label>Par page</mat-label>
      <mat-select [(ngModel)]="size" (ngModelChange)="onSizeChange()">
        <mat-option [value]="10">10</mat-option>
        <mat-option [value]="25">25</mat-option>
        <mat-option [value]="50">50</mat-option>
        <mat-option [value]="100">100</mat-option>
      </mat-select>
    </mat-form-field>
    <button mat-icon-button (click)="firstPage()"  [disabled]="page === 0" matTooltip="Première page">
      <mat-icon>first_page</mat-icon>
    </button>
    <button mat-icon-button (click)="prevPage()"   [disabled]="page === 0" matTooltip="Précédente">
      <mat-icon>chevron_left</mat-icon>
    </button>
    <button mat-icon-button (click)="nextPage()"   [disabled]="page >= totalPages - 1" matTooltip="Suivante">
      <mat-icon>chevron_right</mat-icon>
    </button>
    <button mat-icon-button (click)="lastPage()"   [disabled]="page >= totalPages - 1" matTooltip="Dernière page">
      <mat-icon>last_page</mat-icon>
    </button>
  </div>
</mat-card>
  `,
  styles: [`
    .page-header { display:flex; align-items:center; gap:16px; margin-bottom:16px; flex-wrap:wrap; }
    .page-title { display:flex; align-items:center; gap:8px; font-size:.8rem; font-weight:700;
                  color:var(--cyan); text-transform:uppercase; letter-spacing:2px; }
    .spacer { flex:1; }
    .table-wrap { overflow-x:auto; max-height:calc(100vh - 280px); overflow-y:auto; }
    .full-width { width:100%; }
    .row-acked  { opacity:.45; }
    .sev-chip { font-size:.62rem; padding:2px 8px; border-radius:2px; font-weight:700; }
    .empty-state { display:flex; flex-direction:column; align-items:center;
                   gap:12px; padding:40px; color:#2a4a6a; font-size:.85rem; }
    .pager { display:flex; align-items:center; gap:4px; margin-top:14px; padding-top:12px;
             border-top:1px solid var(--border); flex-wrap:wrap; }
    .pager-info { font-size:.72rem; color:#3a6080; }
    .size-select { width:96px; margin-right:8px; }
    .pager button { color:#3a6080; }
    .pager button:not(:disabled):hover { color:var(--cyan); }
  `]
})
export class AlertsComponent implements OnInit, OnDestroy {

  columns = ['severity','score','route','protocol','time','explanation','ack'];
  alerts: AlertDto[] = [];

  // ── État pagination serveur ──────────────────────────────────────
  page = 0;
  size = 25;
  totalElements = 0;
  totalPages = 0;

  filterSeverity = '';
  filterAck = '';
  exporting = false;

  private sub!: Subscription;

  constructor(private api: CyberdefenseApiService) {}

  ngOnInit() {
    // Rafraîchit la page courante à intervalle régulier.
    this.sub = interval(environment.pollIntervalMs).pipe(
      startWith(0),
      switchMap(() => this.api.getAlertsPage(this.page, this.size, this.filterSeverity, this.filterAck))
    ).subscribe(res => {
      this.alerts        = res.content;
      this.totalElements = res.totalElements;
      this.totalPages    = res.totalPages;
      // Si la page courante dépasse les bornes (filtre/suppression), recadrer.
      if (this.page > 0 && this.page >= this.totalPages) {
        this.page = Math.max(0, this.totalPages - 1);
        this.reload();
      }
    });
  }

  /** Recharge immédiatement la page courante (hors cycle de polling). */
  private reload() {
    this.api.getAlertsPage(this.page, this.size, this.filterSeverity, this.filterAck)
      .subscribe(res => {
        this.alerts        = res.content;
        this.totalElements = res.totalElements;
        this.totalPages    = res.totalPages;
      });
  }

  onFilterChange() { this.page = 0; this.reload(); }
  onSizeChange()   { this.page = 0; this.reload(); }

  firstPage() { this.page = 0; this.reload(); }
  prevPage()  { if (this.page > 0) { this.page--; this.reload(); } }
  nextPage()  { if (this.page < this.totalPages - 1) { this.page++; this.reload(); } }
  lastPage()  { this.page = Math.max(0, this.totalPages - 1); this.reload(); }

  acknowledge(a: AlertDto) {
    this.api.acknowledgeAlert(a.id).subscribe(() => this.reload());
  }

  export(format: 'csv' | 'pdf') {
    this.exporting = true;
    this.api.exportAlerts(format, this.filterSeverity, this.filterAck).subscribe({
      next: blob => {
        this.exporting = false;
        const ts = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
        this.downloadBlob(blob, `alertes_${ts}.${format}`);
      },
      error: () => { this.exporting = false; },
    });
  }

  private downloadBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  severityColor(sev: string): string {
    return sev === 'CRITIQUE' ? 'text-red' : sev === 'MOYEN' ? 'text-yellow' : 'text-green';
  }

  ngOnDestroy() { this.sub?.unsubscribe(); }
}
