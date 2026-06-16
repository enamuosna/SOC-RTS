"""
init_model.py — Génération automatique du model.pkl
Appelé au démarrage du conteneur si model.pkl est absent.
Reproduit exactement la logique du notebook model_training.ipynb.
"""
import os, json, random, logging
from datetime import datetime
from collections import defaultdict

import numpy as np
import joblib
from sklearn.ensemble import IsolationForest
from sklearn.neighbors import LocalOutlierFactor
from sklearn.preprocessing import StandardScaler

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("init-model")

MODEL_DIR  = os.path.dirname(os.environ.get("MODEL_PATH", "/app/model/model.pkl"))
MODEL_PATH = os.environ.get("MODEL_PATH", "/app/model/model.pkl")

# ── Topologie réseau RTS ──────────────────────────────────────────
IT_HOSTS = {
    "10.10.0.10": "PC-Journaliste-01",  "10.10.0.11": "PC-Journaliste-02",
    "10.10.0.20": "PC-Monteur-01",       "10.10.0.21": "PC-Monteur-02",
    "10.10.0.50": "Serveur-Fichiers-IT", "10.10.0.100": "Passerelle-IT",
}
OT_HOSTS = {
    "10.20.0.10": "Serveur-Playout-01",  "10.20.0.11": "Serveur-Playout-02",
    "10.20.0.20": "Regie-Video-Principale",
    "10.20.0.30": "Encodeur-NDI-01",     "10.20.0.100": "Passerelle-OT",
}
ALL = {**IT_HOSTS, **OT_HOSTS}

FEATURE_NAMES = [
    "port_norm", "bytes_log", "duration_log", "cross_vlan", "sensitive_port",
    "is_night", "proto_score", "hour_norm", "rarity_pair", "rarity_hour_port",
    "src_activity", "bytes_dur_ratio", "port_entropy", "dst_is_ot",
    "it_to_ot", "admin_port",
]


def vlan(ip):
    return "IT" if ip in IT_HOSTS else ("OT" if ip in OT_HOSTS else "EXT")


def rand_bytes(p):
    t = {
        "NDI":  (50_000_000, 200_000_000), "SMB": (1_000_000, 800_000_000),
        "RDP":  (50_000, 500_000),          "HTTP": (10_000, 5_000_000),
        "FTP":  (500_000, 500_000_000),     "DNS": (100, 500),
        "ICMP": (32, 1024),
    }
    lo, hi = t.get(p, (1000, 100_000))
    return random.randint(lo, hi)


def gen(hour, weekend=False, src=None, dst=None, proto=None, port=None):
    if not src:
        r = random.random()
        if 8 <= hour <= 22 and not weekend:
            if r < .30:
                src, dst, proto, port = (
                    random.choice(["10.10.0.20", "10.10.0.21"]),
                    random.choice(["10.20.0.10", "10.20.0.11"]), "SMB", 445)
            elif r < .50:
                src, dst, proto, port = (
                    random.choice(list(OT_HOSTS)[:3]),
                    random.choice(list(OT_HOSTS)[1:4]),
                    "NDI", random.choice([5960, 7960]))
            elif r < .75:
                src, dst, proto, port = (
                    random.choice(list(IT_HOSTS)), "10.10.0.100", "HTTP", 443)
            else:
                src, dst, proto, port = (
                    random.choice(list(IT_HOSTS)), "10.10.0.100", "DNS", 53)
        else:
            if random.random() < .7:
                src, dst, proto, port = (
                    random.choice(list(OT_HOSTS)[:2]),
                    random.choice(list(OT_HOSTS)[2:]), "NDI", 5353)
            else:
                src, dst, proto, port = (
                    random.choice(list(IT_HOSTS)), "10.10.0.100", "DNS", 53)
    vs, vd = vlan(src), vlan(dst)
    return dict(
        src_ip=src, dst_ip=dst, protocol=proto, port=port,
        bytes_sent=rand_bytes(proto), duration_ms=random.randint(10, 5000),
        vlan_src=vs, vlan_dst=vd, hour=hour,
    )


def make_features(row, pair_counts, hour_port_counts, max_pair, max_hp):
    port     = row["port"]
    hour     = row["hour"]
    vlan_src = row["vlan_src"]
    vlan_dst = row["vlan_dst"]
    protocol = row.get("protocol", "HTTP")
    cross    = 1.0 if vlan_src != vlan_dst else 0.0
    sens     = 1.0 if port in [3389, 445, 22, 21] else 0.0
    night    = 1.0 if hour < 6 or hour > 22 else 0.0
    pm       = {"RDP": 5, "SMB": 4, "FTP": 3, "NDI": 2, "DNS": 1, "HTTP": 0, "ICMP": 0}
    pscore   = float(pm.get(protocol, 0)) / 5.0
    pk       = f"{row['src_ip']}->{row['dst_ip']}:{port}"
    hk       = f"{hour}:{port}"
    rp       = 1.0 - min(pair_counts.get(pk, 0) / max(max_pair, 1), 1.0)
    rh       = 1.0 - min(hour_port_counts.get(hk, 0) / max(max_hp, 1), 1.0)
    bl       = float(np.log1p(row.get("bytes_sent", 0)))
    dl       = float(np.log1p(row.get("duration_ms", 0)))
    return [
        port / 65535.0, bl, dl, cross, sens, night, pscore,
        hour / 23.0, rp, rh, 0.0, bl / max(dl, 0.001),
        float(np.log2(port + 2) / 16.0),
        1.0 if vlan_dst == "OT" else 0.0,
        1.0 if vlan_src == "IT" and vlan_dst == "OT" else 0.0,
        1.0 if port in [22, 23, 3389, 445, 5900, 5985] else 0.0,
    ]


def generate_and_save():
    log.info("⚙  Génération du modèle IForest+LOF (14 jours de trafic RTS)…")
    random.seed(42)
    np.random.seed(42)

    # ── Génération du training set ────────────────────────────────
    records = []
    for d in range(14):
        we = (d % 7) in [5, 6]
        for h in range(24):
            n = 5 if we else (25 if 8 <= h <= 22 else 8)
            for _ in range(n):
                records.append(gen(h, we))

    log.info(f"   {len(records)} événements générés")

    pair_counts      = defaultdict(int)
    hour_port_counts = defaultdict(int)
    for r in records:
        pair_counts[f"{r['src_ip']}->{r['dst_ip']}:{r['port']}"] += 1
        hour_port_counts[f"{r['hour']}:{r['port']}"] += 1

    max_pair = max(pair_counts.values())
    max_hp   = max(hour_port_counts.values())

    X = np.array(
        [make_features(r, pair_counts, hour_port_counts, max_pair, max_hp)
         for r in records],
        dtype=np.float64,
    )

    scaler  = StandardScaler()
    Xs      = scaler.fit_transform(X)

    iforest = IsolationForest(n_estimators=300, contamination=0.02, random_state=42)
    iforest.fit(Xs)
    log.info(f"   IsolationForest entraîné ({iforest.n_estimators} arbres)")

    lof = LocalOutlierFactor(n_neighbors=20, contamination=0.02, novelty=True)
    lof.fit(Xs)
    log.info(f"   LOF entraîné (k={lof.n_neighbors})")

    # ── Export model.pkl ─────────────────────────────────────────
    os.makedirs(MODEL_DIR, exist_ok=True)
    bundle = dict(
        iforest=iforest, lof=lof, scaler=scaler,
        pair_counts=dict(pair_counts),
        hour_port_counts=dict(hour_port_counts),
        max_pair=int(max_pair), max_hp=int(max_hp),
        feature_names=FEATURE_NAMES,
        contamination=0.02,
        critical_threshold=75, medium_threshold=45,
        trained_at=datetime.now().isoformat(),
        training_events=len(records),
    )
    joblib.dump(bundle, MODEL_PATH)
    sz = os.path.getsize(MODEL_PATH) / 1024
    log.info(f"✓ model.pkl exporté ({sz:.1f} KB) → {MODEL_PATH}")

    # ── Export baseline_stats.json ────────────────────────────────
    baseline_path = os.path.join(MODEL_DIR, "baseline_stats.json")
    baseline = dict(
        total_events=len(records),
        pct_cross_vlan=round(
            sum(1 for r in records if r["vlan_src"] != r["vlan_dst"]) / len(records) * 100, 1),
        pct_night=round(
            sum(1 for r in records if r["hour"] < 6 or r["hour"] > 22) / len(records) * 100, 1),
        nb_pairs=len(pair_counts),
        max_pair_freq=int(max_pair),
        max_hp_freq=int(max_hp),
        top_pairs=dict(sorted(pair_counts.items(), key=lambda x: -x[1])[:5]),
    )
    with open(baseline_path, "w") as f:
        json.dump(baseline, f, indent=2)
    log.info(f"✓ baseline_stats.json exporté → {baseline_path}")


if __name__ == "__main__":
    if not os.path.exists(MODEL_PATH):
        log.warning(f"model.pkl absent → génération automatique…")
        generate_and_save()
    else:
        sz = os.path.getsize(MODEL_PATH) / 1024
        log.info(f"✓ model.pkl déjà présent ({sz:.1f} KB) — aucune action requise")
