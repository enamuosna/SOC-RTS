"""
init_model.py — Génère model.pkl au démarrage du conteneur s'il est absent.
Délègue tout l'entraînement au pipeline reproductible train.py.
"""
import os, logging

logging.basicConfig(level=logging.INFO, format="%(message)s")
log = logging.getLogger("init-model")

MODEL_PATH = os.environ.get("MODEL_PATH", "/app/model/model.pkl")

if __name__ == "__main__":
    if os.path.exists(MODEL_PATH):
        log.info(f"✓ model.pkl déjà présent ({os.path.getsize(MODEL_PATH)/1024:.0f} KB) — aucune action")
    else:
        log.warning("model.pkl absent → entraînement via train.py…")
        import train
        train.train()
