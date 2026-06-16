import { Component, OnInit } from '@angular/core';
import { CommonModule }      from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { MatSidenavModule }  from '@angular/material/sidenav';
import { MatToolbarModule }  from '@angular/material/toolbar';
import { MatListModule }     from '@angular/material/list';
import { MatIconModule }     from '@angular/material/icon';
import { MatButtonModule }   from '@angular/material/button';
import { MatBadgeModule }    from '@angular/material/badge';
import { MatTooltipModule }  from '@angular/material/tooltip';
import { CyberdefenseApiService } from './core/services/cyberdefense-api.service';
import { AuthService }       from './core/services/auth.service';
import { interval }          from 'rxjs';
import { switchMap, startWith } from 'rxjs/operators';
import { environment }       from '../environments/environment';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule, RouterOutlet, RouterLink, RouterLinkActive,
    MatSidenavModule, MatToolbarModule, MatListModule,
    MatIconModule, MatButtonModule, MatBadgeModule, MatTooltipModule,
  ],
  template: `
@if (isLoginPage()) {
  <router-outlet />
} @else {

<mat-sidenav-container class="app-container">

  <mat-sidenav mode="side" opened class="sidenav">

    <div class="brand">
      <span class="brand-icon">⚡</span>
      <div class="brand-text">
        <div class="brand-title">RTS CyberDéfense</div>
        <div class="brand-sub">SOC Dashboard v2.0</div>
      </div>
    </div>

    <mat-nav-list class="nav-list">
      <a mat-list-item routerLink="/dashboard" routerLinkActive="nav-active">
        <mat-icon matListItemIcon>dashboard</mat-icon>
        <span matListItemTitle>Dashboard</span>
      </a>
      <a mat-list-item routerLink="/alerts" routerLinkActive="nav-active">
        <mat-icon matListItemIcon
          [matBadge]="unacked > 0 ? unacked.toString() : null"
          matBadgeColor="warn" matBadgeSize="small">
          notifications_active
        </mat-icon>
        <span matListItemTitle>Alertes</span>
      </a>
      <a mat-list-item routerLink="/sequences" routerLinkActive="nav-active">
        <mat-icon matListItemIcon>account_tree</mat-icon>
        <span matListItemTitle>Séquences</span>
      </a>

      <!-- Séparateur + lien admin -->
      @if (isAdmin()) {
        <div class="nav-separator"></div>
        <div class="nav-section-label">ADMINISTRATION</div>
        <a mat-list-item routerLink="/users" routerLinkActive="nav-active">
          <mat-icon matListItemIcon>manage_accounts</mat-icon>
          <span matListItemTitle>Utilisateurs</span>
        </a>
      }
    </mat-nav-list>

    <div class="sidenav-footer">
      <div class="status-row">
        <span class="dot" [class.dot-up]="mlUp" [class.dot-down]="!mlUp"></span>
        <span class="status-label">ML : {{ mlStatus }}</span>
      </div>
      <div class="footer-sub">UCAD / ESP — M2 GLSI</div>
    </div>

  </mat-sidenav>

  <mat-sidenav-content class="main-content">

    <mat-toolbar class="toolbar">
      <span class="toolbar-title">Système de Détection d'Anomalies Réseau IT/OT</span>
      <span class="spacer"></span>
      <span class="toolbar-time mono">{{ now | date:'HH:mm:ss' }}</span>

      @if (user()) {
        <span class="role-badge" [class]="'role-' + user()!.role.toLowerCase()">
          {{ user()!.role }}
        </span>
        <span class="username mono">{{ user()!.username }}</span>
        <button mat-icon-button class="logout-btn" matTooltip="Se déconnecter" (click)="logout()">
          <mat-icon>logout</mat-icon>
        </button>
      }
    </mat-toolbar>

    <div class="content-area">
      <router-outlet />
    </div>

  </mat-sidenav-content>

</mat-sidenav-container>

}
  `,
  styles: [`
    .app-container  { height: 100vh; background: var(--bg); }
    .sidenav        { width: 220px; background: var(--panel); border-right: 1px solid var(--border); }
    .brand          { display: flex; align-items: center; gap: 12px; padding: 20px 16px 16px; border-bottom: 1px solid var(--border); }
    .brand-icon     { font-size: 1.6rem; }
    .brand-title    { font-size: 0.95rem; font-weight: 700; color: var(--cyan); letter-spacing: 1px; }
    .brand-sub      { font-size: 0.62rem; color: #3a6080; letter-spacing: 2px; text-transform: uppercase; margin-top: 2px; }
    .nav-list       { padding-top: 8px; }
    .nav-list a     { color: var(--text); border-radius: 4px; margin: 2px 8px; font-size: 0.88rem; font-weight: 600; }
    .nav-list a:hover { background: rgba(0,212,255,0.06) !important; color: var(--white); }
    .nav-active     { background: rgba(0,212,255,0.1) !important; color: var(--cyan) !important; }
    .nav-active mat-icon { color: var(--cyan) !important; }
    .nav-separator  { height: 1px; background: var(--border); margin: 10px 16px; }
    .nav-section-label { font-size: 0.55rem; letter-spacing: 2px; color: #2a4a6a; padding: 4px 24px 2px; font-weight: 700; }
    .sidenav-footer { padding: 12px 16px; border-top: 1px solid var(--border); position: absolute; bottom: 0; width: 100%; }
    .status-row     { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
    .dot            { width: 7px; height: 7px; border-radius: 50%; }
    .dot-up         { background: var(--green); box-shadow: 0 0 6px var(--green); }
    .dot-down       { background: var(--red); }
    .status-label   { font-size: 0.72rem; color: var(--text); font-family: var(--font-mono); }
    .footer-sub     { font-size: 0.6rem; color: #2a4a6a; letter-spacing: 2px; }
    .toolbar        { background: var(--panel) !important; border-bottom: 1px solid var(--border); height: 52px; min-height: 52px; gap: 12px; }
    .toolbar-title  { font-size: 0.82rem; color: var(--text); letter-spacing: 1px; font-weight: 600; }
    .toolbar-time   { font-size: 0.78rem; color: var(--cyan); }
    .role-badge     { font-size: 0.58rem; font-weight: 700; letter-spacing: 1.5px; padding: 3px 8px; border-radius: 3px; }
    .role-admin     { background: rgba(255,45,85,0.15); color: #ff2d55; border: 1px solid rgba(255,45,85,0.3); }
    .role-analyste  { background: rgba(255,196,0,0.12); color: #ffc400; border: 1px solid rgba(255,196,0,0.25); }
    .role-viewer    { background: rgba(0,230,118,0.08); color: #00e676; border: 1px solid rgba(0,230,118,0.2); }
    .username       { font-size: 0.75rem; color: var(--text); }
    .logout-btn     { color: #3a6080 !important; }
    .logout-btn:hover { color: var(--red) !important; }
    .main-content   { background: var(--bg); }
    .content-area   { padding: 20px; overflow-y: auto; height: calc(100vh - 52px); }
  `]
})
export class AppComponent implements OnInit {
  now      = new Date();
  unacked  = 0;
  mlUp     = false;
  mlStatus = 'Vérification...';

  constructor(
    private api  : CyberdefenseApiService,
    public  auth : AuthService,
    private router: Router,
  ) {}

  get user()        { return this.auth.currentUser; }
  get isAdmin()     { return () => this.auth.hasRole('ADMIN'); }
  get isLoginPage() { return () => this.router.url.startsWith('/login'); }

  ngOnInit() {
    setInterval(() => this.now = new Date(), 1000);
    interval(environment.pollIntervalMs).pipe(
      startWith(0),
      switchMap(() => this.api.getStats())
    ).subscribe(s => {
      this.unacked  = s?.unacknowledged ?? 0;
      this.mlStatus = s?.mlStatus ?? 'UNKNOWN';
      this.mlUp     = this.mlStatus === 'UP';
    });
  }

  logout() { this.auth.logout(); }
}
