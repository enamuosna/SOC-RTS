import { Component, OnInit, OnDestroy, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { MatCardModule }        from '@angular/material/card';
import { MatButtonModule }      from '@angular/material/button';
import { MatIconModule }        from '@angular/material/icon';
import { MatChipsModule }       from '@angular/material/chips';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule }     from '@angular/material/tooltip';
import { MatDividerModule }     from '@angular/material/divider';
import { RouterLink }           from '@angular/router';
import { interval, Subscription, forkJoin } from 'rxjs';
import { switchMap, startWith } from 'rxjs/operators';
import { Chart, registerables }        from 'chart.js';
import { CyberdefenseApiService } from '../../core/services/cyberdefense-api.service';
import { SimulationService }      from '../../core/services/simulation.service';
import { AuthService }            from '../../core/services/auth.service';
import { AlertDto, StatsDto }     from '../../core/models/models';
import { environment }            from '../../../environments/environment';

Chart.register(...registerables);

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule, DatePipe, RouterLink,
    MatCardModule, MatButtonModule, MatIconModule,
    MatChipsModule, MatProgressBarModule, MatTooltipModule, MatDividerModule,
  ],
  template: `
<div class="kpi-grid">
  <mat-card class="kpi-card kpi-cyan">
    <div class="kpi-label">Événements analysés</div>
    <div class="kpi-value mono">{{ (stats?.totalEvents ?? 0) | number }}</div>
  </mat-card>
  <mat-card class="kpi-card kpi-red">
    <div class="kpi-label">Alertes critiques</div>
    <div class="kpi-value mono">{{ stats?.critiques ?? 0 }}</div>
  </mat-card>
  <mat-card class="kpi-card kpi-yellow">
    <div class="kpi-label">Alertes moyennes</div>
    <div class="kpi-value mono">{{ stats?.moyens ?? 0 }}</div>
  </mat-card>
  <mat-card class="kpi-card kpi-purple">
    <div class="kpi-label">Séquences attaque</div>
    <div class="kpi-value mono">{{ stats?.sequences ?? 0 }}</div>
  </mat-card>
  <mat-card class="kpi-card kpi-red-soft">
    <div class="kpi-label">Non acquittées</div>
    <div class="kpi-value mono text-red">{{ stats?.unacknowledged ?? 0 }}</div>
  </mat-card>
  <mat-card class="kpi-card kpi-green">
    <div class="kpi-label">Modèle ML</div>
    <div class="kpi-value" style="font-size:0.85rem;padding-top:6px"
         [class.text-green]="stats?.mlStatus === 'UP'"
         [class.text-red]="stats?.mlStatus !== 'UP'">
      {{ stats?.mlStatus ?? '...' }}
    </div>
  </mat-card>
</div>

<div class="main-grid">
  <div class="left-col">
    <mat-card class="chart-card">
      <div class="section-title">
        <mat-icon>timeline</mat-icon>
        Scores d'anomalie en temps réel
        <span class="section-sub">Seuil critique : 75/100</span>
      </div>
      <canvas #chartCanvas height="160"></canvas>
    </mat-card>

    <mat-card class="baseline-card">
      <div class="section-title">
        <mat-icon>insights</mat-icon>
        Baseline comportementale — 14 jours
      </div>
      <div class="baseline-grid" *ngIf="baseline">
        <div class="bl-item">
          <div class="bl-label">Évts entraînement</div>
          <div class="bl-val mono">{{ baseline['total_events'] | number }}</div>
        </div>
        <div class="bl-item">
          <div class="bl-label">% Cross-VLAN</div>
          <div class="bl-val mono">{{ baseline['pct_cross_vlan'] }}%</div>
        </div>
        <div class="bl-item">
          <div class="bl-label">% Nocturne</div>
          <div class="bl-val mono">{{ baseline['pct_night'] }}%</div>
        </div>
        <div class="bl-item">
          <div class="bl-label">Paires IP connues</div>
          <div class="bl-val mono">{{ baseline['nb_pairs'] }}</div>
        </div>
      </div>
      <div *ngIf="!baseline" class="text-muted" style="font-size:.75rem;padding:8px">
        Chargement baseline...
      </div>
    </mat-card>
  </div>

  <div class="right-col">
    <mat-card class="alerts-card">
      <div class="section-title">
        <mat-icon>notifications_active</mat-icon>
        Alertes récentes
        <a routerLink="/alerts" class="see-all">Toutes →</a>
      </div>

      <div class="alerts-list">
        <div *ngFor="let a of recentAlerts"
             class="alert-row"
             [class.alert-critique]="a.severity === 'CRITIQUE'"
             [class.alert-moyen]="a.severity === 'MOYEN'">
          <div class="alert-top">
            <span class="sev-chip" [class]="'chip-' + a.severity.toLowerCase()">
              {{ a.severity }}
            </span>
            <span class="mono" style="font-size:.75rem;color:var(--cyan)">
              {{ a.score }}/100
            </span>
            <span class="spacer"></span>
            <span class="mono text-muted" style="font-size:.68rem">
              {{ a.alertedAt | date:'HH:mm:ss' }}
            </span>
          </div>
          <div class="alert-route">{{ a.srcIp }} → {{ a.dstIp }}</div>
          <div style="font-size:.72rem;color:#3a6080">
            {{ a.protocol }}:{{ a.port }} · {{ a.vlanSrc }}→{{ a.vlanDst }} · {{ a.hour }}h
          </div>
          <div style="font-size:.7rem;color:#2a5a7a;font-family:var(--font-mono)">
            IForest:{{ a.scoreIforest }} · LOF:{{ a.scoreLof }}
          </div>
          <mat-progress-bar [value]="a.score"
            [class]="'score-bar-' + a.severity.toLowerCase()">
          </mat-progress-bar>
        </div>
        <div *ngIf="!recentAlerts.length"
             class="text-muted" style="text-align:center;padding:24px;font-size:.8rem">
          Aucune alerte — surveillance active
        </div>
      </div>

      <mat-divider></mat-divider>
      <div style="padding:12px 0 4px" *ngIf="canSimulate">
        <button mat-stroked-button color="warn"
                (click)="simulateAttack()" [disabled]="simRunning"
                style="width:100%">
          <mat-icon>warning</mat-icon>
          {{ simRunning ? '⏳ Simulation en cours...' : '🔴 Simuler attaque ransomware' }}
        </button>
        <button mat-stroked-button
                (click)="simulateNormal()" [disabled]="simRunning"
                style="width:100%;margin-top:6px">
          <mat-icon>wifi</mat-icon>
          Générer trafic normal
        </button>
      </div>
      <div *ngIf="!canSimulate" class="text-muted"
           style="padding:12px 0 4px;font-size:.7rem;text-align:center">
        Injection d'événements réservée aux rôles ADMIN / ANALYSTE
      </div>
    </mat-card>
  </div>
</div>
  `,
  styles: [`
    .kpi-grid {
      display: grid; grid-template-columns: repeat(6,1fr);
      gap: 12px; margin-bottom: 16px;
    }
    .kpi-card { padding: 14px 16px !important; position: relative; overflow: hidden; }
    .kpi-card::before { content:''; position:absolute; top:0; left:0; right:0; height:2px; }
    .kpi-cyan::before   { background: var(--cyan); }
    .kpi-red::before    { background: var(--red); }
    .kpi-yellow::before { background: var(--yellow); }
    .kpi-purple::before { background: var(--purple); }
    .kpi-red-soft::before { background: rgba(255,45,85,.5); }
    .kpi-green::before  { background: var(--green); }
    .kpi-label { font-size:.62rem; text-transform:uppercase; letter-spacing:2px; color:var(--text); margin-bottom:4px; }
    .kpi-value { font-size:2rem; font-weight:700; line-height:1; }
    .kpi-cyan .kpi-value   { color: var(--cyan); }
    .kpi-red .kpi-value    { color: var(--red); }
    .kpi-yellow .kpi-value { color: var(--yellow); }
    .kpi-purple .kpi-value { color: var(--purple); }
    .kpi-green .kpi-value  { color: var(--green); }

    .main-grid { display:grid; grid-template-columns:1fr 380px; gap:14px; }
    .left-col, .right-col { display:flex; flex-direction:column; gap:14px; }

    .section-title {
      display:flex; align-items:center; gap:8px;
      font-size:.7rem; text-transform:uppercase; letter-spacing:2px;
      color:var(--cyan); border-bottom:1px solid var(--border);
      padding-bottom:10px; margin-bottom:12px;
    }
    .section-title mat-icon { font-size:1rem; height:1rem; width:1rem; }
    .section-sub { margin-left:auto; color:#3a6080; font-size:.62rem; }
    .see-all { margin-left:auto; color:var(--cyan); text-decoration:none; font-size:.68rem; }

    .chart-card, .baseline-card, .alerts-card { padding: 14px 16px !important; }

    .baseline-grid { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
    .bl-item { background:rgba(0,212,255,.04); border:1px solid rgba(0,212,255,.08); border-radius:3px; padding:8px 10px; }
    .bl-label { font-size:.62rem; text-transform:uppercase; letter-spacing:1px; color:#3a6080; }
    .bl-val   { font-size:.95rem; font-weight:600; color:var(--cyan); }

    .alerts-list { max-height:440px; overflow-y:auto; }
    .alert-row { padding:9px 10px; margin-bottom:5px; border-radius:3px; border-left:3px solid transparent; }
    .alert-critique { border-color:var(--red); background:rgba(255,45,85,.06); }
    .alert-moyen    { border-color:var(--yellow); background:rgba(255,196,0,.05); }
    .alert-top { display:flex; align-items:center; gap:6px; margin-bottom:3px; }
    .alert-route { font-size:.82rem; font-weight:600; color:var(--white); margin-bottom:2px; }
    .sev-chip { font-size:.62rem; padding:2px 8px; border-radius:2px; font-weight:700; }
    mat-progress-bar { margin-top:6px; height:2px !important; }
  `]
})
export class DashboardComponent implements OnInit, OnDestroy, AfterViewInit {

  @ViewChild('chartCanvas') canvasRef!: ElementRef<HTMLCanvasElement>;

  stats: StatsDto | null = null;
  baseline: any = null;
  recentAlerts: AlertDto[] = [];
  simRunning = false;
  canSimulate = false;

  private chart!: Chart;
  private sub!: Subscription;
  private labels: string[] = [];
  private scores: number[] = [];
  private colors: string[] = [];

  constructor(
    private api: CyberdefenseApiService,
    private sim: SimulationService,
    private auth: AuthService,
  ) {
    this.canSimulate = this.auth.hasRole('ADMIN', 'ANALYSTE');
  }

  ngOnInit() {
    this.sub = interval(environment.pollIntervalMs).pipe(
      startWith(0),
      switchMap(() => forkJoin({
        stats:  this.api.getStats(),
        alerts: this.api.getAlerts(10),
      }))
    ).subscribe(({ stats, alerts }) => {
      this.stats        = stats;
      this.baseline     = stats?.baseline ?? null;
      this.recentAlerts = alerts;
    });
  }

  ngAfterViewInit() {
    const ctx = this.canvasRef.nativeElement.getContext('2d')!;
    this.chart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: this.labels,
        datasets: [{
          label: 'Score',
          data: this.scores,
          pointBackgroundColor: this.colors as any,
          borderColor: 'rgba(0,212,255,.5)',
          backgroundColor: 'rgba(0,212,255,.04)',
          tension: .35, pointRadius: 4, borderWidth: 1.5, fill: true,
        }]
      },
      options: {
        responsive: true, animation: { duration: 150 },
        scales: {
          y: { min:0, max:100,
               grid: { color:'rgba(10,37,64,.8)' },
               ticks: { color:'#2a5a7a', font:{ family:'IBM Plex Mono', size:10 } } },
          x: { grid: { color:'rgba(10,37,64,.5)' },
               ticks: { color:'#2a5a7a', font:{ family:'IBM Plex Mono', size:9 },
                        maxRotation:0, maxTicksLimit:10 } }
        },
        plugins: { legend: { display:false } }
      }
    });
  }

  private addPoint(score: number) {
    const t = new Date().toLocaleTimeString('fr-FR');
    this.labels.push(t);
    this.scores.push(score);
    this.colors.push(score >= 75 ? '#ff2d55' : score >= 45 ? '#ffc400' : '#00d4ff');
    if (this.labels.length > 120) {
      this.labels.shift(); this.scores.shift(); this.colors.shift();
    }
    this.chart?.update('none');
  }

  async simulateAttack() {
    this.simRunning = true;
    for (const ev of this.sim.normalTraffic(3, 20)) {
      const a = await this.api.sendEvent(ev).toPromise().catch(() => null);
      this.addPoint(a?.score ?? Math.floor(Math.random()*35));
      await delay(40);
    }
    for (const ev of this.sim.attackSequence()) {
      const a = await this.api.sendEvent(ev).toPromise().catch(() => null);
      this.addPoint(a?.score ?? 80 + Math.floor(Math.random()*20));
      await delay(15);
    }
    this.simRunning = false;
  }

  async simulateNormal() {
    this.simRunning = true;
    for (const ev of this.sim.normalTraffic(new Date().getHours(), 30)) {
      const a = await this.api.sendEvent(ev).toPromise().catch(() => null);
      this.addPoint(a?.score ?? Math.floor(Math.random()*35));
      await delay(50);
    }
    this.simRunning = false;
  }

  ngOnDestroy() { this.sub?.unsubscribe(); }
}

function delay(ms: number) { return new Promise(r => setTimeout(r, ms)); }
