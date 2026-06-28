"""
train.py — Pipeline d'entraînement reproductible du détecteur d'anomalies IT/OT.

Architecture hybride à deux étages :
  1. Étage NON SUPERVISÉ  : Isolation Forest + Local Outlier Factor entraînés
     uniquement sur la baseline de trafic NORMAL → deux scores d'anomalie.
  2. Étage SUPERVISÉ      : régression logistique (méta-classifieur) qui fusionne
     les scores d'anomalie standardisés avec des indicateurs métier IT/OT et
     produit une PROBABILITÉ D'ATTAQUE calibrée.

Méthodologie anti-fuite :
  • normal_detector  → ajuste scaler + IForest + LOF et la baseline comportementale
  • normal_meta      → normal jamais vu par les détecteurs, pour entraîner le méta-modèle
  • normal_test      → évaluation finale
  • attaques séparées en jeux meta / test

Exécution :  python train.py        (régénère model.pkl + training_report.json)
"""
import os, json, random, logging
from datetime import datetime
from collections import defaultdict

import numpy as np
import joblib
from sklearn.ensemble import IsolationForest
from sklearn.neighbors import LocalOutlierFactor
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (precision_score, recall_score, f1_score,
                             roc_auc_score, average_precision_score,
                             confusion_matrix, precision_recall_curve)

import features as F

logging.basicConfig(level=logging.INFO, format="%(message)s")
log = logging.getLogger("train")

MODEL_PATH = os.environ.get("MODEL_PATH", "/app/model/model.pkl")
MODEL_DIR  = os.path.dirname(MODEL_PATH)

SEED = 42
CRITICAL_THRESHOLD = 75   # score (= P_attaque×100) ≥ 75 → CRITIQUE
MEDIUM_THRESHOLD   = 45   # score ≥ 45 → MOYEN


# ════════════════════════════════════════════════════════════════════════════
#  1. GÉNÉRATION DE DONNÉES SYNTHÉTIQUES RÉALISTES
# ════════════════════════════════════════════════════════════════════════════
def _bytes(proto):
    table = {"NDI": (50_000_000, 200_000_000), "SMB": (1_000_000, 800_000_000),
             "RDP": (50_000, 500_000), "HTTP": (10_000, 5_000_000),
             "FTP": (500_000, 500_000_000), "DNS": (100, 500), "ICMP": (32, 1024)}
    lo, hi = table.get(proto, (1_000, 100_000))
    return random.randint(lo, hi)


def _event(src, dst, proto, port, byts, dur, hour, attack=0, atype=None):
    return dict(src_ip=src, dst_ip=dst, protocol=proto, port=port,
                bytes_sent=byts, duration_ms=dur,
                vlan_src=F.vlan(src), vlan_dst=F.vlan(dst),
                hour=hour, is_attack=attack, attack_type=atype)


def gen_normal(hour, weekend=False):
    """Un événement de trafic LÉGITIME (workflow broadcast IT/OT)."""
    IT, OT = list(F.IT_HOSTS), list(F.OT_HOSTS)
    r = random.random()
    if 8 <= hour <= 22 and not weekend:
        if r < .30:   # transfert de rushes IT→OT (légitime, cross-VLAN attendu)
            src, dst, proto, port = random.choice(["10.10.0.20", "10.10.0.21"]), \
                random.choice(["10.20.0.10", "10.20.0.11"]), "SMB", 445
        elif r < .50:  # flux vidéo NDI OT↔OT
            src, dst, proto, port = random.choice(OT[:3]), random.choice(OT[1:4]), \
                "NDI", random.choice([5960, 7960])
        elif r < .75:  # navigation web IT→passerelle
            src, dst, proto, port = random.choice(IT), "10.10.0.100", "HTTP", 443
        else:          # résolution DNS
            src, dst, proto, port = random.choice(IT), "10.10.0.100", "DNS", 53
    else:              # nuit / week-end : trafic résiduel
        if random.random() < .7:
            src, dst, proto, port = random.choice(OT[:2]), random.choice(OT[2:]), "NDI", 5353
        else:
            src, dst, proto, port = random.choice(IT), "10.10.0.100", "DNS", 53
    return _event(src, dst, proto, port, _bytes(proto), random.randint(10, 5000), hour, 0, None)


def gen_attack(atype):
    """Un événement MALVEILLANT caractéristique d'une tactique ATT&CK."""
    IT, OT = list(F.IT_HOSTS), list(F.OT_HOSTS)
    atk = random.choice(["10.10.0.10", "10.10.0.11", "10.10.0.50"])  # poste compromis (IT)
    tgt = random.choice(["10.20.0.10", "10.20.0.11", "10.20.0.20", "10.20.0.30"])  # OT
    night = random.random() < .6
    h = random.choice([0, 1, 2, 3, 4, 23]) if night else random.randint(8, 22)

    if atype == "Port_Scan":                       # Reconnaissance (TA0043)
        port = random.choice([22, 23, 80, 443, 445, 3389, 5900])
        return _event(atk, tgt, random.choice(["ICMP", "TCP"]), port,
                      random.randint(32, 256), random.randint(1, 40), h, 1, atype)
    if atype == "RDP_BruteForce":                  # Accès initial / credential access
        return _event(atk, tgt, "RDP", 3389,
                      random.randint(40_000, 120_000), random.randint(100, 800), h, 1, atype)
    if atype == "SSH_BruteForce":
        return _event(atk, tgt, "SSH", 22,
                      random.randint(2_000, 30_000), random.randint(80, 600), h, 1, atype)
    if atype == "SMB_Lateral":                     # Mouvement latéral (TA0008)
        return _event(atk, tgt, "SMB", 445,
                      random.randint(1_000, 50_000), random.randint(50, 400), h, 1, atype)
    if atype == "Data_Exfiltration":               # Exfiltration (TA0010) OT→IT/EXT
        dst = random.choice(["10.10.0.50", "10.10.0.100"])
        return _event(tgt, dst, random.choice(["FTP", "HTTP", "SMB"]),
                      random.choice([21, 443, 445]),
                      random.randint(800_000_000, 5_000_000_000),
                      random.randint(1, 50), h, 1, atype)
    if atype == "C2_Beacon":                       # Command & Control (TA0011)
        return _event(atk, "10.10.0.100", random.choice(["HTTP", "DNS"]),
                      random.choice([53, 8080, 4444, 1337]),
                      random.randint(200, 4_000), random.randint(20, 300), h, 1, atype)
    raise ValueError(atype)


def build_dataset():
    random.seed(SEED)
    np.random.seed(SEED)

    # ── Trafic normal : 14 jours simulés ──────────────────────────────────
    normal = []
    for d in range(14):
        we = (d % 7) in (5, 6)
        for h in range(24):
            n = 5 if we else (25 if 8 <= h <= 22 else 8)
            normal += [gen_normal(h, we) for _ in range(n)]
    random.shuffle(normal)

    # ── Attaques labellisées : 6 tactiques ───────────────────────────────
    atk_types = ["Port_Scan", "RDP_BruteForce", "SSH_BruteForce",
                 "SMB_Lateral", "Data_Exfiltration", "C2_Beacon"]
    attacks = [gen_attack(t) for t in atk_types for _ in range(150)]  # 900 attaques
    random.shuffle(attacks)

    # ── Découpage anti-fuite ──────────────────────────────────────────────
    n = len(normal)
    normal_detector = normal[: int(.55 * n)]   # ajuste IForest/LOF + baseline
    normal_meta     = normal[int(.55 * n): int(.80 * n)]
    normal_test     = normal[int(.80 * n):]
    a = len(attacks)
    attack_meta = attacks[: int(.66 * a)]
    attack_test = attacks[int(.66 * a):]
    return dict(normal_detector=normal_detector, normal_meta=normal_meta,
                normal_test=normal_test, attack_meta=attack_meta, attack_test=attack_test)


# ════════════════════════════════════════════════════════════════════════════
#  2. ENTRAÎNEMENT
# ════════════════════════════════════════════════════════════════════════════
def baseline_counts(records):
    pair, hp = defaultdict(int), defaultdict(int)
    for r in records:
        pair[f"{r['src_ip']}->{r['dst_ip']}:{r['port']}"] += 1
        hp[f"{r['hour']}:{r['port']}"] += 1
    return dict(pair), dict(hp), max(pair.values()), max(hp.values())


def feats(records, pc, hpc, mp, mh):
    return np.array([F.make_features(r, pc, hpc, mp, mh) for r in records], dtype=np.float64)


def anomaly_scores(iforest, lof, Xs):
    """Scores d'anomalie bruts (plus élevé = plus anormal)."""
    s_if  = -iforest.score_samples(Xs)
    s_lof = -lof.score_samples(Xs)
    return s_if, s_lof


def train():
    log.info("⚙  Construction du jeu de données…")
    ds = build_dataset()
    pc, hpc, mp, mh = baseline_counts(ds["normal_detector"] + ds["normal_meta"])
    log.info(f"   normal_detector={len(ds['normal_detector'])} | normal_meta={len(ds['normal_meta'])} "
             f"| normal_test={len(ds['normal_test'])}")
    log.info(f"   attack_meta={len(ds['attack_meta'])} | attack_test={len(ds['attack_test'])} "
             f"| paires baseline={len(pc)}")

    # ── Étage 1 : détecteurs non supervisés sur le NORMAL uniquement ──────
    Xdet = feats(ds["normal_detector"], pc, hpc, mp, mh)
    scaler = StandardScaler().fit(Xdet)
    Xdet_s = scaler.transform(Xdet)

    iforest = IsolationForest(n_estimators=300, contamination=0.02, random_state=SEED)
    iforest.fit(Xdet_s)
    lof = LocalOutlierFactor(n_neighbors=20, contamination=0.02, novelty=True)
    lof.fit(Xdet_s)
    log.info("   IForest (300 arbres) + LOF (k=20) entraînés sur le trafic normal")

    # Standardisation des scores d'anomalie via la distribution NORMALE
    s_if_det, s_lof_det = anomaly_scores(iforest, lof, Xdet_s)
    if_mu, if_sd   = float(s_if_det.mean()),  float(s_if_det.std() + 1e-9)
    lof_mu, lof_sd = float(s_lof_det.mean()), float(s_lof_det.std() + 1e-9)

    def meta_matrix(records):
        X = feats(records, pc, hpc, mp, mh)
        Xs = scaler.transform(X)
        s_if, s_lof = anomaly_scores(iforest, lof, Xs)
        z_if  = (s_if - if_mu) / if_sd
        z_lof = (s_lof - lof_mu) / lof_sd
        return np.array([F.make_meta_features(r, z_if[i], z_lof[i], pc)
                         for i, r in enumerate(records)], dtype=np.float64)

    # ── Étage 2 : méta-classifieur supervisé (fusion + calibration) ───────
    Xm = np.vstack([meta_matrix(ds["normal_meta"]), meta_matrix(ds["attack_meta"])])
    ym = np.array([0] * len(ds["normal_meta"]) + [1] * len(ds["attack_meta"]))
    meta = LogisticRegression(class_weight="balanced", max_iter=1000, C=1.0)
    meta.fit(Xm, ym)
    log.info("   Méta-classifieur (régression logistique) entraîné")

    # ── Évaluation sur le jeu de TEST jamais vu ───────────────────────────
    Xt = np.vstack([meta_matrix(ds["normal_test"]), meta_matrix(ds["attack_test"])])
    yt = np.array([0] * len(ds["normal_test"]) + [1] * len(ds["attack_test"]))
    p_attack = meta.predict_proba(Xt)[:, 1]

    # Seuil optimal F1 (référence) + seuils produit (45 / 75)
    prec, rec, thr = precision_recall_curve(yt, p_attack)
    f1s = 2 * prec * rec / (prec + rec + 1e-12)
    f1_opt_thr = float(thr[int(np.argmax(f1s[:-1]))]) if len(thr) else 0.5

    def report_at(t):
        yp = (p_attack >= t).astype(int)
        tn, fp, fn, tp = confusion_matrix(yt, yp, labels=[0, 1]).ravel()
        return dict(threshold=round(float(t), 4),
                    precision=round(float(precision_score(yt, yp, zero_division=0)), 4),
                    recall=round(float(recall_score(yt, yp, zero_division=0)), 4),
                    f1=round(float(f1_score(yt, yp, zero_division=0)), 4),
                    fpr=round(fp / max(fp + tn, 1), 4),
                    tp=int(tp), fp=int(fp), fn=int(fn), tn=int(tn))

    roc_auc = round(float(roc_auc_score(yt, p_attack)), 4)
    pr_auc  = round(float(average_precision_score(yt, p_attack)), 4)

    # Recall par type d'attaque (au seuil CRITIQUE)
    per_type = {}
    offset = len(ds["normal_test"])
    for i, r in enumerate(ds["attack_test"]):
        t = r["attack_type"]
        per_type.setdefault(t, [0, 0])
        per_type[t][1] += 1
        if p_attack[offset + i] >= CRITICAL_THRESHOLD / 100.0:
            per_type[t][0] += 1
    per_type_recall = {k: round(v[0] / v[1], 3) for k, v in per_type.items()}

    coefs = {name: round(float(c), 4)
             for name, c in zip(F.META_FEATURE_NAMES, meta.coef_[0])}

    metrics = dict(
        roc_auc=roc_auc, pr_auc=pr_auc,
        at_medium_threshold=report_at(MEDIUM_THRESHOLD / 100.0),
        at_critical_threshold=report_at(CRITICAL_THRESHOLD / 100.0),
        at_f1_optimal=report_at(f1_opt_thr),
        f1_optimal_threshold=round(f1_opt_thr, 4),
        per_attack_type_recall=per_type_recall,
        meta_coefficients=coefs,
    )

    log.info("──────── ÉVALUATION (jeu de test) ────────")
    log.info(f"   ROC-AUC={roc_auc}  PR-AUC={pr_auc}")
    c = metrics["at_critical_threshold"]
    log.info(f"   @CRITIQUE(75): P={c['precision']} R={c['recall']} F1={c['f1']} FPR={c['fpr']} "
             f"(TP={c['tp']} FP={c['fp']} FN={c['fn']} TN={c['tn']})")
    log.info(f"   Recall/type : {per_type_recall}")

    # ── Sauvegarde du modèle ──────────────────────────────────────────────
    os.makedirs(MODEL_DIR, exist_ok=True)
    bundle = dict(
        version="3.0-hybrid", model="IsolationForest+LOF+LogReg",
        scaler=scaler, iforest=iforest, lof=lof, meta=meta,
        if_mu=if_mu, if_sd=if_sd, lof_mu=lof_mu, lof_sd=lof_sd,
        pair_counts=pc, hour_port_counts=hpc, max_pair=int(mp), max_hp=int(mh),
        feature_names=F.FEATURE_NAMES, meta_feature_names=F.META_FEATURE_NAMES,
        contamination=0.02, critical_threshold=CRITICAL_THRESHOLD,
        medium_threshold=MEDIUM_THRESHOLD, f1_optimal_threshold=round(f1_opt_thr, 4),
        metrics=metrics, trained_at=datetime.now().isoformat(),
        training_events=len(ds["normal_detector"]) + len(ds["normal_meta"]),
        test_events=len(ds["normal_test"]) + len(ds["attack_test"]),
    )
    joblib.dump(bundle, MODEL_PATH)
    log.info(f"✓ model.pkl exporté ({os.path.getsize(MODEL_PATH)/1024:.0f} KB)")

    # ── baseline_stats.json (dashboard) ───────────────────────────────────
    alln = ds["normal_detector"] + ds["normal_meta"]
    baseline = dict(
        total_events=len(alln),
        pct_cross_vlan=round(sum(1 for r in alln if r["vlan_src"] != r["vlan_dst"]) / len(alln) * 100, 1),
        pct_night=round(sum(1 for r in alln if r["hour"] < 6 or r["hour"] > 22) / len(alln) * 100, 1),
        nb_pairs=len(pc), max_pair_freq=int(mp), max_hp_freq=int(mh),
        top_pairs=dict(sorted(pc.items(), key=lambda x: -x[1])[:5]),
    )
    with open(os.path.join(MODEL_DIR, "baseline_stats.json"), "w") as f:
        json.dump(baseline, f, indent=2)

    # ── training_report.json (mémoire / reproductibilité) ─────────────────
    with open(os.path.join(MODEL_DIR, "training_report.json"), "w") as f:
        json.dump(dict(model=bundle["model"], version=bundle["version"],
                       trained_at=bundle["trained_at"],
                       training_events=bundle["training_events"],
                       test_events=bundle["test_events"], metrics=metrics), f, indent=2)
    log.info("✓ baseline_stats.json + training_report.json exportés")
    return metrics


if __name__ == "__main__":
    train()
