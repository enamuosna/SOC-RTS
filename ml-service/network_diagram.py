"""
network_diagram.py — Schéma de l'architecture réseau cible (Annexe C du mémoire).
Génère docs/figures/network_architecture.png (exécuté dans le conteneur ML).
"""
import os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch

OUT = os.path.join(os.path.dirname(os.environ.get("MODEL_PATH", "/app/model/model.pkl")), "figures")
os.makedirs(OUT, exist_ok=True)

NAVY="#0A2540"; BLUE="#0086B3"; CYAN="#00B4D8"; TEAL="#0E7C86"
GREEN="#1F7A4D"; RED="#C81E32"; AMBER="#B5781A"; INK="#0A2540"; GREY="#5A6B7B"

fig, ax = plt.subplots(figsize=(11, 6.4))
ax.set_xlim(0, 100); ax.set_ylim(0, 64); ax.axis("off")

def box(x, y, w, h, fc, ec, title, lines, tcolor="white", lcolor="#22384a", fs=10):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.4,rounding_size=2.2",
                                linewidth=1.6, edgecolor=ec, facecolor=fc, zorder=2))
    ax.text(x + w/2, y + h - 3.2, title, ha="center", va="center", fontsize=fs+1.5,
            fontweight="bold", color=tcolor, zorder=3)
    for i, ln in enumerate(lines):
        ax.text(x + w/2, y + h - 7.0 - i*3.4, ln, ha="center", va="center",
                fontsize=fs-1, color=lcolor, zorder=3)

# Titre
ax.text(50, 62, "Architecture réseau cible — capture passive du trafic inter-VLAN (RTS)",
        ha="center", va="center", fontsize=14, fontweight="bold", color=NAVY)

# Cœur de réseau (commutateur Aruba L3)
box(31, 44, 38, 12, "#0A2540", NAVY,
    "Commutateur cœur — Aruba AOS-CX",
    ["Routage inter-VLAN (L3)  •  port miroir (SPAN)"],
    tcolor="white", lcolor="#CAF0F8", fs=11)

# VLAN IT
box(4, 22, 28, 16, "#EAF4FB", BLUE,
    "VLAN 10 — IT  (10.10.0.0/24)",
    ["PC-Journaliste  •  PC-Monteur", "Serveur-Fichiers  •  Passerelle", "Exposé à Internet"],
    tcolor=BLUE, lcolor=INK, fs=11)

# VLAN OT
box(68, 22, 28, 16, "#FBF3E6", AMBER,
    "VLAN 20 — OT  (10.20.0.0/24)",
    ["Serveur-Playout  •  Régie vidéo", "Encodeur-NDI  •  Passerelle OT", "Diffusion temps réel (NDI/Dante)"],
    tcolor=AMBER, lcolor=INK, fs=11)

# Sonde SOC
box(26, 3, 48, 13, "#E9F6EE", GREEN,
    "Sonde SOC — analyse hors-bande (out-of-band)",
    ["NIC en mode promiscuous, SANS adresse IP  →  injection impossible",
     "Zeek (métadonnées)  →  Moteur IA (IForest + LOF + RégLog)  →  SOC (Angular / Spring / PostgreSQL)"],
    tcolor=GREEN, lcolor=INK, fs=11)

# Liaisons de production (trunk, plein) — VLAN <-> commutateur cœur
ax.add_patch(FancyArrowPatch((32, 30), (40, 44), arrowstyle="-|>", mutation_scale=16, lw=2.4, color=BLUE, zorder=1))
ax.add_patch(FancyArrowPatch((68, 30), (60, 44), arrowstyle="-|>", mutation_scale=16, lw=2.4, color=AMBER, zorder=1))
ax.text(35.5, 37.5, "trunk IT", ha="center", va="center", fontsize=8.5, color=BLUE, fontstyle="italic")
ax.text(64.5, 37.5, "trunk OT", ha="center", va="center", fontsize=8.5, color=AMBER, fontstyle="italic")

# Port miroir SPAN (copie, pointillé, vers la sonde)
ax.add_patch(FancyArrowPatch((50, 44), (50, 16.3),
             arrowstyle="-|>", mutation_scale=22, lw=2.6, color=RED,
             linestyle=(0, (5, 3)), zorder=4))
ax.text(52.5, 30.5, "Port miroir (SPAN)\ncopie passive — latence nulle", ha="left", va="center",
        fontsize=10, color=RED, fontweight="bold")

# Légende
ax.add_patch(FancyArrowPatch((6, 12), (12, 12), arrowstyle="-", lw=2.4, color=GREY))
ax.text(13, 12, "Trafic de production", ha="left", va="center", fontsize=9, color=GREY)
ax.add_patch(FancyArrowPatch((6, 8), (12, 8), arrowstyle="-|>", mutation_scale=14, lw=2.4,
             color=RED, linestyle=(0, (5, 3))))
ax.text(13, 8, "Copie miroir (passive, sens unique)", ha="left", va="center", fontsize=9, color=RED)

plt.tight_layout()
out = os.path.join(OUT, "network_architecture.png")
fig.savefig(out, dpi=150, bbox_inches="tight")
print("OK:", out)
