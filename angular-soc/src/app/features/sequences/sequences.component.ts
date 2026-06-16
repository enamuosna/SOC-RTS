import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule, DatePipe }       from '@angular/common';
import { MatCardModule }    from '@angular/material/card';
import { MatTableModule }   from '@angular/material/table';
import { MatIconModule }    from '@angular/material/icon';
import { MatButtonModule }  from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { interval, Subscription } from 'rxjs';
import { switchMap, startWith } from 'rxjs/operators';
import { CyberdefenseApiService } from '../../core/services/cyberdefense-api.service';
import { AttackSequence } from '../../core/models/models';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-sequences',
  standalone: true,
  imports: [
    CommonModule, DatePipe,
    MatCardModule, MatTableModule, MatIconModule,
    MatButtonModule, MatTooltipModule,
  ],
  template: `
<mat-card style="padding:16px">
  <div class="page-title">
    <mat-icon>account_tree</mat-icon>
    Séquences d'attaque corrélées
    <span class="page-sub">Fenêtre : 120s · Seuil : 5 alertes critiques</span>
  </div>

  <div class="seq-counters">
    <div class="ctr-item ctr-red">
      <div class="ctr-label">Total séquences</div>
      <div class="ctr-val mono">{{ sequences.length }}</div>
    </div>
    <div class="ctr-item ctr-yellow">
      <div class="ctr-label">Non résolues</div>
      <div class="ctr-val mono">{{ unresolved }}</div>
    </div>
    <div class="ctr-item ctr-green">
      <div class="ctr-label">Résolues</div>
      <div class="ctr-val mono">{{ resolved }}</div>
    </div>
  </div>

  <div class="table-wrap">
    <table mat-table [dataSource]="sequences" class="full-width">

      <ng-container matColumnDef="id">
        <th mat-header-cell *matHeaderCellDef>#</th>
        <td mat-cell *matCellDef="let s">
          <span class="mono text-cyan">#{{ s.id }}</span>
        </td>
      </ng-container>

      <ng-container matColumnDef="attacker">
        <th mat-header-cell *matHeaderCellDef>Attaquant → Cible</th>
        <td mat-cell *matCellDef="let s">
          <div style="font-weight:600;color:var(--red)">{{ s.attackerIp }}</div>
          <div style="color:#3a6080;font-size:.72rem">→ {{ s.targetIp }}</div>
        </td>
      </ng-container>

      <ng-container matColumnDef="phases">
        <th mat-header-cell *matHeaderCellDef>Phases détectées</th>
        <td mat-cell *matCellDef="let s">
          <div style="display:flex;gap:4px;flex-wrap:wrap">
            <span *ngFor="let p of parsePhases(s.phases)"
              style="font-size:.65rem;padding:2px 7px;border-radius:2px;
                     background:rgba(139,92,246,.15);color:var(--purple)">
              {{ p }}
            </span>
          </div>
        </td>
      </ng-container>

      <ng-container matColumnDef="score">
        <th mat-header-cell *matHeaderCellDef>Score max</th>
        <td mat-cell *matCellDef="let s">
          <span class="mono text-red" style="font-size:1.1rem;font-weight:700">{{ s.maxScore }}</span>
        </td>
      </ng-container>

      <ng-container matColumnDef="count">
        <th mat-header-cell *matHeaderCellDef>Nb alertes</th>
        <td mat-cell *matCellDef="let s">
          <span class="mono text-yellow">{{ s.alertCount }}</span>
        </td>
      </ng-container>

      <ng-container matColumnDef="detected">
        <th mat-header-cell *matHeaderCellDef>Détectée le</th>
        <td mat-cell *matCellDef="let s">
          <span class="mono" style="font-size:.75rem">
            {{ s.detectedAt | date:'dd/MM/yy HH:mm' }}
          </span>
        </td>
      </ng-container>

      <ng-container matColumnDef="status">
        <th mat-header-cell *matHeaderCellDef>Statut</th>
        <td mat-cell *matCellDef="let s">
          <span class="sev-chip" [class]="s.resolved ? 'chip-normal' : 'chip-critique'">
            {{ s.resolved ? 'Résolue' : 'Active' }}
          </span>
        </td>
      </ng-container>

      <ng-container matColumnDef="actions">
        <th mat-header-cell *matHeaderCellDef>Action</th>
        <td mat-cell *matCellDef="let s">
          <button mat-icon-button color="primary"
                  [disabled]="s.resolved"
                  matTooltip="Marquer comme résolue"
                  (click)="resolve(s)">
            <mat-icon>check_circle_outline</mat-icon>
          </button>
        </td>
      </ng-container>

      <tr mat-header-row *matHeaderRowDef="columns;sticky:true"></tr>
      <tr mat-row *matRowDef="let r;columns:columns"
          [class.row-resolved]="r.resolved"></tr>
    </table>
  </div>

  <div *ngIf="!sequences.length" class="empty-state">
    <mat-icon style="font-size:3rem;color:#1a3a5a">security</mat-icon>
    <div>Aucune séquence d'attaque détectée — réseau sécurisé</div>
  </div>
</mat-card>
  `,
  styles: [`
    .page-title { display:flex; align-items:center; gap:8px; margin-bottom:16px;
                  font-size:.8rem; font-weight:700; color:var(--cyan);
                  text-transform:uppercase; letter-spacing:2px; }
    .page-sub { margin-left:auto; color:#3a6080; font-size:.62rem; font-weight:400; }
    .seq-counters { display:flex; gap:12px; margin-bottom:16px; }
    .ctr-item { padding:12px 20px; border-radius:4px; border:1px solid; }
    .ctr-red    { border-color:rgba(255,45,85,.3); background:rgba(255,45,85,.06); }
    .ctr-yellow { border-color:rgba(255,196,0,.3); background:rgba(255,196,0,.05); }
    .ctr-green  { border-color:rgba(0,230,118,.3); background:rgba(0,230,118,.05); }
    .ctr-label { font-size:.62rem; text-transform:uppercase; letter-spacing:1px; color:var(--text); }
    .ctr-val   { font-size:1.6rem; font-weight:700; }
    .ctr-red .ctr-val    { color:var(--red); }
    .ctr-yellow .ctr-val { color:var(--yellow); }
    .ctr-green .ctr-val  { color:var(--green); }
    .table-wrap { overflow-x:auto; max-height:calc(100vh - 300px); overflow-y:auto; }
    .full-width { width:100%; }
    .row-resolved { opacity:.4; }
    .sev-chip { font-size:.62rem; padding:2px 8px; border-radius:2px; font-weight:700; }
    .empty-state { display:flex; flex-direction:column; align-items:center;
                   gap:12px; padding:40px; color:#2a4a6a; font-size:.85rem; }
  `]
})
export class SequencesComponent implements OnInit, OnDestroy {

  columns = ['id','attacker','phases','score','count','detected','status','actions'];
  sequences: AttackSequence[] = [];
  private sub!: Subscription;

  get unresolved() { return this.sequences.filter(s => !s.resolved).length; }
  get resolved()   { return this.sequences.filter(s =>  s.resolved).length; }

  constructor(private api: CyberdefenseApiService) {}

  ngOnInit() {
    this.sub = interval(environment.pollIntervalMs).pipe(
      startWith(0),
      switchMap(() => this.api.getSequences())
    ).subscribe(data => this.sequences = data);
  }

  parsePhases(phases: string): string[] {
    try { return JSON.parse(phases); } catch { return [phases]; }
  }

  resolve(seq: AttackSequence) {
    this.api.resolveSequence(seq.id).subscribe(updated => {
      const idx = this.sequences.findIndex(s => s.id === seq.id);
      if (idx >= 0) this.sequences[idx] = updated;
    });
  }

  ngOnDestroy() { this.sub?.unsubscribe(); }
}
