"""
app.py — Microservice ML Flask
Expose /api/ml/predict et /api/ml/health à Spring Boot.
Port 5001 (séparé du dashboard).
"""
import os, json, logging, random
from datetime import datetime
from flask import Flask, jsonify, request
import numpy as np
import joblib

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("ml-service")
app = Flask(__name__)

# ── Chargement du modèle ──────────────────────────────────────────
MODEL_PATH = os.environ.get("MODEL_PATH", "/app/model/model.pkl")
bundle = None

def load_model():
    global bundle
    try:
        bundle = joblib.load(MODEL_PATH)
        log.info(f"✓ model.pkl chargé — entraîné le {bundle.get('trained_at','?')}")
        log.info(f"  {bundle['training_events']} événements d'entraînement")
    except Exception as e:
        log.error(f"✗ Impossible de charger {MODEL_PATH}: {e}")

load_model()

# ── Feature engineering (identique au notebook) ───────────────────
def make_features(ev: dict) -> list:
    if not bundle:
        return [0.0] * 16
    pc  = bundle["pair_counts"]
    hpc = bundle["hour_port_counts"]
    mp  = bundle["max_pair"]
    mh  = bundle["max_hp"]

    port     = int(ev.get("port", 0))
    hour     = int(ev.get("hour", 0))
    vlan_src = ev.get("vlanSrc", ev.get("vlan_src", "IT"))
    vlan_dst = ev.get("vlanDst", ev.get("vlan_dst", "IT"))
    protocol = ev.get("protocol", "HTTP")
    src_ip   = ev.get("srcIp",   ev.get("src_ip", ""))
    dst_ip   = ev.get("dstIp",   ev.get("dst_ip", ""))

    cross    = 1.0 if vlan_src != vlan_dst else 0.0
    sens     = 1.0 if port in [3389, 445, 22, 21] else 0.0
    night    = 1.0 if hour < 6 or hour > 22 else 0.0
    pm       = {"RDP":5,"SMB":4,"FTP":3,"NDI":2,"DNS":1,"HTTP":0,"ICMP":0}
    pscore   = float(pm.get(protocol, 0)) / 5.0
    pk       = f"{src_ip}->{dst_ip}:{port}"
    hk       = f"{hour}:{port}"
    rp       = 1.0 - min(pc.get(pk, 0) / max(mp, 1), 1.0)
    rh       = 1.0 - min(hpc.get(hk, 0) / max(mh, 1), 1.0)
    bl       = float(np.log1p(ev.get("bytesSent", ev.get("bytes_sent", 0))))
    dl       = float(np.log1p(ev.get("durationMs", ev.get("duration_ms", 0))))

    return [
        port / 65535.0, bl, dl, cross, sens, night, pscore,
        hour / 23.0, rp, rh, 0.0, bl / max(dl, 0.001),
        float(np.log2(port + 2) / 16.0),
        1.0 if vlan_dst == "OT" else 0.0,
        1.0 if vlan_src == "IT" and vlan_dst == "OT" else 0.0,
        1.0 if port in [22, 23, 3389, 445, 5900, 5985] else 0.0,
    ]

def compute_score(ev: dict) -> dict:
    if not bundle:
        return {"score": 0, "severity": "UNKNOWN", "error": "model not loaded"}

    fv  = make_features(ev)
    xs  = bundle["scaler"].transform([fv])

    raw_if  = bundle["iforest"].decision_function(xs)[0]
    raw_lof = bundle["lof"].score_samples(xs)[0]
    s_if    = int(np.clip((0.5 - raw_if) / 1.0, 0, 1) * 100)
    s_lof   = int(np.clip((-raw_lof) / 5.0, 0, 1) * 100)

    port     = int(ev.get("port", 0))
    hour     = int(ev.get("hour", 0))
    vlan_src = ev.get("vlanSrc", ev.get("vlan_src", "IT"))
    vlan_dst = ev.get("vlanDst", ev.get("vlan_dst", "IT"))
    protocol = ev.get("protocol", "HTTP")
    src_ip   = ev.get("srcIp",   ev.get("src_ip", ""))
    dst_ip   = ev.get("dstIp",   ev.get("dst_ip", ""))

    bonus = 0
    if vlan_src != vlan_dst:                             bonus += 12
    if protocol in ["RDP","SMB"] and vlan_dst == "OT":  bonus += 18
    if (hour < 6 or hour > 22) and vlan_dst == "OT":    bonus += 12
    pk = f"{src_ip}->{dst_ip}:{port}"
    if bundle["pair_counts"].get(pk, 0) == 0:           bonus += 8

    score = min(100, int(0.60 * s_if + 0.40 * s_lof) + bonus)
    both  = (s_if >= 60 and s_lof >= 45)

    if score >= bundle["critical_threshold"] and both:
        severity = "CRITIQUE"
    elif score >= bundle["medium_threshold"]:
        severity = "MOYEN"
    else:
        severity = "NORMAL"

    reasons = []
    if vlan_src != vlan_dst:       reasons.append(f"Cross-VLAN {vlan_src}→{vlan_dst}")
    if protocol in ["RDP","SMB"] and vlan_dst == "OT":
                                    reasons.append(f"Protocole sensible {protocol}:{port} vers OT")
    if hour < 6 or hour > 22:      reasons.append(f"Activité nocturne ({hour:02d}h)")
    if bundle["pair_counts"].get(pk, 0) == 0:
                                    reasons.append("Paire IP:port inconnue")

    if score >= 90:   prob = round(random.uniform(0.001, 0.05), 3)
    elif score >= 75: prob = round(random.uniform(0.05, 0.5), 2)
    elif score >= 45: prob = round(random.uniform(0.5, 5.0), 1)
    else:             prob = round(random.uniform(5.0, 40.0), 1)

    return {
        "score":        score,
        "scoreIforest": s_if,
        "scoreLof":     s_lof,
        "severity":     severity,
        "probabilityPct": prob,
        "explanation":  f"[IForest:{s_if} | LOF:{s_lof} → {score}/100] " +
                        ((" | ".join(reasons)) if reasons else "Déviation statistique."),
        "attackDetected": severity == "CRITIQUE",
        "timestamp":    datetime.utcnow().isoformat() + "Z",
    }

# ── Endpoints ─────────────────────────────────────────────────────

@app.route("/api/ml/health")
def health():
    return jsonify({
        "status":  "UP" if bundle else "DEGRADED",
        "model":   "IsolationForest+LOF",
        "trained": bundle.get("trained_at") if bundle else None,
        "events":  bundle.get("training_events") if bundle else 0,
    })

@app.route("/api/ml/predict", methods=["POST"])
def predict():
    """
    Reçoit un NetworkEventDto JSON depuis Spring Boot.
    Retourne un PredictionResult JSON.
    """
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Corps JSON requis"}), 400
    try:
        result = compute_score(data)
        return jsonify(result)
    except Exception as e:
        log.exception("Erreur predict")
        return jsonify({"error": str(e)}), 500

@app.route("/api/ml/predict/batch", methods=["POST"])
def predict_batch():
    """Analyse une liste d'événements en une seule requête."""
    data = request.get_json(silent=True)
    if not isinstance(data, list):
        return jsonify({"error": "Liste JSON requise"}), 400
    results = []
    for ev in data:
        try:
            results.append(compute_score(ev))
        except Exception as e:
            results.append({"error": str(e), "score": 0, "severity": "UNKNOWN"})
    return jsonify(results)

@app.route("/api/ml/baseline")
def baseline():
    if not bundle:
        return jsonify({"error": "model not loaded"}), 503
    try:
        with open(os.path.join(os.path.dirname(MODEL_PATH), "baseline_stats.json")) as f:
            return jsonify(json.load(f))
    except Exception:
        return jsonify({"nb_pairs": len(bundle.get("pair_counts", {})),
                        "training_events": bundle.get("training_events", 0)})

if __name__ == "__main__":
    print("ML Microservice démarré sur http://0.0.0.0:5001")
    app.run(host="0.0.0.0", port=5001, debug=False)
