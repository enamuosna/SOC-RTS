"""
make_figures.py — Génère les figures d'évaluation pour le mémoire (PNG 150 dpi).

Réutilise le modèle entraîné (model.pkl) et le jeu de test DÉTERMINISTE
(train.build_dataset, seed=42) afin que les figures correspondent exactement
au rapport d'évaluation (training_report.json).

Produit dans <MODEL_DIR>/figures/ :
  • roc_curve.png            — courbe ROC + AUC
  • pr_curve.png             — courbe précision-rappel + AP
  • confusion_matrix.png     — matrice de confusion au seuil CRITIQUE
  • feature_importance.png   — poids du méta-classifieur
  • score_distribution.png   — distribution de P(attaque) normal vs attaque
"""
import os
import numpy as np
import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from sklearn.metrics import (roc_curve, auc, precision_recall_curve,
                             average_precision_score, confusion_matrix)

import features as F
import train

MODEL_PATH = os.environ.get("MODEL_PATH", "/app/model/model.pkl")
OUT_DIR    = os.path.join(os.path.dirname(MODEL_PATH), "figures")
os.makedirs(OUT_DIR, exist_ok=True)

# Palette cohérente avec le dashboard SOC
CYAN, RED, YELLOW, GREEN, GREY = "#0086b3", "#d11e32", "#e08c00", "#1f9d57", "#3a6080"
plt.rcParams.update({
    "figure.dpi": 150, "savefig.dpi": 150, "font.size": 11,
    "axes.grid": True, "grid.alpha": 0.25, "axes.spines.top": False,
    "axes.spines.right": False, "figure.autolayout": True,
})


def compute_p_attack(records, b):
    """Probabilité d'attaque pour une liste d'événements, via le bundle chargé."""
    X  = np.array([F.make_features(r, b["pair_counts"], b["hour_port_counts"],
                                   b["max_pair"], b["max_hp"]) for r in records], dtype=float)
    Xs = b["scaler"].transform(X)
    s_if  = -b["iforest"].score_samples(Xs)
    s_lof = -b["lof"].score_samples(Xs)
    z_if  = (s_if  - b["if_mu"])  / b["if_sd"]
    z_lof = (s_lof - b["lof_mu"]) / b["lof_sd"]
    M = np.array([F.make_meta_features(r, z_if[i], z_lof[i], b["pair_counts"])
                  for i, r in enumerate(records)], dtype=float)
    return b["meta"].predict_proba(M)[:, 1]


def main():
    b = joblib.load(MODEL_PATH)
    ds = train.build_dataset()
    records = ds["normal_test"] + ds["attack_test"]
    y = np.array([0] * len(ds["normal_test"]) + [1] * len(ds["attack_test"]))
    p = compute_p_attack(records, b)
    crit = b["critical_threshold"] / 100.0

    # ── 1. Courbe ROC ─────────────────────────────────────────────────────
    fpr, tpr, _ = roc_curve(y, p)
    roc_auc = auc(fpr, tpr)
    fig, ax = plt.subplots(figsize=(6, 5))
    ax.plot(fpr, tpr, color=CYAN, lw=2.2, label=f"IForest+LOF+LogReg (AUC = {roc_auc:.4f})")
    ax.plot([0, 1], [0, 1], "--", color=GREY, lw=1, label="Aléatoire (AUC = 0.5)")
    ax.set_xlabel("Taux de faux positifs (FPR)")
    ax.set_ylabel("Taux de vrais positifs (rappel)")
    ax.set_title("Courbe ROC — détection d'attaques IT/OT")
    ax.legend(loc="lower right", frameon=False)
    ax.set_xlim(-0.02, 1), ax.set_ylim(0, 1.02)
    fig.savefig(os.path.join(OUT_DIR, "roc_curve.png")); plt.close(fig)

    # ── 2. Courbe précision-rappel ────────────────────────────────────────
    prec, rec, _ = precision_recall_curve(y, p)
    ap = average_precision_score(y, p)
    baseline = y.mean()
    fig, ax = plt.subplots(figsize=(6, 5))
    ax.plot(rec, prec, color=RED, lw=2.2, label=f"Modèle (AP = {ap:.4f})")
    ax.axhline(baseline, ls="--", color=GREY, lw=1, label=f"Hasard (= {baseline:.2f})")
    ax.set_xlabel("Rappel"); ax.set_ylabel("Précision")
    ax.set_title("Courbe précision-rappel")
    ax.legend(loc="lower left", frameon=False)
    ax.set_xlim(0, 1.02), ax.set_ylim(0, 1.05)
    fig.savefig(os.path.join(OUT_DIR, "pr_curve.png")); plt.close(fig)

    # ── 3. Matrice de confusion (seuil CRITIQUE) ──────────────────────────
    yp = (p >= crit).astype(int)
    cm = confusion_matrix(y, yp, labels=[0, 1])
    fig, ax = plt.subplots(figsize=(5.2, 4.6))
    im = ax.imshow(cm, cmap="Blues")
    labels = ["Normal", "Attaque"]
    ax.set_xticks([0, 1], labels=labels); ax.set_yticks([0, 1], labels=labels)
    ax.set_xlabel("Prédiction"); ax.set_ylabel("Vérité terrain")
    ax.set_title(f"Matrice de confusion — seuil CRITIQUE ({crit:.2f})")
    total = cm.sum()
    for i in range(2):
        for j in range(2):
            v = cm[i, j]
            ax.text(j, i, f"{v}\n({v/total*100:.1f}%)", ha="center", va="center",
                    fontsize=13, fontweight="bold",
                    color="white" if v > cm.max() * 0.5 else "#0a2540")
    ax.grid(False)
    fig.colorbar(im, fraction=0.046, pad=0.04)
    fig.savefig(os.path.join(OUT_DIR, "confusion_matrix.png")); plt.close(fig)

    # ── 4. Importance des features (poids méta-classifieur) ───────────────
    names = b["meta_feature_names"]
    coefs = b["meta"].coef_[0]
    order = np.argsort(coefs)
    names_s = [names[i] for i in order]
    coefs_s = coefs[order]
    colors = [GREEN if c > 0 else RED for c in coefs_s]
    fig, ax = plt.subplots(figsize=(7, 4.6))
    ax.barh(range(len(coefs_s)), coefs_s, color=colors)
    ax.set_yticks(range(len(coefs_s)), labels=names_s)
    ax.axvline(0, color="#0a2540", lw=0.8)
    ax.set_xlabel("Poids logistique (→ probabilité d'attaque)")
    ax.set_title("Importance des variables du méta-classifieur")
    for i, c in enumerate(coefs_s):
        ax.text(c + (0.03 if c >= 0 else -0.03), i, f"{c:+.2f}",
                va="center", ha="left" if c >= 0 else "right", fontsize=9)
    ax.margins(x=0.15)
    fig.savefig(os.path.join(OUT_DIR, "feature_importance.png")); plt.close(fig)

    # ── 5. Distribution des probabilités (normal vs attaque) ──────────────
    fig, ax = plt.subplots(figsize=(7, 4.6))
    bins = np.linspace(0, 1, 26)
    ax.hist(p[y == 0] * 1.0, bins=bins, color=GREEN, alpha=0.7, label="Normal", log=True)
    ax.hist(p[y == 1] * 1.0, bins=bins, color=RED, alpha=0.7, label="Attaque", log=True)
    ax.axvline(crit, color=YELLOW, ls="--", lw=1.6, label=f"Seuil CRITIQUE ({crit:.2f})")
    ax.set_xlabel("Probabilité d'attaque prédite"); ax.set_ylabel("Nombre d'événements (log)")
    ax.set_title("Séparation des classes par P(attaque)")
    ax.legend(frameon=False)
    fig.savefig(os.path.join(OUT_DIR, "score_distribution.png")); plt.close(fig)

    print(f"✓ 5 figures générées dans {OUT_DIR}")
    print(f"  ROC-AUC={roc_auc:.4f}  AP={ap:.4f}  CM={cm.tolist()}")


if __name__ == "__main__":
    main()
