"""
features.py — Ingénierie de caractéristiques (source unique de vérité).

Partagé par le pipeline d'entraînement (train.py) et le service d'inférence
(app.py) afin de garantir une cohérence stricte entre apprentissage et
production (aucune dérive de features).

Deux niveaux de représentation :
  • Features de BASE  → détecteurs non supervisés (Isolation Forest + LOF)
  • Features MÉTA     → méta-classifieur supervisé (régression logistique)
"""
import math
import numpy as np

# ── Topologie réseau RTS (IT / OT) ────────────────────────────────────────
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

# Risque ordinal par protocole (0 = bénin, 5 = administration distante)
PROTO_RISK = {"RDP": 5, "SMB": 4, "FTP": 3, "SSH": 5, "NDI": 2, "DNS": 1,
              "HTTP": 0, "HTTPS": 0, "ICMP": 0}

# Ports d'administration / accès distant sensibles
SENSITIVE_PORTS = {21, 22, 23, 445, 3389, 5900, 5985, 5986}

# 15 features de base — ordre FIGÉ (doit correspondre au scaler entraîné)
FEATURE_NAMES = [
    "port_norm", "bytes_log", "duration_log", "throughput_log",
    "cross_vlan", "is_night", "proto_score", "hour_norm",
    "rarity_pair", "rarity_hour_port", "dst_is_ot", "it_to_ot",
    "sensitive_port", "small_payload", "port_entropy",
]

# 7 features méta — fusion scores d'anomalie + indicateurs métier
META_FEATURE_NAMES = [
    "z_iforest", "z_lof", "it_to_ot", "is_night",
    "unknown_pair", "sensitive_to_ot", "proto_score",
]


def vlan(ip: str) -> str:
    """Segment réseau d'une IP."""
    if ip in IT_HOSTS:
        return "IT"
    if ip in OT_HOSTS:
        return "OT"
    return "EXT"


def _get(ev: dict, *keys, default=None):
    """Lecture tolérante camelCase (Spring) ou snake_case (entraînement)."""
    for k in keys:
        if k in ev and ev[k] is not None:
            return ev[k]
    return default


def sigmoid(x: float) -> float:
    return 1.0 / (1.0 + math.exp(-max(-30.0, min(30.0, x))))


def extract_fields(ev: dict) -> dict:
    """Normalise un événement (camelCase|snake_case) vers un dict canonique."""
    port = int(_get(ev, "port", default=0) or 0)
    hour = int(_get(ev, "hour", default=0) or 0)
    return {
        "src_ip":   _get(ev, "srcIp", "src_ip", default=""),
        "dst_ip":   _get(ev, "dstIp", "dst_ip", default=""),
        "protocol": _get(ev, "protocol", default="HTTP"),
        "port":     port,
        "hour":     hour,
        "bytes":    float(_get(ev, "bytesSent", "bytes_sent", default=0) or 0),
        "duration": float(_get(ev, "durationMs", "duration_ms", default=0) or 0),
        "vlan_src": _get(ev, "vlanSrc", "vlan_src", default=None),
        "vlan_dst": _get(ev, "vlanDst", "vlan_dst", default=None),
    }


def make_features(ev: dict, pair_counts: dict, hour_port_counts: dict,
                  max_pair: int, max_hp: int) -> list:
    """Vecteur de 15 features de base pour Isolation Forest / LOF."""
    f = extract_fields(ev)
    vs = f["vlan_src"] or vlan(f["src_ip"])
    vd = f["vlan_dst"] or vlan(f["dst_ip"])
    port, hour = f["port"], f["hour"]

    cross   = 1.0 if vs != vd else 0.0
    night   = 1.0 if (hour < 6 or hour > 22) else 0.0
    pscore  = PROTO_RISK.get(f["protocol"], 0) / 5.0
    pk      = f"{f['src_ip']}->{f['dst_ip']}:{port}"
    hk      = f"{hour}:{port}"
    rp      = 1.0 - min(pair_counts.get(pk, 0) / max(max_pair, 1), 1.0)
    rh      = 1.0 - min(hour_port_counts.get(hk, 0) / max(max_hp, 1), 1.0)
    bl      = math.log1p(f["bytes"])
    dl      = math.log1p(f["duration"])
    # débit en octets/seconde (log) — remplace l'ancien ratio log/log peu interprétable
    thr     = math.log1p(f["bytes"] / (f["duration"] / 1000.0 + 1.0))

    return [
        port / 65535.0,                                   # port_norm
        bl,                                               # bytes_log
        dl,                                               # duration_log
        thr,                                              # throughput_log
        cross,                                            # cross_vlan
        night,                                            # is_night
        pscore,                                           # proto_score
        hour / 23.0,                                      # hour_norm
        rp,                                               # rarity_pair
        rh,                                               # rarity_hour_port
        1.0 if vd == "OT" else 0.0,                       # dst_is_ot
        1.0 if vs == "IT" and vd == "OT" else 0.0,        # it_to_ot
        1.0 if port in SENSITIVE_PORTS else 0.0,          # sensitive_port
        1.0 if f["bytes"] < 1024 else 0.0,                # small_payload (scan)
        math.log2(port + 2) / 16.0,                       # port_entropy
    ]


def make_meta_features(ev: dict, z_if: float, z_lof: float,
                       pair_counts: dict) -> list:
    """Vecteur de 7 features méta : scores d'anomalie + contexte métier IT/OT."""
    f = extract_fields(ev)
    vs = f["vlan_src"] or vlan(f["src_ip"])
    vd = f["vlan_dst"] or vlan(f["dst_ip"])
    port, hour = f["port"], f["hour"]

    it_to_ot   = 1.0 if vs == "IT" and vd == "OT" else 0.0
    night      = 1.0 if (hour < 6 or hour > 22) else 0.0
    pk         = f"{f['src_ip']}->{f['dst_ip']}:{port}"
    unknown    = 1.0 if pair_counts.get(pk, 0) == 0 else 0.0
    sens_to_ot = 1.0 if (port in SENSITIVE_PORTS and vd == "OT") else 0.0
    pscore     = PROTO_RISK.get(f["protocol"], 0) / 5.0

    return [z_if, z_lof, it_to_ot, night, unknown, sens_to_ot, pscore]


def human_reasons(ev: dict, pair_counts: dict) -> list:
    """Explications lisibles (XAI) accompagnant le score — non utilisées pour décider."""
    f = extract_fields(ev)
    vs = f["vlan_src"] or vlan(f["src_ip"])
    vd = f["vlan_dst"] or vlan(f["dst_ip"])
    port, hour, proto = f["port"], f["hour"], f["protocol"]
    pk = f"{f['src_ip']}->{f['dst_ip']}:{port}"

    reasons = []
    if vs != vd:
        reasons.append(f"Franchissement de VLAN {vs}→{vd}")
    if proto in ("RDP", "SMB", "SSH") and vd == "OT":
        reasons.append(f"Protocole sensible {proto}:{port} vers le réseau OT")
    if hour < 6 or hour > 22:
        reasons.append(f"Activité nocturne ({hour:02d}h)")
    if pair_counts.get(pk, 0) == 0:
        reasons.append("Paire IP:port jamais observée dans la baseline")
    if f["bytes"] > 1_000_000_000:
        reasons.append("Volume de données exfiltré anormalement élevé")
    if f["bytes"] < 1024 and proto in ("ICMP", "TCP"):
        reasons.append("Paquet minuscule typique d'un balayage de ports")
    return reasons
