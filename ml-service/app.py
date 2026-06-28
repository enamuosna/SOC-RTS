"""
app.py — Microservice ML Flask (étage d'inférence).

Charge le modèle hybride entraîné par train.py et expose :
  • POST /api/ml/predict        → score un événement réseau (PredictionResult)
  • POST /api/ml/predict/batch  → score une liste d'événements
  • GET  /api/ml/health         → état + version du modèle
  • GET  /api/ml/metrics        → métriques d'évaluation + poids du méta-modèle
  • GET  /api/ml/baseline       → statistiques de la baseline comportementale

Le score (0-100) renvoyé est la PROBABILITÉ D'ATTAQUE calibrée × 100 — déterministe,
issue du méta-classifieur (aucune valeur aléatoire).
"""
import os, json, logging
from datetime import datetime

import numpy as np
import joblib
from flask import Flask, jsonify, request

import features as F

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("ml-service")
app = Flask(__name__)

MODEL_PATH = os.environ.get("MODEL_PATH", "/app/model/model.pkl")
bundle = None


def load_model():
    global bundle
    try:
        bundle = joblib.load(MODEL_PATH)
        log.info(f"✓ model.pkl chargé — version {bundle.get('version')} "
                 f"entraîné le {bundle.get('trained_at', '?')}")
        m = bundle.get("metrics", {}).get("at_critical_threshold", {})
        log.info(f"  Perf @CRITIQUE : P={m.get('precision')} R={m.get('recall')} F1={m.get('f1')}")
    except Exception as e:
        log.error(f"✗ Impossible de charger {MODEL_PATH}: {e}")
        bundle = None


load_model()


def compute_score(ev: dict) -> dict:
    if not bundle:
        return {"score": 0, "severity": "UNKNOWN", "error": "model not loaded"}

    pc  = bundle["pair_counts"]
    hpc = bundle["hour_port_counts"]
    mp  = bundle["max_pair"]
    mh  = bundle["max_hp"]

    # ── Étage 1 : scores d'anomalie non supervisés ───────────────────────
    fv = F.make_features(ev, pc, hpc, mp, mh)
    xs = bundle["scaler"].transform([fv])
    s_if  = float(-bundle["iforest"].score_samples(xs)[0])
    s_lof = float(-bundle["lof"].score_samples(xs)[0])
    z_if  = (s_if  - bundle["if_mu"])  / bundle["if_sd"]
    z_lof = (s_lof - bundle["lof_mu"]) / bundle["lof_sd"]

    # ── Étage 2 : fusion + probabilité d'attaque calibrée ────────────────
    meta_fv = F.make_meta_features(ev, z_if, z_lof, pc)
    p_attack = float(bundle["meta"].predict_proba([meta_fv])[0][1])

    score = int(round(p_attack * 100))
    crit  = bundle["critical_threshold"]
    med   = bundle["medium_threshold"]
    if score >= crit:
        severity = "CRITIQUE"
    elif score >= med:
        severity = "MOYEN"
    else:
        severity = "NORMAL"

    # Scores d'affichage 0-100 (monotones avec l'anomalie de chaque détecteur)
    s_if_disp  = int(round(100 * F.sigmoid(z_if)))
    s_lof_disp = int(round(100 * F.sigmoid(z_lof)))

    reasons = F.human_reasons(ev, pc)
    explanation = (f"[P(attaque)={score}% | IForest={s_if_disp} · LOF={s_lof_disp}] "
                   + (" | ".join(reasons) if reasons else "Conforme à la baseline."))

    return {
        "score":          score,
        "scoreIforest":   s_if_disp,
        "scoreLof":       s_lof_disp,
        "severity":       severity,
        "probabilityPct": round(p_attack * 100, 1),  # probabilité d'attaque (%)
        "explanation":    explanation,
        "attackDetected": severity == "CRITIQUE",
        "timestamp":      datetime.utcnow().isoformat() + "Z",
    }


# ── Endpoints ─────────────────────────────────────────────────────────────
@app.route("/api/ml/health")
def health():
    return jsonify({
        "status":  "UP" if bundle else "DEGRADED",
        "model":   bundle.get("model") if bundle else None,
        "version": bundle.get("version") if bundle else None,
        "trained": bundle.get("trained_at") if bundle else None,
        "events":  bundle.get("training_events") if bundle else 0,
    })


@app.route("/api/ml/metrics")
def metrics():
    if not bundle:
        return jsonify({"error": "model not loaded"}), 503
    return jsonify({
        "version":        bundle.get("version"),
        "trained_at":     bundle.get("trained_at"),
        "training_events": bundle.get("training_events"),
        "test_events":    bundle.get("test_events"),
        "feature_names":  bundle.get("feature_names"),
        "metrics":        bundle.get("metrics"),
    })


@app.route("/api/ml/predict", methods=["POST"])
def predict():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "Corps JSON requis"}), 400
    try:
        return jsonify(compute_score(data))
    except Exception as e:
        log.exception("Erreur predict")
        return jsonify({"error": str(e)}), 500


@app.route("/api/ml/predict/batch", methods=["POST"])
def predict_batch():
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
