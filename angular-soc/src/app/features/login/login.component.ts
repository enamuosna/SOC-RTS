import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatInputModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule,
  ],
  template: `
<div class="login-bg">

  <!-- Grille décorative -->
  <div class="grid-overlay"></div>

  <!-- Carte login -->
  <div class="login-card">

    <!-- Header -->
    <div class="login-header">
      <div class="logo-icon">⚡</div>
      <div class="logo-text">
        <div class="logo-title">RTS CyberDéfense</div>
        <div class="logo-sub">SOC Dashboard — Accès restreint</div>
      </div>
    </div>

    <!-- Séparateur -->
    <div class="divider"></div>

    <!-- Formulaire -->
    <form (ngSubmit)="submit()" #f="ngForm" class="login-form">

      <div class="field-group">
        <label class="field-label">IDENTIFIANT</label>
        <div class="input-wrapper">
          <mat-icon class="input-icon">person</mat-icon>
          <input
            class="field-input"
            type="text"
            [(ngModel)]="username"
            name="username"
            placeholder="admin / analyste / viewer"
            autocomplete="username"
            required
          />
        </div>
      </div>

      <div class="field-group">
        <label class="field-label">MOT DE PASSE</label>
        <div class="input-wrapper">
          <mat-icon class="input-icon">lock</mat-icon>
          <input
            class="field-input"
            [type]="showPwd() ? 'text' : 'password'"
            [(ngModel)]="password"
            name="password"
            placeholder="••••••••••"
            autocomplete="current-password"
            required
          />
          <mat-icon class="input-icon-right" (click)="showPwd.set(!showPwd())">
            {{ showPwd() ? 'visibility_off' : 'visibility' }}
          </mat-icon>
        </div>
      </div>

      <!-- Erreur -->
      @if (error()) {
        <div class="error-box">
          <mat-icon>warning</mat-icon>
          <span>{{ error() }}</span>
        </div>
      }

      <!-- Bouton -->
      <button
        type="submit"
        class="btn-login"
        [disabled]="loading() || !username || !password"
      >
        @if (loading()) {
          <mat-spinner diameter="18" color="accent"></mat-spinner>
          <span>Authentification…</span>
        } @else {
          <mat-icon>login</mat-icon>
          <span>Connexion</span>
        }
      </button>

    </form>

    <!-- Info rôles -->
    <div class="roles-info">
      <div class="roles-title">NIVEAUX D'ACCÈS</div>
      <div class="roles-grid">
        <div class="role-item">
          <span class="role-badge admin">ADMIN</span>
          <span class="role-desc">Accès complet</span>
        </div>
        <div class="role-item">
          <span class="role-badge analyste">ANALYSTE</span>
          <span class="role-desc">Lecture + acquittement</span>
        </div>
        <div class="role-item">
          <span class="role-badge viewer">VIEWER</span>
          <span class="role-desc">Lecture seule</span>
        </div>
      </div>
    </div>

    <!-- Footer -->
    <div class="login-footer">
      UCAD / ESP — M2 GLSI 2023-2024 · Accès réservé au personnel autorisé RTS
    </div>

  </div>
</div>
  `,
  styles: [`
    .login-bg {
      min-height: 100vh;
      background: #04090f;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      overflow: hidden;
    }

    /* Grille décorative */
    .grid-overlay {
      position: absolute; inset: 0;
      background-image:
        linear-gradient(rgba(0,212,255,0.04) 1px, transparent 1px),
        linear-gradient(90deg, rgba(0,212,255,0.04) 1px, transparent 1px);
      background-size: 40px 40px;
      pointer-events: none;
    }

    /* Glow en arrière-plan */
    .login-bg::before {
      content: '';
      position: absolute;
      width: 600px; height: 600px;
      background: radial-gradient(circle, rgba(0,212,255,0.06) 0%, transparent 70%);
      top: 50%; left: 50%;
      transform: translate(-50%, -50%);
      pointer-events: none;
    }

    /* Carte */
    .login-card {
      position: relative;
      width: 420px;
      background: #081422;
      border: 1px solid #0a2540;
      border-radius: 8px;
      padding: 36px 32px 24px;
      box-shadow: 0 0 40px rgba(0,212,255,0.08), 0 20px 60px rgba(0,0,0,0.6);
    }

    /* Header */
    .login-header {
      display: flex;
      align-items: center;
      gap: 14px;
      margin-bottom: 24px;
    }
    .logo-icon {
      font-size: 2rem;
      line-height: 1;
    }
    .logo-title {
      font-size: 1.1rem;
      font-weight: 700;
      color: #00d4ff;
      letter-spacing: 1.5px;
    }
    .logo-sub {
      font-size: 0.62rem;
      color: #3a6080;
      letter-spacing: 2px;
      text-transform: uppercase;
      margin-top: 3px;
    }

    .divider {
      height: 1px;
      background: #0a2540;
      margin-bottom: 28px;
    }

    /* Formulaire */
    .login-form { display: flex; flex-direction: column; gap: 18px; }

    .field-group { display: flex; flex-direction: column; gap: 6px; }

    .field-label {
      font-size: 0.62rem;
      letter-spacing: 2px;
      color: #3a6080;
      font-weight: 700;
      font-family: 'IBM Plex Mono', monospace;
    }

    .input-wrapper {
      position: relative;
      display: flex;
      align-items: center;
    }

    .input-icon {
      position: absolute;
      left: 12px;
      color: #3a6080;
      font-size: 18px;
      width: 18px;
      height: 18px;
    }

    .input-icon-right {
      position: absolute;
      right: 12px;
      color: #3a6080;
      font-size: 18px;
      width: 18px;
      height: 18px;
      cursor: pointer;
    }
    .input-icon-right:hover { color: #00d4ff; }

    .field-input {
      width: 100%;
      background: #04090f;
      border: 1px solid #0a2540;
      border-radius: 4px;
      color: #d0e8ff;
      font-size: 0.88rem;
      padding: 12px 40px;
      outline: none;
      transition: border-color .2s;
      font-family: inherit;
    }
    .field-input:focus { border-color: #00d4ff; box-shadow: 0 0 0 2px rgba(0,212,255,0.1); }
    .field-input::placeholder { color: #2a4a6a; }

    /* Erreur */
    .error-box {
      display: flex;
      align-items: center;
      gap: 8px;
      background: rgba(255,45,85,0.1);
      border: 1px solid rgba(255,45,85,0.3);
      border-radius: 4px;
      padding: 10px 14px;
      color: #ff2d55;
      font-size: 0.82rem;
    }
    .error-box mat-icon { font-size: 16px; width: 16px; height: 16px; }

    /* Bouton */
    .btn-login {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      background: linear-gradient(135deg, #006699, #00d4ff22);
      border: 1px solid #00d4ff55;
      color: #00d4ff;
      border-radius: 4px;
      padding: 13px;
      font-size: 0.88rem;
      font-weight: 700;
      letter-spacing: 1.5px;
      cursor: pointer;
      transition: all .2s;
      font-family: inherit;
      margin-top: 4px;
    }
    .btn-login:hover:not(:disabled) {
      background: linear-gradient(135deg, #007aad, #00d4ff33);
      box-shadow: 0 0 16px rgba(0,212,255,0.2);
    }
    .btn-login:disabled { opacity: 0.5; cursor: not-allowed; }

    /* Rôles */
    .roles-info {
      margin-top: 28px;
      padding-top: 20px;
      border-top: 1px solid #0a2540;
    }
    .roles-title {
      font-size: 0.58rem;
      letter-spacing: 2px;
      color: #2a4a6a;
      font-weight: 700;
      margin-bottom: 12px;
    }
    .roles-grid { display: flex; flex-direction: column; gap: 8px; }
    .role-item { display: flex; align-items: center; gap: 10px; }
    .role-badge {
      font-size: 0.6rem;
      font-weight: 700;
      letter-spacing: 1.5px;
      padding: 3px 8px;
      border-radius: 3px;
      min-width: 76px;
      text-align: center;
    }
    .role-badge.admin    { background: rgba(255,45,85,0.15); color: #ff2d55; border: 1px solid rgba(255,45,85,0.3); }
    .role-badge.analyste { background: rgba(255,196,0,0.12); color: #ffc400; border: 1px solid rgba(255,196,0,0.25); }
    .role-badge.viewer   { background: rgba(0,230,118,0.08); color: #00e676; border: 1px solid rgba(0,230,118,0.2); }
    .role-desc { font-size: 0.72rem; color: #3a6080; }

    /* Footer */
    .login-footer {
      margin-top: 20px;
      font-size: 0.58rem;
      color: #1a3050;
      text-align: center;
      letter-spacing: 0.5px;
    }
  `]
})
export class LoginComponent {
  username = '';
  password = '';
  loading  = signal(false);
  error    = signal('');
  showPwd  = signal(false);

  constructor(private auth: AuthService, private router: Router) {
    // Redirige si déjà connecté
    if (this.auth.isLoggedIn()) {
      this.router.navigate(['/dashboard']);
    }
  }

  submit(): void {
    if (!this.username || !this.password) return;
    this.loading.set(true);
    this.error.set('');

    this.auth.login(this.username.trim(), this.password).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigate(['/dashboard']);
      },
      error: err => {
        this.loading.set(false);
        this.error.set(
          err.status === 401
            ? 'Identifiants invalides. Vérifiez votre username et mot de passe.'
            : 'Erreur de connexion. Réessayez dans quelques instants.'
        );
      }
    });
  }
}
