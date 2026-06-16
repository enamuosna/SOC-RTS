import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { environment } from '../../../../environments/environment';

interface UserDto {
  id: number;
  username: string;
  role: 'ADMIN' | 'ANALYSTE' | 'VIEWER';
  active: boolean;
  note: string;
  createdAt: string;
  lastLogin: string | null;
}

type ModalMode = 'create' | 'edit' | 'password' | 'delete' | null;

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    MatIconModule, MatButtonModule, MatProgressSpinnerModule, MatTooltipModule,
  ],
  template: `
<div class="page">

  <!-- En-tête -->
  <div class="page-header">
    <div class="page-title">
      <mat-icon class="title-icon">manage_accounts</mat-icon>
      <div>
        <div class="title-main">Gestion des utilisateurs</div>
        <div class="title-sub">{{ users().length }} compte(s) — accès ADMIN uniquement</div>
      </div>
    </div>
    <button class="btn-primary" (click)="openCreate()">
      <mat-icon>person_add</mat-icon>
      Nouvel utilisateur
    </button>
  </div>

  <!-- Tableau -->
  <div class="card">
    @if (loading()) {
      <div class="loading-row">
        <mat-spinner diameter="28"></mat-spinner>
        <span>Chargement…</span>
      </div>
    } @else {
      <table class="table">
        <thead>
          <tr>
            <th>#</th>
            <th>Identifiant</th>
            <th>Rôle</th>
            <th>Statut</th>
            <th>Note</th>
            <th>Dernier accès</th>
            <th>Créé le</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          @for (u of users(); track u.id) {
            <tr [class.row-inactive]="!u.active">
              <td class="mono text-muted">{{ u.id }}</td>
              <td>
                <div class="username-cell">
                  <mat-icon class="user-icon">person</mat-icon>
                  <span class="username-text">{{ u.username }}</span>
                  @if (u.username === 'admin') {
                    <span class="badge-system">SYSTÈME</span>
                  }
                </div>
              </td>
              <td>
                <span class="role-badge" [class]="'role-' + u.role.toLowerCase()">
                  {{ u.role }}
                </span>
              </td>
              <td>
                <span class="status-badge" [class.status-active]="u.active" [class.status-inactive]="!u.active">
                  <span class="status-dot"></span>
                  {{ u.active ? 'Actif' : 'Désactivé' }}
                </span>
              </td>
              <td class="note-cell text-muted">{{ u.note || '—' }}</td>
              <td class="mono text-muted text-sm">
                {{ u.lastLogin ? formatDate(u.lastLogin) : 'Jamais' }}
              </td>
              <td class="mono text-muted text-sm">{{ formatDate(u.createdAt) }}</td>
              <td>
                <div class="actions">
                  <!-- Modifier rôle / statut / note -->
                  <button class="icon-btn" matTooltip="Modifier" (click)="openEdit(u)">
                    <mat-icon>edit</mat-icon>
                  </button>
                  <!-- Reset mot de passe -->
                  <button class="icon-btn" matTooltip="Réinitialiser le mot de passe" (click)="openPassword(u)">
                    <mat-icon>lock_reset</mat-icon>
                  </button>
                  <!-- Supprimer -->
                  @if (u.username !== 'admin') {
                    <button class="icon-btn icon-btn-danger" matTooltip="Supprimer" (click)="openDelete(u)">
                      <mat-icon>delete</mat-icon>
                    </button>
                  }
                </div>
              </td>
            </tr>
          }
        </tbody>
      </table>
    }
  </div>

  <!-- ══ MODALS ══════════════════════════════════════════════════════════ -->

  @if (modalMode()) {
    <div class="modal-backdrop" (click)="closeModal()">
      <div class="modal-card" (click)="$event.stopPropagation()">

        <!-- ── CRÉER ─────────────────────────────────────────────────── -->
        @if (modalMode() === 'create') {
          <div class="modal-header">
            <mat-icon>person_add</mat-icon>
            <span>Créer un utilisateur</span>
          </div>
          <div class="modal-body">
            <div class="field-group">
              <label class="field-label">IDENTIFIANT</label>
              <input class="field-input" [(ngModel)]="form.username"
                     placeholder="ex: soc_agent1" autocomplete="off"/>
            </div>
            <div class="field-group">
              <label class="field-label">MOT DE PASSE</label>
              <input class="field-input" type="password" [(ngModel)]="form.password"
                     placeholder="8 caractères minimum"/>
            </div>
            <div class="field-group">
              <label class="field-label">RÔLE</label>
              <select class="field-input" [(ngModel)]="form.role">
                <option value="VIEWER">VIEWER — Lecture seule</option>
                <option value="ANALYSTE">ANALYSTE — Lecture + acquittement</option>
                <option value="ADMIN">ADMIN — Accès complet</option>
              </select>
            </div>
            <div class="field-group">
              <label class="field-label">NOTE (optionnel)</label>
              <input class="field-input" [(ngModel)]="form.note" placeholder="ex: Analyste équipe nuit"/>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn-ghost" (click)="closeModal()">Annuler</button>
            <button class="btn-primary" [disabled]="saving()" (click)="submitCreate()">
              @if (saving()) { <mat-spinner diameter="16"></mat-spinner> }
              Créer
            </button>
          </div>
        }

        <!-- ── ÉDITER ─────────────────────────────────────────────────── -->
        @if (modalMode() === 'edit') {
          <div class="modal-header">
            <mat-icon>edit</mat-icon>
            <span>Modifier — <b class="text-cyan">{{ selectedUser()?.username }}</b></span>
          </div>
          <div class="modal-body">
            <div class="field-group">
              <label class="field-label">RÔLE</label>
              <select class="field-input" [(ngModel)]="form.role"
                      [disabled]="selectedUser()?.username === 'admin'">
                <option value="VIEWER">VIEWER — Lecture seule</option>
                <option value="ANALYSTE">ANALYSTE — Lecture + acquittement</option>
                <option value="ADMIN">ADMIN — Accès complet</option>
              </select>
            </div>
            <div class="field-group">
              <label class="field-label">STATUT</label>
              <div class="toggle-row">
                <input type="checkbox" class="toggle" [(ngModel)]="form.active"
                       [disabled]="selectedUser()?.username === 'admin'" id="toggle-active"/>
                <label for="toggle-active" class="toggle-label">
                  {{ form.active ? 'Actif' : 'Désactivé' }}
                </label>
              </div>
            </div>
            <div class="field-group">
              <label class="field-label">NOTE</label>
              <input class="field-input" [(ngModel)]="form.note" placeholder="Note optionnelle"/>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn-ghost" (click)="closeModal()">Annuler</button>
            <button class="btn-primary" [disabled]="saving()" (click)="submitEdit()">
              @if (saving()) { <mat-spinner diameter="16"></mat-spinner> }
              Enregistrer
            </button>
          </div>
        }

        <!-- ── RESET MOT DE PASSE ─────────────────────────────────────── -->
        @if (modalMode() === 'password') {
          <div class="modal-header">
            <mat-icon>lock_reset</mat-icon>
            <span>Réinitialiser — <b class="text-cyan">{{ selectedUser()?.username }}</b></span>
          </div>
          <div class="modal-body">
            <div class="info-box">
              <mat-icon>info</mat-icon>
              Le nouveau mot de passe sera immédiatement actif. L'utilisateur devra se reconnecter.
            </div>
            <div class="field-group">
              <label class="field-label">NOUVEAU MOT DE PASSE</label>
              <input class="field-input" type="password" [(ngModel)]="form.password"
                     placeholder="8 caractères minimum"/>
            </div>
            <div class="field-group">
              <label class="field-label">CONFIRMER</label>
              <input class="field-input" type="password" [(ngModel)]="form.confirmPassword"
                     placeholder="Répéter le mot de passe"/>
            </div>
            @if (form.password && form.confirmPassword && form.password !== form.confirmPassword) {
              <div class="error-inline">Les mots de passe ne correspondent pas</div>
            }
          </div>
          <div class="modal-footer">
            <button class="btn-ghost" (click)="closeModal()">Annuler</button>
            <button class="btn-warning" [disabled]="saving() || form.password !== form.confirmPassword"
                    (click)="submitPassword()">
              @if (saving()) { <mat-spinner diameter="16"></mat-spinner> }
              Réinitialiser
            </button>
          </div>
        }

        <!-- ── SUPPRIMER ──────────────────────────────────────────────── -->
        @if (modalMode() === 'delete') {
          <div class="modal-header danger">
            <mat-icon>delete_forever</mat-icon>
            <span>Supprimer l'utilisateur</span>
          </div>
          <div class="modal-body">
            <div class="confirm-text">
              Êtes-vous sûr de vouloir supprimer le compte
              <b class="text-cyan">{{ selectedUser()?.username }}</b> ?
              <br><br>
              Cette action est <b class="text-red">irréversible</b>.
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn-ghost" (click)="closeModal()">Annuler</button>
            <button class="btn-danger" [disabled]="saving()" (click)="submitDelete()">
              @if (saving()) { <mat-spinner diameter="16"></mat-spinner> }
              Supprimer définitivement
            </button>
          </div>
        }

        <!-- Message d'erreur global modal -->
        @if (modalError()) {
          <div class="modal-error">
            <mat-icon>error</mat-icon>
            {{ modalError() }}
          </div>
        }

      </div>
    </div>
  }

  <!-- Toast de succès -->
  @if (toast()) {
    <div class="toast">
      <mat-icon>check_circle</mat-icon>
      {{ toast() }}
    </div>
  }

</div>
  `,
  styles: [`
    .page         { display: flex; flex-direction: column; gap: 20px; }
    .page-header  { display: flex; align-items: center; justify-content: space-between; }
    .page-title   { display: flex; align-items: center; gap: 12px; }
    .title-icon   { font-size: 28px; width: 28px; height: 28px; color: var(--cyan); }
    .title-main   { font-size: 1.1rem; font-weight: 700; color: var(--white); }
    .title-sub    { font-size: 0.72rem; color: #3a6080; letter-spacing: 1px; }

    /* Carte tableau */
    .card         { background: var(--panel); border: 1px solid var(--border); border-radius: 6px; overflow: hidden; }

    .loading-row  { display: flex; align-items: center; gap: 12px; padding: 32px; color: var(--text); }

    /* Table */
    .table        { width: 100%; border-collapse: collapse; }
    .table th     { padding: 10px 14px; text-align: left; font-size: 0.62rem; font-weight: 700; letter-spacing: 1.5px; color: var(--cyan); text-transform: uppercase; background: rgba(0,212,255,0.05); border-bottom: 1px solid var(--border); }
    .table td     { padding: 11px 14px; font-size: 0.82rem; color: var(--text); border-bottom: 1px solid rgba(10,37,64,0.5); vertical-align: middle; }
    .table tr:hover td { background: rgba(0,212,255,0.03); }
    .row-inactive td  { opacity: 0.5; }

    /* Cellules */
    .username-cell  { display: flex; align-items: center; gap: 8px; }
    .user-icon      { font-size: 16px; width: 16px; height: 16px; color: #3a6080; }
    .username-text  { font-weight: 600; color: var(--white); font-family: var(--font-mono); font-size: 0.82rem; }
    .badge-system   { font-size: 0.52rem; background: rgba(139,92,246,0.15); color: #8b5cf6; border: 1px solid rgba(139,92,246,0.3); border-radius: 2px; padding: 1px 5px; letter-spacing: 1px; }
    .note-cell      { max-width: 180px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .text-sm        { font-size: 0.72rem !important; }

    /* Badges rôle */
    .role-badge     { font-size: 0.6rem; font-weight: 700; letter-spacing: 1.5px; padding: 3px 8px; border-radius: 3px; }
    .role-admin     { background: rgba(255,45,85,0.15); color: #ff2d55; border: 1px solid rgba(255,45,85,0.3); }
    .role-analyste  { background: rgba(255,196,0,0.12); color: #ffc400; border: 1px solid rgba(255,196,0,0.25); }
    .role-viewer    { background: rgba(0,230,118,0.08); color: #00e676; border: 1px solid rgba(0,230,118,0.2); }

    /* Badge statut */
    .status-badge   { display: inline-flex; align-items: center; gap: 5px; font-size: 0.72rem; }
    .status-dot     { width: 6px; height: 6px; border-radius: 50%; }
    .status-active  .status-dot { background: var(--green); box-shadow: 0 0 4px var(--green); }
    .status-inactive .status-dot{ background: #3a6080; }
    .status-active  { color: var(--green); }
    .status-inactive{ color: #3a6080; }

    /* Actions */
    .actions        { display: flex; gap: 4px; }
    .icon-btn       { background: transparent; border: 1px solid var(--border); border-radius: 4px; padding: 5px; cursor: pointer; color: #3a6080; display: flex; align-items: center; transition: all .15s; }
    .icon-btn mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .icon-btn:hover { border-color: var(--cyan); color: var(--cyan); background: rgba(0,212,255,0.06); }
    .icon-btn-danger:hover { border-color: var(--red); color: var(--red); background: rgba(255,45,85,0.06); }

    /* Boutons */
    .btn-primary  { display: inline-flex; align-items: center; gap: 6px; background: rgba(0,212,255,0.1); border: 1px solid rgba(0,212,255,0.3); color: var(--cyan); border-radius: 4px; padding: 8px 16px; font-size: 0.82rem; font-weight: 700; cursor: pointer; letter-spacing: 0.5px; transition: all .15s; font-family: inherit; }
    .btn-primary:hover:not(:disabled) { background: rgba(0,212,255,0.18); }
    .btn-ghost    { display: inline-flex; align-items: center; gap: 6px; background: transparent; border: 1px solid var(--border); color: var(--text); border-radius: 4px; padding: 8px 16px; font-size: 0.82rem; cursor: pointer; font-family: inherit; }
    .btn-ghost:hover { border-color: var(--text); }
    .btn-warning  { display: inline-flex; align-items: center; gap: 6px; background: rgba(255,196,0,0.1); border: 1px solid rgba(255,196,0,0.3); color: #ffc400; border-radius: 4px; padding: 8px 16px; font-size: 0.82rem; font-weight: 700; cursor: pointer; font-family: inherit; }
    .btn-danger   { display: inline-flex; align-items: center; gap: 6px; background: rgba(255,45,85,0.12); border: 1px solid rgba(255,45,85,0.35); color: var(--red); border-radius: 4px; padding: 8px 16px; font-size: 0.82rem; font-weight: 700; cursor: pointer; font-family: inherit; }
    button:disabled { opacity: 0.5; cursor: not-allowed; }

    /* Modal */
    .modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.7); z-index: 1000; display: flex; align-items: center; justify-content: center; backdrop-filter: blur(2px); }
    .modal-card     { background: #081422; border: 1px solid #0a2540; border-radius: 8px; width: 440px; max-width: 95vw; box-shadow: 0 20px 60px rgba(0,0,0,0.7); overflow: hidden; }
    .modal-header   { display: flex; align-items: center; gap: 10px; padding: 18px 22px; background: rgba(0,212,255,0.05); border-bottom: 1px solid var(--border); font-size: 0.95rem; font-weight: 700; color: var(--white); }
    .modal-header mat-icon { color: var(--cyan); }
    .modal-header.danger mat-icon { color: var(--red); }
    .modal-body     { padding: 22px; display: flex; flex-direction: column; gap: 16px; }
    .modal-footer   { display: flex; justify-content: flex-end; gap: 10px; padding: 16px 22px; border-top: 1px solid var(--border); }
    .modal-error    { margin: 0 22px 16px; padding: 10px 14px; background: rgba(255,45,85,0.1); border: 1px solid rgba(255,45,85,0.3); border-radius: 4px; color: var(--red); font-size: 0.8rem; display: flex; align-items: center; gap: 8px; }
    .modal-error mat-icon { font-size: 16px; width: 16px; height: 16px; }

    /* Champs formulaire modal */
    .field-group    { display: flex; flex-direction: column; gap: 6px; }
    .field-label    { font-size: 0.6rem; letter-spacing: 2px; color: #3a6080; font-weight: 700; }
    .field-input    { background: #04090f; border: 1px solid var(--border); border-radius: 4px; color: var(--white); padding: 10px 12px; font-size: 0.85rem; outline: none; transition: border-color .2s; font-family: inherit; width: 100%; }
    .field-input:focus { border-color: var(--cyan); }
    select.field-input option { background: #081422; }
    .field-input:disabled { opacity: 0.5; cursor: not-allowed; }

    /* Toggle */
    .toggle-row    { display: flex; align-items: center; gap: 10px; }
    .toggle        { width: 16px; height: 16px; accent-color: var(--cyan); cursor: pointer; }
    .toggle-label  { font-size: 0.85rem; color: var(--text); cursor: pointer; }

    /* Autres */
    .info-box      { display: flex; align-items: flex-start; gap: 8px; background: rgba(0,212,255,0.05); border: 1px solid rgba(0,212,255,0.15); border-radius: 4px; padding: 12px; color: var(--text); font-size: 0.78rem; line-height: 1.5; }
    .info-box mat-icon { font-size: 16px; width: 16px; height: 16px; color: var(--cyan); flex-shrink: 0; margin-top: 1px; }
    .confirm-text  { font-size: 0.88rem; color: var(--text); line-height: 1.6; }
    .error-inline  { color: var(--red); font-size: 0.75rem; }

    /* Toast */
    .toast { position: fixed; bottom: 24px; right: 24px; background: rgba(0,230,118,0.12); border: 1px solid rgba(0,230,118,0.35); color: var(--green); border-radius: 6px; padding: 12px 18px; font-size: 0.85rem; display: flex; align-items: center; gap: 8px; z-index: 2000; box-shadow: 0 4px 20px rgba(0,0,0,0.4); animation: slideIn .2s ease; }
    @keyframes slideIn { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
    .toast mat-icon { font-size: 18px; width: 18px; height: 18px; }

    .text-cyan  { color: var(--cyan); }
    .text-red   { color: var(--red); }
    .text-muted { color: #3a6080; }
    .mono       { font-family: var(--font-mono); }
  `]
})
export class UsersComponent implements OnInit {

  private api = environment.apiUrl;

  users    = signal<UserDto[]>([]);
  loading  = signal(true);
  saving   = signal(false);
  modalMode    = signal<ModalMode>(null);
  selectedUser = signal<UserDto | null>(null);
  modalError   = signal('');
  toast        = signal('');

  form = { username: '', password: '', confirmPassword: '', role: 'VIEWER', active: true, note: '' };

  constructor(private http: HttpClient) {}

  ngOnInit() { this.load(); }

  load() {
    this.loading.set(true);
    this.http.get<UserDto[]>(`${this.api}/users`).subscribe({
      next : u  => { this.users.set(u); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  // ── Ouverture des modals ─────────────────────────────────────────────────
  openCreate() {
    this.form = { username: '', password: '', confirmPassword: '', role: 'VIEWER', active: true, note: '' };
    this.modalError.set('');
    this.modalMode.set('create');
  }

  openEdit(u: UserDto) {
    this.selectedUser.set(u);
    this.form = { ...this.form, role: u.role, active: u.active, note: u.note || '' };
    this.modalError.set('');
    this.modalMode.set('edit');
  }

  openPassword(u: UserDto) {
    this.selectedUser.set(u);
    this.form = { ...this.form, password: '', confirmPassword: '' };
    this.modalError.set('');
    this.modalMode.set('password');
  }

  openDelete(u: UserDto) {
    this.selectedUser.set(u);
    this.modalError.set('');
    this.modalMode.set('delete');
  }

  closeModal() { this.modalMode.set(null); this.selectedUser.set(null); }

  // ── Soumissions ──────────────────────────────────────────────────────────
  submitCreate() {
    this.saving.set(true); this.modalError.set('');
    this.http.post<UserDto>(`${this.api}/users`, {
      username: this.form.username,
      password: this.form.password,
      role    : this.form.role,
      note    : this.form.note,
    }).subscribe({
      next : u  => { this.users.update(l => [...l, u]); this.saving.set(false); this.closeModal(); this.showToast(`Utilisateur "${u.username}" créé`); },
      error: e  => { this.saving.set(false); this.modalError.set(e.error?.error ?? 'Erreur lors de la création'); },
    });
  }

  submitEdit() {
    const id = this.selectedUser()!.id;
    this.saving.set(true); this.modalError.set('');
    this.http.patch<UserDto>(`${this.api}/users/${id}`, {
      role  : this.form.role,
      active: this.form.active,
      note  : this.form.note,
    }).subscribe({
      next : u  => { this.users.update(l => l.map(x => x.id === id ? u : x)); this.saving.set(false); this.closeModal(); this.showToast(`"${u.username}" mis à jour`); },
      error: e  => { this.saving.set(false); this.modalError.set(e.error?.error ?? 'Erreur lors de la mise à jour'); },
    });
  }

  submitPassword() {
    const id = this.selectedUser()!.id;
    this.saving.set(true); this.modalError.set('');
    this.http.post(`${this.api}/users/${id}/reset-password`, { newPassword: this.form.password })
      .subscribe({
        next : () => { this.saving.set(false); this.closeModal(); this.showToast('Mot de passe réinitialisé'); },
        error: e  => { this.saving.set(false); this.modalError.set(e.error?.error ?? 'Erreur lors de la réinitialisation'); },
      });
  }

  submitDelete() {
    const id = this.selectedUser()!.id;
    const name = this.selectedUser()!.username;
    this.saving.set(true); this.modalError.set('');
    this.http.delete(`${this.api}/users/${id}`).subscribe({
      next : () => { this.users.update(l => l.filter(x => x.id !== id)); this.saving.set(false); this.closeModal(); this.showToast(`"${name}" supprimé`); },
      error: e  => { this.saving.set(false); this.modalError.set(e.error?.error ?? 'Erreur lors de la suppression'); },
    });
  }

  // ── Helpers ──────────────────────────────────────────────────────────────
  formatDate(d: string): string {
    if (!d) return '—';
    const dt = new Date(d);
    return dt.toLocaleDateString('fr-FR', { day:'2-digit', month:'2-digit', year:'numeric' })
      + ' ' + dt.toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit' });
  }

  showToast(msg: string) {
    this.toast.set(msg);
    setTimeout(() => this.toast.set(''), 3000);
  }
}
