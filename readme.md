# RTS CyberDéfense — SOC de détection d'anomalies réseau IT/OT

Plateforme de détection d'anomalies réseau pour un environnement **IT/OT** (broadcast / télévision),
développée dans le cadre du M2 GLSI (UCAD / ESP — Dakar).

Le système surveille le trafic réseau entre les segments **IT** (postes de travail, serveurs
bureautiques) et **OT** (serveurs playout, régie vidéo, encodeurs NDI), détecte les anomalies par
apprentissage automatique (Isolation Forest + LOF), corrèle les alertes en **séquences d'attaque**
et expose un **dashboard SOC** temps réel.

---

## Architecture

```
┌──────────────┐      ┌─────────────────┐      ┌────────────────┐      ┌──────────────┐
│  Angular 17  │─────▶│  Spring Boot 3  │─────▶│  Flask ML      │      │ PostgreSQL 16│
│  (SOC UI)    │ JWT  │  (API + auth)   │ HTTP │  IForest + LOF │      │   (données)  │
│  :4200       │◀─────│  :8080          │◀─────│  :5001         │      │   :5432      │
└──────────────┘      └────────┬────────┘      └────────────────┘      └──────┬───────┘
                               └──────────────────────────────────────────────┘
                                                JPA / JDBC
```

| Service        | Techno                       | Port  | Rôle |
|----------------|------------------------------|-------|------|
| `angular-soc`  | Angular 17 + Material + Nginx| 4200  | Dashboard SOC (login, alertes, séquences, utilisateurs) |
| `springboot`   | Spring Boot 3.3 / Java 21    | 8080  | API REST, authentification JWT, corrélation des séquences |
| `flask-ml`     | Flask + scikit-learn         | 5001  | Microservice de scoring (Isolation Forest + Local Outlier Factor) |
| `postgres`     | PostgreSQL 16                | 5432  | Persistance (événements, alertes, séquences, utilisateurs) |

---

## Démarrage rapide (Docker Compose)

Prérequis : Docker + Docker Compose.

```bash
docker compose up --build
```

Puis ouvrir le dashboard : **http://localhost:4200**

Les 3 comptes par défaut sont créés automatiquement au premier démarrage (voir ci-dessous).

### Démarrage en développement (sans Docker)

```bash
# 1. Base de données
docker compose up -d postgres

# 2. Microservice ML
cd ml-service
pip install -r requirements.txt
python init_model.py        # génère model/model.pkl si absent
python app.py               # http://localhost:5001

# 3. Backend
cd springboot
mvn spring-boot:run         # http://localhost:8080

# 4. Frontend
cd angular-soc
npm install
npm start                   # http://localhost:4200
```

---

## Comptes par défaut

| Identifiant | Mot de passe     | Rôle      | Droits |
|-------------|------------------|-----------|--------|
| `admin`     | `RTS@Admin2024`  | ADMIN     | Tout — y compris gestion des utilisateurs et résolution de séquences |
| `analyste`  | `SOC@Analyste1`  | ANALYSTE  | Lecture + acquittement des alertes + injection d'événements |
| `viewer`    | `RTS@Viewer99`   | VIEWER    | Lecture seule |

> Les comptes peuvent changer leur propre mot de passe via l'icône 🔑 de la barre supérieure.

---

## Modèle de détection (ML)

Détection hybride à **deux étages** (`model.pkl`, version `3.0-hybrid`) —
documentation technique complète : **[docs/IA_DETECTION_ANOMALIES.md](docs/IA_DETECTION_ANOMALIES.md)**.

1. **Étage non supervisé** : Isolation Forest (300 arbres) + Local Outlier Factor (k=20)
   entraînés sur une baseline de trafic **normal** (14 jours) → 2 scores d'anomalie standardisés.
2. **Étage supervisé** : régression logistique (méta-classifieur) qui **fusionne** ces scores
   avec des indicateurs métier IT/OT → **probabilité d'attaque calibrée et déterministe**.
- **15 features** documentées (débit, rareté comportementale, direction IT→OT, ports sensibles…).
- **Sévérités** dérivées de la probabilité : `NORMAL` (<45) / `MOYEN` (≥45) / `CRITIQUE` (≥75).

**Performances** (jeu de test indépendant de 1 296 événements, 6 familles d'attaques ATT&CK) :
ROC-AUC **0.9999**, PR-AUC **0.9995**, et au seuil CRITIQUE **précision 99.3 % · rappel 98.4 % ·
F1 98.9 % · FPR 0.2 %**. Métriques exposées en direct via `GET /api/ml/metrics`.

> Pipeline d'entraînement reproductible : `docker compose run --rm flask-ml python train.py`
> (génère `model.pkl`, `baseline_stats.json`, `training_report.json`).

### Corrélation en séquences d'attaque

Le backend regroupe les alertes **CRITIQUES** d'une même IP source dans une fenêtre glissante
(**120 s**). À partir de **5 alertes critiques**, une `AttackSequence` est créée avec :

- les **phases réelles observées** (kill-chain) déduites des types d'attaque rencontrés :

  | Type d'attaque       | Phase kill-chain     |
  |----------------------|----------------------|
  | `Port_Scan`          | Reconnaissance       |
  | `RDP_BruteForce`     | Accès_Initial        |
  | `SMB_AdminShares`    | Mouvement_Latéral    |
  | `Data_Exfiltration`  | Exfiltration         |
  | `Ransomware`         | Impact               |
  | *(inconnu)*          | Anomalie             |

- le **score maximum réel** observé dans la fenêtre et le nombre d'alertes corrélées.

---

## API REST

Toutes les routes (sauf `/api/auth/login` et `/api/stats`) exigent un en-tête
`Authorization: Bearer <jwt>`.

### Authentification
| Méthode | Route                  | Rôle requis | Description |
|---------|------------------------|-------------|-------------|
| POST    | `/api/auth/login`      | public      | Authentification → JWT (24 h) |
| GET     | `/api/auth/me`         | authentifié | Profil de l'utilisateur courant |

### Événements & alertes
| Méthode | Route                              | Rôle requis        | Description |
|---------|------------------------------------|--------------------|-------------|
| POST    | `/api/events`                      | ADMIN, ANALYSTE    | Injecter un événement (scoré par le ML) |
| POST    | `/api/events/batch`                | ADMIN, ANALYSTE    | Injecter une liste d'événements |
| GET     | `/api/alerts?limit=50`             | authentifié        | Dernières alertes (liste simple, dashboard) |
| GET     | `/api/alerts/page?page=0&size=25&severity=&acknowledged=` | authentifié | Journal **paginé** avec filtres serveur |
| GET     | `/api/alerts/export?format=csv\|pdf&severity=&acknowledged=` | authentifié | **Export** CSV ou PDF du journal filtré |
| PATCH   | `/api/alerts/{id}/acknowledge`     | ADMIN, ANALYSTE    | Acquitter une alerte |
| GET     | `/api/stats`                       | public (health)    | KPIs du dashboard |

> **Pagination** : `/api/alerts/page` renvoie une enveloppe
> `{ content, totalElements, totalPages, page, size }` triée par date décroissante.
> Les filtres `severity` (`CRITIQUE`/`MOYEN`) et `acknowledged` (`true`/`false`) sont appliqués
> côté serveur. **Export** : l'export reprend les mêmes filtres (jusqu'à 10 000 lignes), CSV
> compatible Excel (BOM UTF-8, séparateur `;`) ou rapport PDF paysage généré via OpenPDF.

### Séquences
| Méthode | Route                            | Rôle requis | Description |
|---------|----------------------------------|-------------|-------------|
| GET     | `/api/sequences`                 | authentifié | 20 dernières séquences |
| PATCH   | `/api/sequences/{id}/resolve`    | ADMIN       | Marquer une séquence comme résolue |

### Gestion des utilisateurs
| Méthode | Route                                   | Rôle requis | Description |
|---------|-----------------------------------------|-------------|-------------|
| GET     | `/api/users`                            | ADMIN       | Lister les comptes |
| POST    | `/api/users`                            | ADMIN       | Créer un compte |
| PATCH   | `/api/users/{id}`                       | ADMIN       | Modifier rôle / statut / note |
| POST    | `/api/users/{id}/reset-password`        | ADMIN       | Réinitialiser un mot de passe |
| DELETE  | `/api/users/{id}`                       | ADMIN       | Supprimer un compte |
| POST    | `/api/users/me/change-password`         | authentifié | Changer son propre mot de passe |

Les erreurs métier sont normalisées par `GlobalExceptionHandler`
(401 / 404 / 409 / 400) avec un corps `{ "error": "<message>" }`.

---

## Sécurité

- **JWT HS256** (24 h), secret configurable via la variable d'environnement `JWT_SECRET`.
- Mots de passe hachés en **BCrypt**.
- Filtre `JwtFilter` + `SecurityConfig` (sessions *stateless*) côté backend.
- Côté frontend : intercepteur JWT, **déconnexion automatique sur 401**, gardes de route
  (`authGuard`, `adminGuard`).
- Le compte `admin` principal ne peut être ni supprimé ni désactivé.

---

## Tests

Tests unitaires backend (JUnit 5 + Mockito) :

```bash
cd springboot
mvn test
```

Couvrent : génération/validation des JWT, règles de validation et de sécurité des utilisateurs,
mapping des phases de la kill-chain et sérialisation JSON des séquences.

---

## Structure du projet

```
.
├── angular-soc/      # Frontend Angular 17 (standalone components, signals)
├── springboot/       # Backend Spring Boot 3.3 (Java 21)
├── ml-service/       # Microservice Flask (scikit-learn)
├── notebooks/        # Entraînement du modèle + rapport
└── docker-compose.yml
```

---

*UCAD / ESP — M2 GLSI · Projet RTS CyberDéfense*
