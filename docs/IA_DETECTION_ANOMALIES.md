# Documentation technique — IA de détection d'anomalies réseau IT/OT

**Projet :** RTS CyberDéfense — Système de détection d'anomalies pour réseau broadcast IT/OT
**Module :** Microservice ML (`ml-service/`)
**Version du modèle :** `3.0-hybrid` (`IsolationForest + LOF + LogReg`)
**Cadre :** Mémoire de fin d'études — M2 GLSI, UCAD / ESP (Dakar)

---

## 1. Objectif et résumé

Le cœur intelligent du système est un **détecteur d'anomalies réseau** chargé de
distinguer, en temps réel, le trafic **légitime** d'un environnement de diffusion
télévisuelle (IT bureautique ↔ OT régie/playout/encodeurs) des **comportements
malveillants** (reconnaissance, force brute, mouvement latéral, exfiltration,
canal de commande C2).

L'approche retenue est une **détection hybride à deux étages** combinant :

1. un **étage non supervisé** (Isolation Forest + Local Outlier Factor) qui
   modélise la *normalité* du trafic sans avoir besoin d'attaques étiquetées ;
2. un **étage supervisé** (régression logistique) qui **fusionne et calibre** les
   scores d'anomalie en une **probabilité d'attaque** exploitable opérationnellement.

### Résultats clés (jeu de test indépendant, 1 296 événements)

| Métrique | Valeur |
|---|---|
| ROC-AUC | **0.9999** |
| PR-AUC (average precision) | **0.9995** |
| Précision @seuil CRITIQUE (0.75) | **99.3 %** |
| Rappel @seuil CRITIQUE | **98.4 %** |
| F1 @seuil CRITIQUE | **98.9 %** |
| Taux de faux positifs (FPR) | **0.2 %** |

> **Contexte d'amélioration.** Le modèle précédent (`IForest+LOF` avec fusion par
> bonus codés en dur) présentait un **rappel de 0 %** (rapport d'entraînement
> historique : `tp=0, fn=105`) : il ne détectait *aucune* attaque, et la
> « probabilité » affichée était **tirée aléatoirement** (`random.uniform`). La
> refonte décrite ici corrige ces défauts de fond et rend le système défendable
> scientifiquement.

---

## 2. Contexte métier et contraintes

L'infrastructure RTS sépare deux domaines :

- **IT** (`10.10.0.0/24`) : postes journalistes/monteurs, serveur de fichiers, passerelle ;
- **OT** (`10.20.0.0/24`) : serveurs *playout*, régie vidéo, encodeurs NDI, passerelle OT.

Particularités qui rendent la détection non triviale :

- Le **franchissement de VLAN IT→OT est légitime** dans le workflow (transfert de
  rushes SMB vers le playout). Une règle naïve « cross-VLAN = attaque » génère donc
  de nombreux faux positifs — ce que confirme notre analyse des coefficients (§9.3).
- Le trafic **NDI** (vidéo sur IP) est volumineux et continu : un détecteur basé sur
  le seul volume échouerait.
- Les attaques OT visent la **disponibilité** de l'antenne ; la détection doit donc
  privilégier un **rappel élevé** tout en gardant un FPR très bas (un analyste SOC ne
  peut traiter qu'un nombre limité d'alertes).

---

## 3. Architecture de l'IA

```mermaid
flowchart LR
    E[Événement réseau<br/>NetworkEventDto] --> FE[Ingénierie de features<br/>15 features de base]
    FE --> SC[StandardScaler]
    SC --> IF[Isolation Forest<br/>300 arbres]
    SC --> LOF[Local Outlier Factor<br/>k=20]
    IF --> ZIF[z-score IForest]
    LOF --> ZLOF[z-score LOF]
    ZIF --> MF[Features méta<br/>scores + contexte IT/OT]
    ZLOF --> MF
    E --> MF
    MF --> LR[Régression logistique<br/>méta-classifieur calibré]
    LR --> P[P attaque ∈ 0,1]
    P --> S{Seuils}
    S -->|≥0.75| C[CRITIQUE]
    S -->|≥0.45| M[MOYEN]
    S -->|sinon| N[NORMAL]
```

**Étage 1 — Détecteurs non supervisés.** Entraînés *uniquement* sur la baseline de
trafic normal, ils produisent chacun un score d'anomalie. Avantage : aucun besoin
d'un grand corpus d'attaques étiquetées (rares et coûteuses à obtenir).

**Étage 2 — Méta-classifieur supervisé.** Une régression logistique apprend à
**fusionner** les deux scores d'anomalie (standardisés) avec quelques indicateurs
métier et produit une **probabilité d'attaque calibrée**. Cette technique de
*stacking* remplace les pondérations arbitraires de l'ancienne version par des
**poids appris sur données**.

---

## 4. Données

### 4.1 Génération (`train.py`)

Faute de captures réelles partageables, les données sont **simulées de façon
réaliste** à partir de la topologie RTS, avec graine fixe (`seed=42`) pour la
**reproductibilité**.

- **Trafic normal** : 14 jours simulés (jours ouvrés vs week-end, heures
  ouvrées vs nuit), ≈ 5 200 événements. Profils : SMB IT→OT (rushes), NDI OT↔OT,
  HTTP/DNS IT→passerelle.
- **Attaques étiquetées** : 900 événements répartis sur **6 tactiques** inspirées
  de **MITRE ATT&CK for ICS** :

| Type d'attaque | Tactique ATT&CK | Signature réseau caractéristique |
|---|---|---|
| `Port_Scan` | Reconnaissance (TA0043) | paquets ICMP/TCP minuscules, multiples ports OT |
| `RDP_BruteForce` | Accès initial / Credential Access | RDP:3389 répété IT→OT |
| `SSH_BruteForce` | Credential Access | SSH:22 répété IT→OT |
| `SMB_Lateral` | Mouvement latéral (TA0008) | SMB:445 partages admin IT→OT |
| `Data_Exfiltration` | Exfiltration (TA0010) | transferts massifs OT→IT/EXT, hors heures |
| `C2_Beacon` | Command & Control (TA0011) | petits paquets périodiques, ports inhabituels |

### 4.2 Méthodologie anti-fuite (découpage)

Pour garantir une évaluation honnête (pas de fuite d'information entre
apprentissage et test) :

| Sous-ensemble | Rôle | Volume |
|---|---|---|
| `normal_detector` | ajuste scaler + IForest + LOF + baseline comportementale | ~2 720 |
| `normal_meta` | normal **non vu** par les détecteurs → entraînement méta-modèle | ~1 240 |
| `normal_test` | évaluation finale | ~990 |
| `attack_meta` | attaques → entraînement méta-modèle | ~590 |
| `attack_test` | évaluation finale | ~306 |

Les détecteurs ne voient jamais d'attaque ; le méta-modèle ne voit jamais le jeu de
test ; les scores d'anomalie du méta-modèle proviennent de `normal_meta` (hors
échantillon des détecteurs), ce qui évite l'optimisme d'un scoring *in-sample*.

---

## 5. Ingénierie des caractéristiques

Source unique de vérité : [`ml-service/features.py`](../ml-service/features.py),
importé à la fois par l'entraînement et l'inférence (zéro dérive train/serving).

### 5.1 Features de base (15) — pour IForest / LOF

| # | Feature | Description | Motivation |
|---|---|---|---|
| 1 | `port_norm` | port / 65535 | granularité du service |
| 2 | `bytes_log` | log(1+octets) | volume (échelle log) |
| 3 | `duration_log` | log(1+durée_ms) | durée de flux |
| 4 | `throughput_log` | log(1+octets/sec) | **débit** (remplace l'ancien ratio log/log peu interprétable) |
| 5 | `cross_vlan` | VLAN src ≠ dst | franchissement de segment |
| 6 | `is_night` | heure < 6 ou > 22 | activité hors plage normale |
| 7 | `proto_score` | risque ordinal protocole / 5 | RDP/SSH > SMB > FTP > NDI > DNS > HTTP |
| 8 | `hour_norm` | heure / 23 | saisonnalité horaire |
| 9 | `rarity_pair` | rareté de la paire IP:port vs baseline | comportement jamais observé |
| 10 | `rarity_hour_port` | rareté du couple (heure, port) | horaire inhabituel pour un service |
| 11 | `dst_is_ot` | destination ∈ OT | criticité de la cible |
| 12 | `it_to_ot` | IT → OT | direction sensible |
| 13 | `sensitive_port` | port ∈ {21,22,23,445,3389,5900,5985,5986} | accès distant / admin |
| 14 | `small_payload` | octets < 1024 | typique d'un balayage |
| 15 | `port_entropy` | log2(port+2)/16 | dispersion des ports |

> La feature morte `src_activity` (toujours nulle) de l'ancien modèle a été
> **supprimée**, et `bytes_dur_ratio` (= log/log, peu interprétable) remplacée par
> un **débit** physique (octets/seconde).

### 5.2 Features méta (7) — pour la régression logistique

`z_iforest`, `z_lof` (scores d'anomalie standardisés), `it_to_ot`, `is_night`,
`unknown_pair`, `sensitive_to_ot`, `proto_score`. Les **indicateurs métier**
deviennent ainsi des variables dont le poids est **appris**, et non des bonus
arbitraires (`+12`, `+18`…) comme dans l'ancienne version.

---

## 6. Algorithmes

### 6.1 Isolation Forest (Liu et al., 2008)

Ensemble de 300 arbres d'isolation : chaque arbre coupe récursivement l'espace par
des seuils aléatoires. Un point anormal, situé dans une région peu dense, est
**isolé par un chemin court**. Le score d'anomalie dérive de la longueur de chemin
moyenne. Complexité quasi-linéaire, robuste en haute dimension, sans hypothèse de
distribution. Paramètres : `n_estimators=300`, `contamination=0.02`.

### 6.2 Local Outlier Factor (Breunig et al., 2000)

Méthode de **densité locale** : compare la densité d'un point à celle de ses
`k=20` plus proches voisins. Un LOF ≫ 1 signale un point en zone clairsemée
relativement à son voisinage. Complémentaire d'IForest : capte des anomalies
**locales** (ex. flux légèrement décalé dans une région par ailleurs dense) que la
partition globale d'IForest peut manquer. Utilisé en mode `novelty=True`.

### 6.3 Standardisation des scores

Les scores bruts (`-score_samples`) sont **standardisés** (z-score) à l'aide de la
moyenne/écart-type calculés sur le trafic **normal** : `z = (s − μ_normal) / σ_normal`.
Un `z` élevé signifie « bien plus anormal que le trafic normal habituel », ce qui
rend les deux détecteurs comparables et interprétables.

### 6.4 Méta-classifieur (régression logistique)

`P(attaque | x) = σ(w·x + b)` où `x = [z_if, z_lof, indicateurs métier]`.
Entraînée avec `class_weight="balanced"` (compense le déséquilibre normal/attaque)
et régularisation L2 (`C=1.0`). La sortie sigmoïde fournit une **probabilité
calibrée** (apparentée au *Platt scaling*), **déterministe** — contrairement au
`random.uniform` de l'ancienne version.

---

## 7. Décision et corrélation

### 7.1 Probabilité → sévérité

Le **score** affiché (0–100) est `round(100 × P(attaque))`. Les seuils :

| Condition | Sévérité | Conséquence |
|---|---|---|
| score ≥ 75 | **CRITIQUE** | alerte + `attackDetected=true` |
| 45 ≤ score < 75 | **MOYEN** | alerte |
| score < 45 | **NORMAL** | aucune alerte |

Le seuil **F1-optimal** mesuré (0.93) est fourni dans le rapport à titre de
référence ; le seuil produit (0.75) privilégie un rappel élevé pour la chasse aux
menaces tout en gardant FPR = 0.2 %.

### 7.2 Corrélation en séquences (kill-chain)

Le backend Spring Boot corrèle les alertes **CRITIQUES** d'une même IP source dans
une fenêtre glissante de **120 s** ; au-delà de **5 alertes**, une `AttackSequence`
est créée. Les **phases réelles** observées sont déduites des types d'attaque et
mappées sur la kill-chain : `Port_Scan→Reconnaissance`,
`RDP/SSH_BruteForce→Accès_Initial`, `SMB_Lateral→Mouvement_Latéral`,
`Data_Exfiltration→Exfiltration`, `C2_Beacon→Command_Control`.

---

## 8. Explicabilité (XAI)

Chaque prédiction est accompagnée d'une **explication lisible** (`human_reasons`)
indiquant les facteurs déclencheurs : franchissement de VLAN, protocole sensible
vers OT, activité nocturne, paire IP:port jamais observée, volume exfiltré anormal,
paquet de balayage. Exemple :

```
[P(attaque)=100% | IForest=99 · LOF=100] Franchissement de VLAN IT→OT |
Protocole sensible RDP:3389 vers le réseau OT | Activité nocturne (03h) |
Paire IP:port jamais observée dans la baseline
```

Ces explications sont **descriptives** (transparence pour l'analyste) et
n'interviennent pas dans la décision, qui repose sur le modèle.

---

## 9. Évaluation

### 9.1 Protocole

Évaluation sur le jeu **`*_test`** jamais vu (990 normaux + 306 attaques = 1 296).
Métriques indépendantes du seuil (ROC-AUC, PR-AUC) **et** aux points
d'opération (45, 75, F1-optimal). PR-AUC privilégié car robuste au déséquilibre.

### 9.2 Résultats détaillés

| Seuil | Précision | Rappel | F1 | FPR | TP | FP | FN | TN |
|---|---|---|---|---|---|---|---|---|
| MOYEN (0.45) | 0.987 | 0.990 | 0.989 | 0.004 | 303 | 4 | 3 | 986 |
| **CRITIQUE (0.75)** | **0.993** | **0.984** | **0.989** | **0.002** | 301 | 2 | 5 | 988 |
| F1-optimal (0.93) | 0.997 | 0.984 | 0.990 | 0.001 | 301 | 1 | 5 | 989 |

**Rappel par type d'attaque (@CRITIQUE)** :

| Type | Rappel |
|---|---|
| Port_Scan | 100 % |
| RDP_BruteForce | 100 % |
| SSH_BruteForce | 100 % |
| SMB_Lateral | 100 % |
| Data_Exfiltration | 100 % |
| C2_Beacon | **88.9 %** |

Le `C2_Beacon` est le plus difficile : ses petits paquets périodiques ressemblent au
trafic DNS/HTTP légitime — c'est la limite attendue d'une détection volumétrique.

### 9.3 Interprétation des coefficients du méta-modèle

| Feature méta | Poids appris |
|---|---|
| `z_iforest` | **+0.76** |
| `z_lof` | **+0.75** |
| `unknown_pair` | +0.05 |
| `it_to_ot` | −1.05 |
| `sensitive_to_ot` | −1.06 |
| `is_night` | −1.46 |
| `proto_score` | −1.74 |

**Lecture (résultat important pour la discussion du mémoire).** Les **scores
d'anomalie** (`z_iforest`, `z_lof`) sont les **moteurs positifs** de la décision.
Les indicateurs métier (`it_to_ot`, `is_night`, `sensitive_to_ot`, `proto_score`)
ont des poids **négatifs** : *à score d'anomalie comparable*, ces contextes sont
aussi très présents dans le trafic **légitime** (SMB IT→OT de jour, NDI nocturne…),
ils ne sont donc **pas discriminants en eux-mêmes**. Ce constat empirique
**valide la refonte** : l'ancienne approche, qui ajoutait des bonus fixes pour
« cross-VLAN », « sensible vers OT » ou « nuit », pénalisait du trafic normal et
était la cause de son inefficacité. Le modèle apprend au contraire à s'appuyer sur
la **déviation comportementale** mesurée par IForest/LOF.

### 9.4 Avertissement de validité

Les performances quasi-parfaites sont obtenues sur des **données synthétiques** aux
signatures d'attaque marquées. Elles **ne préjugent pas** des performances sur
trafic réel (où le recouvrement normal/attaque est plus fort). Voir §11.

### 9.5 Figures

Générées par [`ml-service/make_figures.py`](../ml-service/make_figures.py) à partir
du modèle entraîné et du jeu de test déterministe (PNG 150 dpi).

| Courbe ROC | Courbe précision-rappel |
|---|---|
| ![Courbe ROC](figures/roc_curve.png) | ![Courbe précision-rappel](figures/pr_curve.png) |

| Matrice de confusion (@CRITIQUE) | Importance des variables |
|---|---|
| ![Matrice de confusion](figures/confusion_matrix.png) | ![Importance des variables](figures/feature_importance.png) |

**Distribution de la probabilité d'attaque (séparation des classes)**

![Distribution des scores](figures/score_distribution.png)

> La distribution (échelle log) montre une **séparation nette** : le trafic normal
> se concentre près de 0, les attaques près de 1, avec très peu d'événements dans la
> zone de recouvrement autour du seuil CRITIQUE.

---

## 10. Capacités

- Détection **temps réel** (scoring unitaire ou par lot via `/api/ml/predict[/batch]`).
- **6 familles d'attaques** couvrant l'essentiel de la kill-chain ICS.
- **Probabilité calibrée et déterministe** (reproductible, auditable).
- **Aucune étiquette d'attaque requise** pour l'étage de détection (transférable à
  un nouvel environnement par simple ré-apprentissage de la baseline).
- **Explicabilité** intégrée pour l'analyste SOC.
- **Auto-exposition** des métriques d'évaluation via `GET /api/ml/metrics`.
- Robustesse opérationnelle : repli dégradé côté backend si le service ML est
  indisponible (aucune interruption du SOC).

---

## 11. Limites et travaux futurs

- **Données synthétiques** : valider/ré-entraîner sur des captures réelles
  (NetFlow / Zeek / IPFIX) avant mise en production.
- **C2 furtif** : ajouter des features temporelles (périodicité, jitter de beacon,
  entropie inter-arrivées) pour relever le rappel C2.
- **Dérive de concept** : ré-apprentissage périodique de la baseline + détection de
  *drift* ; envisager un apprentissage en ligne.
- **Validation croisée** des détecteurs (cross-fitting) pour des intervalles de
  confiance sur les métriques.
- **Enrichissement** : corrélation multi-flux (graphes), threat intelligence,
  features applicatives (DPI léger).

---

## 12. Reproductibilité

```bash
# (Ré)entraîner le modèle et produire le rapport d'évaluation
docker compose run --rm flask-ml python train.py

# Générer les figures du mémoire (PNG dans ml-service/model/figures/)
docker compose run --rm flask-ml python make_figures.py

# Vérifier les performances exposées par le service
curl http://localhost:5001/api/ml/metrics

# Scorer un événement
curl -X POST http://localhost:5001/api/ml/predict \
     -H "Content-Type: application/json" \
     -d '{"srcIp":"10.10.0.10","dstIp":"10.20.0.10","protocol":"RDP","port":3389,
          "bytesSent":80000,"durationMs":400,"vlanSrc":"IT","vlanDst":"OT","hour":3}'
```

Artefacts produits dans `ml-service/model/` : `model.pkl` (bundle complet),
`baseline_stats.json`, `training_report.json`.

---

## 13. Références

- F. T. Liu, K. M. Ting, Z.-H. Zhou, *Isolation Forest*, ICDM 2008.
- M. M. Breunig et al., *LOF: Identifying Density-Based Local Outliers*, SIGMOD 2000.
- J. Platt, *Probabilistic Outputs for SVMs and Comparisons to Regularized
  Likelihood Methods*, 1999 (calibration sigmoïde).
- MITRE ATT&CK for ICS — https://attack.mitre.org/matrices/ics/
- F. Pedregosa et al., *Scikit-learn: Machine Learning in Python*, JMLR 2011.
