const fs = require("fs");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  ImageRun, Footer, Header, AlignmentType, LevelFormat, TableOfContents,
  HeadingLevel, BorderStyle, WidthType, ShadingType, VerticalAlign,
  PageNumber, PageBreak, TabStopType, TabStopPosition,
} = require("docx");

const FIG = "C:/Users/Toor/Documents/M2_SEMESTRE_1/M2_SEMESTRE_1/rts_cybersec-bon-bon-bon/rts_cybersec-bon-bon-bon/docs/figures";
const OUT = "C:/Users/Toor/Desktop/Memoire_SOC_RTS_Ansoumane_CAMARA.docx";

const NAVY = "0A2540", BLUE = "00557A", ACCENT = "0086B3", GREY = "555555";

// ── Helpers ────────────────────────────────────────────────────────────────
const P = (text, opts = {}) => new Paragraph({
  alignment: opts.align || AlignmentType.JUSTIFIED,
  spacing: { after: opts.after ?? 140, line: 276, ...(opts.before ? { before: opts.before } : {}) },
  children: Array.isArray(text) ? text : [new TextRun({ text, italics: opts.italics, bold: opts.bold, color: opts.color, size: opts.size })],
});

const H1 = (text) => new Paragraph({
  heading: HeadingLevel.HEADING_1, pageBreakBefore: true,
  spacing: { before: 120, after: 220 },
  children: [new TextRun({ text, bold: true, color: NAVY })],
});
const H2 = (text) => new Paragraph({
  heading: HeadingLevel.HEADING_2, spacing: { before: 240, after: 120 },
  children: [new TextRun({ text, bold: true, color: BLUE })],
});
const H3 = (text) => new Paragraph({
  heading: HeadingLevel.HEADING_3, spacing: { before: 160, after: 100 },
  children: [new TextRun({ text, bold: true, color: ACCENT })],
});
const BUL = (text) => new Paragraph({
  numbering: { reference: "bul", level: 0 }, alignment: AlignmentType.JUSTIFIED,
  spacing: { after: 70, line: 270 },
  children: Array.isArray(text) ? text : [new TextRun(text)],
});
const r = (t, o = {}) => new TextRun({ text: t, bold: o.b, italics: o.i, color: o.c, size: o.s });

function fig(file, caption, w, h) {
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER, spacing: { before: 160, after: 40 },
      children: [new ImageRun({
        type: "png", data: fs.readFileSync(`${FIG}/${file}`),
        transformation: { width: w, height: h },
        altText: { title: caption, description: caption, name: file },
      })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER, spacing: { after: 200 },
      children: [new TextRun({ text: caption, italics: true, size: 18, color: GREY })],
    }),
  ];
}

// Code block (monospace, fond gris clair, dans une cellule unique)
function codeBlock(lines) {
  const border = { style: BorderStyle.SINGLE, size: 1, color: "D6DEE4" };
  const cell = new TableCell({
    width: { size: 9360, type: WidthType.DXA },
    shading: { fill: "F4F7F9", type: ShadingType.CLEAR, color: "auto" },
    borders: { top: border, bottom: border, left: border, right: border },
    margins: { top: 120, bottom: 120, left: 170, right: 120 },
    children: lines.map(l => {
      const t = (l || "").replace(/\t/g, "    ");
      const isComment = /^\s*[!#]/.test(t);
      return new Paragraph({ spacing: { after: 0, line: 234 }, children: [
        new TextRun({ text: t.length ? t : " ", font: "Consolas", size: 16,
          color: isComment ? "1F7A4D" : "12303F" })] });
    }),
  });
  return new Table({ width: { size: 9360, type: WidthType.DXA }, columnWidths: [9360],
    rows: [new TableRow({ children: [cell] })] });
}

// Table builder
function tbl(headers, rows, widths) {
  const total = widths.reduce((a, b) => a + b, 0);
  const border = { style: BorderStyle.SINGLE, size: 1, color: "BBBBBB" };
  const borders = { top: border, bottom: border, left: border, right: border };
  const mkCell = (txt, w, opts = {}) => new TableCell({
    borders, width: { size: w, type: WidthType.DXA },
    shading: opts.head ? { fill: NAVY, type: ShadingType.CLEAR, color: "auto" } : undefined,
    margins: { top: 60, bottom: 60, left: 110, right: 110 },
    verticalAlign: VerticalAlign.CENTER,
    children: [new Paragraph({
      alignment: opts.center ? AlignmentType.CENTER : AlignmentType.LEFT,
      spacing: { after: 0, line: 252 },
      children: [new TextRun({ text: txt, bold: opts.head || opts.b, color: opts.head ? "FFFFFF" : undefined, size: 19 })],
    })],
  });
  const headRow = new TableRow({ tableHeader: true, children: headers.map((h, i) => mkCell(h, widths[i], { head: true, center: true })) });
  const bodyRows = rows.map(row => new TableRow({
    children: row.map((c, i) => mkCell(String(c), widths[i], { center: i > 0 && typeof c !== "undefined" })),
  }));
  return new Table({ width: { size: total, type: WidthType.DXA }, columnWidths: widths, rows: [headRow, ...bodyRows] });
}

const spacer = (n = 1) => Array.from({ length: n }, () => new Paragraph({ children: [new TextRun("")] }));

// ── Title page ───────────────────────────────────────────────────────────
const titlePage = [
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 }, children: [r("UNIVERSITÉ CHEIKH ANTA DIOP DE DAKAR (UCAD)", { b: true, c: NAVY, s: 26 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 }, children: [r("ÉCOLE SUPÉRIEURE POLYTECHNIQUE (ESP)", { b: true, c: BLUE, s: 24 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [r("Master 2 — Génie Logiciel et Systèmes d'Information (GLSI)", { i: true, s: 22 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, border: { top: { style: BorderStyle.SINGLE, size: 6, color: ACCENT, space: 6 }, bottom: { style: BorderStyle.SINGLE, size: 6, color: ACCENT, space: 6 } }, spacing: { before: 200, after: 200 }, children: [] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [r("MÉMOIRE DE FIN D'ÉTUDES", { b: true, s: 30, c: NAVY })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 300 }, children: [
    r("Détection d'anomalies réseau par intelligence artificielle pour la sécurisation des environnements hybrides IT/OT : ", { b: true, s: 26 }),
    r("application à la Radiodiffusion Télévision Sénégalaise (RTS)", { b: true, s: 26, c: BLUE }),
  ] }),
  new Paragraph({ alignment: AlignmentType.CENTER, border: { top: { style: BorderStyle.SINGLE, size: 6, color: ACCENT, space: 6 }, bottom: { style: BorderStyle.SINGLE, size: 6, color: ACCENT, space: 6 } }, spacing: { before: 200, after: 240 }, children: [] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 }, children: [r("Présenté et soutenu par :", { s: 22 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [r("Ansoumane CAMARA", { b: true, s: 28, c: NAVY })] }),
  tbl(["Rôle", "Membre du jury", "Grade"], [
    ["Président", "…", "…"], ["Rapporteur", "…", "…"], ["Examinateur", "…", "…"],
    ["Encadrant", "…", "…"], ["Directeur de mémoire", "…", "…"], ["Maître de stage", "…", "…"],
  ], [2600, 4200, 2360]),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 320 }, children: [r("Année universitaire : 2025 – 2026", { b: true, s: 22, c: GREY })] }),
];

// ── Acronyms table ───────────────────────────────────────────────────────
const acronyms = [
  ["IT", "Information Technology — réseau bureautique/informatique de gestion"],
  ["OT", "Operational Technology — systèmes de production et de diffusion"],
  ["SOC", "Security Operations Center — centre des opérations de sécurité"],
  ["IA / ML", "Intelligence Artificielle / Machine Learning (apprentissage automatique)"],
  ["NTA", "Network Traffic Analysis — analyse du trafic réseau"],
  ["IForest", "Isolation Forest — forêt d'isolement (détecteur d'anomalies)"],
  ["LOF", "Local Outlier Factor — facteur d'aberration locale"],
  ["ROC / AUC", "Receiver Operating Characteristic / Area Under Curve"],
  ["PR-AUC", "Area Under the Precision-Recall Curve (average precision)"],
  ["FPR", "False Positive Rate — taux de faux positifs"],
  ["RBAC", "Role-Based Access Control — contrôle d'accès par rôle"],
  ["JWT", "JSON Web Token — jeton d'authentification signé"],
  ["VLAN", "Virtual Local Area Network — réseau local virtuel"],
  ["NDI", "Network Device Interface — vidéo sur IP"],
  ["SPAN", "Switched Port Analyzer — port miroir de capture passive"],
  ["ATT&CK", "Adversarial Tactics, Techniques & Common Knowledge (MITRE)"],
  ["API", "Application Programming Interface"],
];

// ════════════════════════════════════════════════════════════════════════
//  CONTENT
// ════════════════════════════════════════════════════════════════════════
const children = [];
children.push(...titlePage);

// Résumé
children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: true, children: [r("RÉSUMÉ", { b: true, c: NAVY })] }));
children.push(P("La convergence des réseaux informatiques (IT) et des technologies opérationnelles (OT) dans l'industrie audiovisuelle élargit considérablement la surface d'attaque des infrastructures de diffusion, par nature critiques. Les défenses périmétriques classiques (pare-feu à règles statiques, détection par signatures) échouent à reconnaître les comportements malveillants furtifs — notamment les mouvements latéraux d'un poste bureautique compromis vers les serveurs de production. Ce mémoire conçoit, implémente et évalue un système de détection d'anomalies réseau propulsé par l'intelligence artificielle, spécifiquement adapté à l'environnement de la Radiodiffusion Télévision Sénégalaise (RTS) et à sa contrainte absolue de continuité de service."));
children.push(P("La solution repose sur une détection hybride à deux étages : (i) un étage non supervisé combinant Isolation Forest et Local Outlier Factor, qui modélise la normalité du trafic sans étiquettes d'attaque ; (ii) un étage supervisé de régression logistique qui fusionne et calibre les scores d'anomalie en une probabilité d'attaque exploitable. Le prototype, conteneurisé, articule un tableau de bord SOC (Angular), une API de corrélation (Spring Boot), un microservice de scoring (Flask/scikit-learn) et une base PostgreSQL. Évalué sur un jeu de test indépendant de 1 296 événements couvrant six tactiques d'attaque inspirées de MITRE ATT&CK, le modèle atteint une aire sous la courbe ROC de 0,9999, un rappel de 98,4 % et un taux de faux positifs de 0,2 % au seuil critique, tout en classant correctement le trafic légitime inter-VLAN comme normal."));
children.push(P([r("Mots-clés : ", { b: true }), r("cybersécurité, IT/OT, détection d'anomalies, apprentissage automatique non supervisé, Isolation Forest, LOF, SOC, broadcast sur IP.", { i: true })]));

// TOC
children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: true, children: [r("TABLE DES MATIÈRES", { b: true, c: NAVY })] }));
children.push(new TableOfContents("Sommaire", { hyperlink: true, headingStyleRange: "1-3" }));

// Liste des figures / tableaux
children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: true, children: [r("LISTE DES FIGURES", { b: true, c: NAVY })] }));
["Figure 1 — Architecture en couches du prototype SOC (production vs. validé)",
 "Figure 2 — Chaîne de détection hybride à deux étages",
 "Figure 3 — Courbe ROC du détecteur",
 "Figure 4 — Courbe précision-rappel",
 "Figure 5 — Matrice de confusion au seuil critique",
 "Figure 6 — Importance des variables du méta-classifieur",
 "Figure 7 — Distribution de la probabilité d'attaque",
 "Figure 8 — Architecture réseau cible : capture passive via port miroir (SPAN)"].forEach(t => children.push(P(t, { after: 60 })));

children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: true, children: [r("LISTE DES TABLEAUX", { b: true, c: NAVY })] }));
["Tableau 1 — Acteurs et parties prenantes",
 "Tableau 2 — Pile technologique du prototype",
 "Tableau 3 — Caractéristiques (features) du modèle",
 "Tableau 4 — Taxonomie des attaques simulées (MITRE ATT&CK)",
 "Tableau 5 — Découpage des données (méthodologie anti-fuite)",
 "Tableau 6 — Performances aux différents seuils de décision",
 "Tableau 7 — Rappel par type d'attaque",
 "Tableau 8 — Coefficients appris du méta-classifieur"].forEach(t => children.push(P(t, { after: 60 })));

// Acronymes
children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: true, children: [r("LISTE DES ACRONYMES", { b: true, c: NAVY })] }));
children.push(tbl(["Sigle", "Signification"], acronyms, [1800, 7560]));

// ── INTRODUCTION ──────────────────────────────────────────────────────────
children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: true, children: [r("INTRODUCTION GÉNÉRALE", { b: true, c: NAVY })] }));
children.push(P("La transformation numérique redéfinit en profondeur les infrastructures critiques, et l'industrie audiovisuelle n'échappe pas à cette dynamique. Historiquement cloisonnés, les réseaux informatiques de gestion (IT) et les technologies opérationnelles (OT) dédiées à la production et à la diffusion convergent désormais sur des réseaux IP standards. Cette interconnexion optimise les flux de travail mais expose des équipements de diffusion névralgiques à des cybermenaces de plus en plus sophistiquées."));
children.push(P("Face à la prolifération d'attaques furtives et aux techniques de mouvement latéral, les approches de sécurité traditionnelles — pare-feu à règles statiques et détection par signatures — montrent leurs limites : elles ne savent pas distinguer un comportement métier légitime d'un usage détourné du même protocole. L'analyse comportementale par intelligence artificielle offre une réponse complémentaire en apprenant la « normalité » du réseau pour en détecter les déviations."));
children.push(P("La Radiodiffusion Télévision Sénégalaise (RTS), infrastructure d'importance vitale, constitue notre cadre d'application. Sa contrainte cardinale — une continuité de service et une latence des flux audiovisuels intangibles — interdit toute solution intrusive et oriente naturellement le choix vers une détection passive et intelligente. L'objectif de ce travail est de concevoir une architecture de sécurité adaptée et de démontrer qu'une analyse comportementale propulsée par l'IA permet d'identifier les menaces avant qu'elles n'atteignent les serveurs de diffusion."));
children.push(P("Ce mémoire s'organise en quatre chapitres. Le chapitre 1 dresse l'état des lieux du projet : structure d'accueil, contexte de la convergence IT/OT, problématique et méthodologie. Le chapitre 2 conduit l'étude des besoins et formalise le cahier des charges. Le chapitre 3 présente la conception et l'architecture de la solution, du choix d'acquisition des données à la modélisation de l'IA. Le chapitre 4 expose le protocole expérimental, les résultats de détection et leur discussion critique. Une conclusion dégage les apports, les limites et les perspectives."));

// ════════════════════════════ CHAPITRE 1 ════════════════════════════════
children.push(H1("CHAPITRE 1 — PRÉSENTATION GÉNÉRALE"));
children.push(P("Ce premier chapitre pose les fondements de l'étude. Il présente la structure d'accueil, la Radiodiffusion Télévision Sénégalaise (RTS), contextualise les enjeux de la convergence IT/OT dans l'audiovisuel, formule la problématique de sécurité des réseaux hybrides, puis énonce les objectifs et la démarche méthodologique."));

children.push(H2("1.1. Présentation de la structure d'accueil : la RTS"));
children.push(P("La Radiodiffusion Télévision Sénégalaise (RTS) est l'entité publique chargée des services de radio et de télévision au Sénégal. En tant qu'infrastructure étatique d'importance vitale, elle assure une mission d'information, d'éducation et de divertissement. La continuité de service y est un impératif : toute interruption de diffusion aurait des répercussions institutionnelles, économiques et sociales. Le vieillissement de certains équipements et la multiplication des chaînes poussent la RTS à engager une transition numérique de fond."));

children.push(H2("1.2. Contexte : la convergence IT/OT dans la diffusion"));
children.push(P("Pendant des décennies, les systèmes informatiques de gestion (IT) sont restés séparés des systèmes de production et de diffusion (OT) ; le transport vidéo/audio s'effectuait sur des liaisons dédiées telles que le SDI (Serial Digital Interface). Pour des raisons de flexibilité, de réduction des coûts et d'optimisation des flux, l'industrie a opéré une transition majeure vers la diffusion sur IP (broadcast over IP). Les standards récents — SMPTE ST 2110, NDI, Dante — véhiculent désormais l'audio, la vidéo et les données de contrôle sur des réseaux Ethernet standards, fusionnant les environnements IT et OT."));
children.push(P("Concrètement, un monteur peut accéder depuis un poste IT aux serveurs de production OT. Si cette interconnexion décuple la productivité, elle crée une passerelle critique entre le réseau d'entreprise — exposé à Internet — et les systèmes de diffusion névralgiques."));

children.push(H2("1.3. Problématique de la sécurité des réseaux hybrides"));
children.push(P("Les équipements OT (serveurs de playout, encodeurs, grilles de commutation vidéo) sont optimisés pour la performance et la haute disponibilité en temps réel, souvent au détriment de la sécurité : protocoles en clair, systèmes d'exploitation difficiles à mettre à jour, impossibilité d'installer des agents de sécurité lourds susceptibles d'introduire de la latence."));
children.push(P([r("La problématique centrale s'énonce ainsi : ", {}), r("comment renforcer la sécurité des équipements OT de la RTS contre les attaques provenant du réseau IT, sans altérer la continuité ni la latence des flux vidéo et audio ?", { b: true, i: true })]));
children.push(P("Les pare-feu traditionnels, reposant sur des règles statiques (filtrage par IP ou par port), peinent à interpréter le comportement légitime des protocoles métiers de l'audiovisuel. Si un poste IT légitime est compromis, le pare-feu laisse passer le trafic malveillant vers l'OT dès lors que l'IP source et le port sont « de confiance ». Face à un ransomware se propageant latéralement du poste d'un journaliste jusqu'à la régie, la détection par signatures connues s'avère inopérante."));

children.push(H2("1.4. Objectifs du mémoire"));
children.push(P("L'objectif principal est de concevoir, déployer et valider une solution de cyberdéfense propulsée par l'IA, adaptée à l'environnement hybride de la RTS. Il se décline en sous-objectifs :"));
children.push(BUL([r("Acquisition passive : ", { b: true }), r("définir une chaîne de détection hors-bande (port SPAN / extraction de métadonnées) garantissant une latence nulle sur les flux de diffusion.")]));
children.push(BUL([r("Modélisation par IA : ", { b: true }), r("développer un modèle capable d'assimiler le comportement normal du réseau et de détecter les déviations, sans dépendre d'un corpus d'attaques étiquetées.")]));
children.push(BUL([r("Calibration et explicabilité : ", { b: true }), r("produire une probabilité d'attaque déterministe et interprétable, exploitable par un analyste SOC.")]));
children.push(BUL([r("Validation expérimentale : ", { b: true }), r("éprouver la solution face à des scénarios d'attaque réalistes et en quantifier les performances par des métriques reconnues.")]));

children.push(H2("1.5. Démarche méthodologique"));
children.push(P("La démarche, scientifique et technique, s'articule en quatre phases : (1) audit et modélisation — analyse du réseau, identification des actifs critiques et des vecteurs d'attaque ; (2) conception — choix technologiques et design de l'architecture hybride ; (3) implémentation et apprentissage — développement du prototype et entraînement du modèle sur une baseline comportementale ; (4) validation — expérimentation contrôlée, mesure des performances et analyse critique des résultats."));
children.push(P("Conclusion du chapitre. Ce chapitre a posé le cadre de l'étude et mis en évidence l'inadéquation des défenses classiques face aux réseaux hybrides. Le chapitre suivant approfondit l'analyse des besoins.", { italics: true }));

// ════════════════════════════ CHAPITRE 2 ════════════════════════════════
children.push(H1("CHAPITRE 2 — ÉTUDE DES BESOINS"));
children.push(P("La conception d'une solution de cybersécurité efficace exige une compréhension fine de son environnement de déploiement et des attentes des parties prenantes. Ce chapitre identifie les acteurs, analyse l'existant et formalise les besoins fonctionnels et non fonctionnels."));

children.push(H2("2.1. Acteurs et parties prenantes"));
children.push(tbl(["Acteur", "Rôle et attentes"], [
  ["Administrateur / analyste SOC", "Utilisateur final du tableau de bord ; exige une visibilité temps réel et des alertes contextualisées pour réagir promptement."],
  ["Ingénieurs et techniciens OT", "Garants des équipements de diffusion ; leur préoccupation absolue est la continuité de service : la solution ne doit introduire aucune latence."],
  ["Moteur d'IA (acteur système)", "Composant logiciel autonome : analyse les flux en continu, modélise les comportements et déclenche des alertes sans intervention préalable."],
  ["Direction / RSSI", "Pilotage de la posture de sécurité, conformité et reporting."],
], [3000, 6360]));
children.push(P("Tableau 1 — Acteurs et parties prenantes.", { italics: true, size: 18, after: 160, align: AlignmentType.CENTER }));

children.push(H2("2.2. Analyse de la sécurité existante"));
children.push(P("La sécurisation actuelle repose sur une approche périmétrique : IT et OT sont cloisonnés par des VLAN, avec un pare-feu à états filtrant les communications inter-zones. Cette architecture présente trois vulnérabilités critiques :"));
children.push(BUL([r("Filtrage aveugle au contexte applicatif : ", { b: true }), r("les ports nécessaires aux transferts de médias (SMB, FTP, RDP, SSH) étant ouverts, un poste IT compromis voit son trafic malveillant relayé vers l'OT, l'IP et le port étant jugés de confiance.")]));
children.push(BUL([r("Absence d'agent sur les terminaux OT : ", { b: true }), r("les serveurs de diffusion ne supportent pas les agents EDR lourds, par contrainte de latence.")]));
children.push(BUL([r("Manque de visibilité interne (trafic Est-Ouest) : ", { b: true }), r("les anomalies internes — exfiltration massive à 3 h du matin, balayage de ports — passent sous les radars.")]));

children.push(H2("2.3. Besoins fonctionnels"));
children.push(BUL([r("Capture et analyse du trafic (NTA) : ", { b: true }), r("ingérer et analyser en continu les communications entre et au sein des zones IT et OT.")]));
children.push(BUL([r("Analyse comportementale non supervisée : ", { b: true }), r("modéliser le comportement sain du réseau sans configuration manuelle de règles.")]));
children.push(BUL([r("Détection en temps réel : ", { b: true }), r("identifier et signaler toute déviation par rapport au modèle.")]));
children.push(BUL([r("Alertes contextualisées : ", { b: true }), r("fournir un score de criticité, une probabilité d'attaque et une explication lisible.")]));
children.push(BUL([r("Corrélation en séquences : ", { b: true }), r("regrouper les alertes d'une même source en une séquence d'attaque reconstituant la kill-chain.")]));
children.push(BUL([r("Gestion des accès : ", { b: true }), r("authentification et contrôle d'accès par rôle (administrateur, analyste, observateur).")]));

children.push(H2("2.4. Besoins non fonctionnels"));
children.push(BUL([r("Transparence et innocuité (impact zéro) : ", { b: true }), r("analyse strictement passive (port miroir / SPAN) afin de n'induire aucune latence — critère le plus critique.")]));
children.push(BUL([r("Scalabilité : ", { b: true }), r("absorber les volumes croissants induits par la HD sur IP (SMPTE ST 2110) sans dégradation.")]));
children.push(BUL([r("Déterminisme et auditabilité : ", { b: true }), r("des scores reproductibles, non aléatoires, traçables.")]));
children.push(BUL([r("Confidentialité et intégrité : ", { b: true }), r("stockage sécurisé des journaux et métadonnées.")]));
children.push(P("Conclusion du chapitre. Ce diagnostic établit la nécessité de dépasser la sécurité périmétrique par une surveillance passive couplée à une analyse comportementale intelligente. Ce cahier des charges fonde le chapitre suivant.", { italics: true }));

// ════════════════════════════ CHAPITRE 3 ════════════════════════════════
children.push(H1("CHAPITRE 3 — CONCEPTION ET ARCHITECTURE DE LA SOLUTION"));
children.push(P("Ce chapitre détaille la solution retenue. Il distingue clairement la cible de déploiement en production de la RTS — fondée sur une acquisition passive — et le prototype effectivement implémenté et validé dans ce mémoire."));

children.push(H2("3.1. Principe directeur : une acquisition passive « hors-bande »"));
children.push(P("Pour respecter l'exigence d'impact zéro, l'architecture cible opère hors-bande (out-of-band). Le trafic inter-VLAN est dupliqué via un port miroir (SPAN) vers une interface d'écoute. Une sonde de métadonnées (de type Zeek) journalise les transactions réseau (connexions SMB, RDP, requêtes DNS, flux HTTP, sessions vidéo) sans inspection profonde des paquets vidéo, coûteuse et inutile. Seules les métadonnées pertinentes — couple IP source/destination, protocole, port, volumétrie, durée, horodatage, VLAN — sont extraites et transmises au moteur de détection. Ce principe garantit l'absence totale d'interférence avec les flux de diffusion."));

children.push(H2("3.2. Architecture technique du prototype implémenté"));
children.push(P("Le prototype, entièrement conteneurisé avec Docker Compose, matérialise le moteur de détection et le centre d'opérations de sécurité (SOC). Il est organisé en quatre services découplés :"));
children.push(tbl(["Couche", "Technologie", "Rôle"], [
  ["Présentation (SOC)", "Angular 17 + Material", "Tableau de bord temps réel : KPIs, journal d'alertes paginé, séquences d'attaque, gestion des utilisateurs, export CSV/PDF."],
  ["API / corrélation", "Spring Boot 3.3 (Java 21)", "Ingestion des événements, appel du moteur ML, persistance, authentification JWT, RBAC, corrélation en séquences."],
  ["Moteur d'IA", "Flask + scikit-learn 1.5", "Scoring des événements : modèle hybride Isolation Forest + LOF + régression logistique."],
  ["Persistance", "PostgreSQL 16", "Événements réseau, alertes, séquences, comptes utilisateurs."],
], [2200, 2700, 4460]));
children.push(P("Tableau 2 — Pile technologique du prototype.", { italics: true, size: 18, after: 160, align: AlignmentType.CENTER }));
children.push(P("La communication est strictement orientée : le frontend ne parle qu'à l'API Spring Boot (jeton JWT), qui seule interroge le microservice ML et la base. En cas d'indisponibilité du moteur ML, l'API applique un repli dégradé sans interrompre le SOC. Les trois rôles — administrateur, analyste, observateur — encadrent finement les droits (lecture seule, acquittement d'alertes, injection d'événements, gestion des comptes)."));

children.push(H2("3.3. Acquisition et jeu de données"));
children.push(P("En production, le moteur consomme les métadonnées de la sonde passive (§3.1). Pour la validation, et faute de captures réelles partageables, un simulateur reproduit fidèlement le trafic IT/OT de la RTS à partir de sa topologie (postes journalistes/monteurs et serveur de fichiers en IT ; serveurs de playout, régie et encodeurs NDI en OT). Le simulateur génère aussi bien le trafic légitime — transferts de rushes SMB IT→OT, flux NDI OT↔OT, navigation et DNS — que des scénarios d'attaque étiquetés. Ce dispositif alimente exactement le même format d'événement que la sonde, garantissant la transférabilité du modèle vers le déploiement réel."));

children.push(H2("3.4. Modélisation de l'IA : détection hybride à deux étages"));
children.push(P("Le cœur intelligent est un détecteur d'anomalies hybride, conçu pour ne pas dépendre d'un grand corpus d'attaques étiquetées tout en fournissant une décision calibrée. La figure 2 en résume la chaîne : ingénierie de 15 caractéristiques → standardisation → Isolation Forest et LOF → scores standardisés → méta-classifieur logistique → probabilité d'attaque → seuils de sévérité."));
children.push(H3("3.4.1. Étage non supervisé (Isolation Forest + LOF)"));
children.push(P("Deux détecteurs sont entraînés uniquement sur le trafic normal. L'Isolation Forest (300 arbres, contamination 0,02) isole les points anormaux par des partitions aléatoires : une anomalie, située en zone peu dense, est isolée par un chemin court. Le Local Outlier Factor (k = 20) compare la densité locale d'un point à celle de ses voisins et capte les anomalies locales que la partition globale peut manquer. Les deux sont complémentaires. Leurs scores bruts sont standardisés (centrés-réduits) sur la distribution du trafic normal : un score élevé signifie « nettement plus anormal que l'usage habituel »."));
children.push(H3("3.4.2. Caractéristiques (features)"));
children.push(P("Quinze caractéristiques de base, issues d'un module unique partagé entre l'entraînement et l'inférence (zéro dérive), décrivent chaque événement :"));
children.push(tbl(["Famille", "Caractéristiques"], [
  ["Service", "port normalisé, entropie du port, port sensible/administration"],
  ["Volumétrie", "octets (log), durée (log), débit octets/seconde (log), petit paquet (scan)"],
  ["Comportement", "rareté de la paire IP:port, rareté du couple (heure, port)"],
  ["Topologie IT/OT", "franchissement de VLAN, destination OT, direction IT→OT"],
  ["Temporel", "heure normalisée, activité nocturne"],
  ["Protocole", "score de risque ordinal (RDP/SSH > SMB > FTP > NDI > DNS > HTTP)"],
], [2300, 7060]));
children.push(P("Tableau 3 — Caractéristiques du modèle.", { italics: true, size: 18, after: 160, align: AlignmentType.CENTER }));
children.push(H3("3.4.3. Étage supervisé (méta-classifieur calibré)"));
children.push(P("Une régression logistique fusionne les deux scores d'anomalie standardisés avec quelques indicateurs métier (direction IT→OT, activité nocturne, paire inconnue, protocole sensible vers OT) et produit la probabilité d'attaque P(attaque) = σ(w·x + b). Entraînée avec pondération équilibrée des classes, elle fournit une probabilité calibrée et déterministe — apparentée au calibrage de Platt. Les indicateurs métier deviennent ainsi des variables dont le poids est appris sur données, et non des bonus arbitraires. Le score affiché (0–100) vaut round(100 × P(attaque))."));

children.push(H2("3.5. Décision, sévérités et corrélation en séquences"));
children.push(P("La probabilité est convertie en trois niveaux de sévérité : NORMAL (score < 45), MOYEN (45 ≤ score < 75) et CRITIQUE (score ≥ 75, déclenchant une alerte). L'API corrèle ensuite les alertes critiques d'une même IP source dans une fenêtre glissante de 120 secondes ; au-delà de cinq alertes, une séquence d'attaque est constituée. Les phases réellement observées sont mappées sur la kill-chain (reconnaissance, accès initial, mouvement latéral, exfiltration, commande et contrôle), offrant à l'analyste une lecture immédiate de la progression de l'attaque."));

children.push(H2("3.6. Explicabilité et sécurité applicative"));
children.push(P("Chaque prédiction est accompagnée d'une explication lisible (franchissement de VLAN, protocole sensible vers OT, activité nocturne, paire IP:port jamais observée, volume exfiltré anormal). Ces justifications sont descriptives et n'interviennent pas dans la décision, qui repose sur le modèle. Sur le plan applicatif, l'authentification s'appuie sur des jetons JWT signés (HS256) et des mots de passe hachés en BCrypt ; le contrôle d'accès par rôle distingue strictement non-authentifié (401) et accès interdit (403)."));
children.push(P("Conclusion du chapitre. La combinaison d'une acquisition passive et d'un moteur hybride apprenant offre une protection non intrusive et intelligente. Le chapitre suivant en mesure l'efficacité.", { italics: true }));

// ════════════════════════════ CHAPITRE 4 ════════════════════════════════
children.push(H1("CHAPITRE 4 — EXPÉRIMENTATION ET RÉSULTATS"));
children.push(P("Ce chapitre démontre empiriquement l'efficacité de la solution : protocole expérimental, scénario d'attaque, résultats quantitatifs et discussion critique."));

children.push(H2("4.1. Protocole expérimental"));
children.push(P("Le trafic normal correspond à quatorze jours simulés (jours ouvrés et week-ends, heures ouvrées et nuit). Neuf cents événements d'attaque étiquetés couvrent six tactiques inspirées de MITRE ATT&CK for ICS :"));
children.push(tbl(["Type d'attaque", "Tactique ATT&CK", "Signature réseau"], [
  ["Port_Scan", "Reconnaissance", "paquets minuscules, multiples ports OT"],
  ["RDP_BruteForce", "Accès initial", "RDP:3389 répété IT→OT"],
  ["SSH_BruteForce", "Accès aux identifiants", "SSH:22 répété IT→OT"],
  ["SMB_Lateral", "Mouvement latéral", "SMB:445, partages admin IT→OT"],
  ["Data_Exfiltration", "Exfiltration", "transferts massifs OT→IT, hors heures"],
  ["C2_Beacon", "Commande & contrôle", "petits paquets périodiques, ports inhabituels"],
], [2200, 2700, 4460]));
children.push(P("Tableau 4 — Taxonomie des attaques simulées.", { italics: true, size: 18, after: 140, align: AlignmentType.CENTER }));
children.push(P("Pour garantir une évaluation honnête, un découpage anti-fuite sépare strictement les données :"));
children.push(tbl(["Sous-ensemble", "Rôle", "Volume"], [
  ["normal_detector", "ajuste IForest, LOF et la baseline", "≈ 2 720"],
  ["normal_meta", "normal non vu, entraîne le méta-modèle", "≈ 1 240"],
  ["normal_test", "évaluation finale", "≈ 990"],
  ["attack_meta", "attaques, entraîne le méta-modèle", "≈ 590"],
  ["attack_test", "évaluation finale", "≈ 306"],
], [3000, 4860, 1500]));
children.push(P("Tableau 5 — Découpage des données.", { italics: true, size: 18, after: 140, align: AlignmentType.CENTER }));
children.push(P("Les détecteurs ne voient jamais d'attaque ; le méta-modèle ne voit jamais le jeu de test ; les scores servant à l'entraînement du méta-modèle proviennent d'un jeu normal hors échantillon, ce qui évite tout optimisme. L'évaluation porte sur 1 296 événements indépendants et utilise des métriques indépendantes du seuil (ROC-AUC, PR-AUC) et aux points d'opération."));

children.push(H2("4.2. Scénario d'attaque"));
children.push(P("Le scénario reproduit un vecteur classique visant l'OT depuis l'IT : (1) compromission initiale d'un poste journaliste (hameçonnage) ; (2) reconnaissance par balayage de ports vers la zone OT ; (3) mouvement latéral par force brute RDP/SMB vers un serveur de playout ; (4) exécution à 3 h du matin, fenêtre de très faible activité. Surtout, les pare-feu périmétriques ne lèvent aucune alerte : les flux RDP et SMB vers l'OT sont techniquement autorisés pour la télémaintenance."));

children.push(H2("4.3. Résultats de détection"));
children.push(P("Le modèle discrimine quasi parfaitement le trafic légitime du trafic malveillant. Les courbes ROC et précision-rappel confirment la qualité du détecteur sur toute la plage de seuils."));
children.push(...fig("roc_curve.png", "Figure 3 — Courbe ROC (AUC = 0,9999).", 380, 317));
children.push(...fig("pr_curve.png", "Figure 4 — Courbe précision-rappel (AP = 0,9995).", 380, 317));
children.push(P("Aux points d'opération, les performances sont les suivantes :"));
children.push(tbl(["Seuil", "Précision", "Rappel", "F1", "FPR", "VP", "FP", "FN", "VN"], [
  ["MOYEN (0,45)", "0,987", "0,990", "0,989", "0,004", "303", "4", "3", "986"],
  ["CRITIQUE (0,75)", "0,993", "0,984", "0,989", "0,002", "301", "2", "5", "988"],
  ["F1-optimal (0,93)", "0,997", "0,984", "0,990", "0,001", "301", "1", "5", "989"],
], [1860, 1100, 940, 840, 820, 720, 720, 720, 640]));
children.push(P("Tableau 6 — Performances aux différents seuils.", { italics: true, size: 18, after: 140, align: AlignmentType.CENTER }));
children.push(...fig("confusion_matrix.png", "Figure 5 — Matrice de confusion au seuil critique.", 360, 318));
children.push(P("Le rappel par type d'attaque confirme une couverture homogène :"));
children.push(tbl(["Type d'attaque", "Rappel (@CRITIQUE)"], [
  ["Port_Scan", "100 %"], ["RDP_BruteForce", "100 %"], ["SSH_BruteForce", "100 %"],
  ["SMB_Lateral", "100 %"], ["Data_Exfiltration", "100 %"], ["C2_Beacon", "88,9 %"],
], [5000, 4360]));
children.push(P("Tableau 7 — Rappel par type d'attaque.", { italics: true, size: 18, after: 140, align: AlignmentType.CENTER }));
children.push(P("Le C2_Beacon est le plus difficile : ses petits paquets périodiques ressemblent au trafic DNS/HTTP légitime — limite attendue d'une détection volumétrique."));

children.push(H2("4.4. Démonstration de bout en bout"));
children.push(P("Le système complet, exécuté en conteneurs, a été éprouvé en conditions réalistes. L'injection de trafic légitime — y compris un transfert SMB inter-VLAN IT→OT de jour — n'a généré aucune alerte (probabilité d'attaque proche de 0 %). À l'inverse, l'injection du scénario d'attaque multi-phases a produit des alertes CRITIQUES (probabilité ≈ 100 %), y compris pour la force brute RDP que l'ancienne logique heuristique classait à tort en « moyen ». La corrélation a reconstitué la séquence reconnaissance → accès initial → mouvement latéral → exfiltration. Les mêmes prédictions, rejouées, donnent des résultats strictement identiques : le scoring est déterministe."));

children.push(H2("4.5. Discussion"));
children.push(P("L'analyse des coefficients appris est instructive et constitue un apport majeur de ce travail."));
children.push(tbl(["Variable", "Poids", "Interprétation"], [
  ["z_iforest", "+0,76", "moteur positif de la décision"],
  ["z_lof", "+0,75", "moteur positif de la décision"],
  ["unknown_pair", "+0,05", "paire inédite légèrement suspecte"],
  ["it_to_ot", "−1,05", "présent aussi dans le trafic légitime"],
  ["sensitive_to_ot", "−1,06", "non discriminant à lui seul"],
  ["is_night", "−1,46", "activité nocturne normale existante"],
  ["proto_score", "−1,74", "protocoles sensibles aussi légitimes"],
], [2400, 1300, 5660]));
children.push(P("Tableau 8 — Coefficients du méta-classifieur.", { italics: true, size: 18, after: 140, align: AlignmentType.CENTER }));
children.push(...fig("feature_importance.png", "Figure 6 — Importance des variables du méta-classifieur.", 440, 289));
children.push(P("Les scores d'anomalie (z_iforest, z_lof) dominent la décision (poids positifs), tandis que les indicateurs métier ont des poids négatifs : à score d'anomalie comparable, ces contextes (cross-VLAN, nuit, protocole sensible vers OT) sont également très présents dans le trafic légitime et ne sont donc pas discriminants en eux-mêmes. Ce résultat empirique démontre que les règles heuristiques naïves de type « cross-VLAN = attaque » sont peu fiables, et justifie une détection fondée sur la déviation comportementale apprise."));
children.push(...fig("score_distribution.png", "Figure 7 — Distribution de la probabilité d'attaque (échelle log).", 440, 289));
children.push(P("La distribution des probabilités montre une séparation nette : le trafic normal se concentre près de 0, les attaques près de 1, avec très peu d'événements dans la zone de recouvrement autour du seuil critique."));
children.push(H3("Limites de validité"));
children.push(P("Par honnêteté scientifique, il convient de souligner que ces performances quasi parfaites sont obtenues sur des données synthétiques aux signatures d'attaque marquées ; elles ne préjugent pas des performances sur trafic réel, où le recouvrement entre normal et malveillant est plus important. La validation sur des captures réelles (NetFlow, Zeek) constitue le prolongement naturel de ce travail."));
children.push(P("Conclusion du chapitre. L'expérimentation valide la supériorité de l'analyse comportementale sur le filtrage périmétrique pour détecter les mouvements latéraux, avec un taux de faux positifs très faible et un impact nul sur la diffusion.", { italics: true }));

// ════════════════════════════ CONCLUSION ════════════════════════════════
children.push(H1("CONCLUSION GÉNÉRALE ET PERSPECTIVES"));
children.push(P("La numérisation intégrale des infrastructures de télédiffusion impose de repenser des modèles de cybersécurité vieillissants. Ce mémoire a répondu à la problématique de sécurisation des réseaux hybrides IT/OT de la RTS, infrastructure critique soumise à une exigence absolue de continuité de service."));
children.push(P("Nos travaux ont d'abord établi l'inadéquation des pare-feu traditionnels face aux mouvements latéraux. Nous avons ensuite conçu, implémenté et validé une détection hybride à deux étages — Isolation Forest et LOF non supervisés, fusionnés et calibrés par une régression logistique — au sein d'un prototype SOC conteneurisé (Angular, Spring Boot, Flask, PostgreSQL). L'évaluation, méthodologiquement rigoureuse, a démontré un rappel de 98,4 %, une précision de 99,3 % et un taux de faux positifs de 0,2 % au seuil critique, tout en classant correctement le trafic métier légitime. La corrélation en séquences restitue la kill-chain, et l'ensemble fonctionne de manière passive, sans latence sur les flux audiovisuels."));
children.push(P("Deux limites encadrent ces résultats. D'une part, la phase d'apprentissage est sensible aux biais : une menace déjà active lors du profilage serait assimilée à la normalité. D'autre part, l'évaluation repose sur des données synthétiques et le système demeure passif (détection sans blocage automatique)."));
children.push(P("Trois axes de développement sont préconisés :"));
children.push(BUL([r("Validation sur trafic réel : ", { b: true }), r("ré-entraîner et éprouver le modèle sur des captures NetFlow/Zeek de production, et enrichir le C2 par des caractéristiques temporelles (périodicité, gigue des balises).")]));
children.push(BUL([r("Réponse automatisée (SOAR) : ", { b: true }), r("orchestrer une réponse — isolation d'un poste compromis — dès la détection, et intégrer des flux de Threat Intelligence ICS/SCADA.")]));
children.push(BUL([r("Robustesse et exploitation : ", { b: true }), r("gestion de la dérive de concept (ré-apprentissage périodique), validation croisée des détecteurs, et sensibilisation continue des équipes à l'hameçonnage.")]));
children.push(P("En définitive, ce travail apporte une contribution concrète à la posture de sécurité de la RTS et démontre la pertinence d'une défense proactive, intelligente et non intrusive, adaptée aux contraintes de la diffusion sur IP."));

// ════════════════════════════ RÉFÉRENCES ════════════════════════════════
children.push(H1("RÉFÉRENCES BIBLIOGRAPHIQUES"));
[
  "[1] F. T. Liu, K. M. Ting et Z.-H. Zhou, « Isolation Forest », in Proc. 8th IEEE Int. Conf. on Data Mining (ICDM), 2008, pp. 413–422.",
  "[2] M. M. Breunig, H.-P. Kriegel, R. T. Ng et J. Sander, « LOF: Identifying Density-Based Local Outliers », in Proc. ACM SIGMOD, 2000, pp. 93–104.",
  "[3] J. Platt, « Probabilistic Outputs for Support Vector Machines and Comparisons to Regularized Likelihood Methods », Advances in Large Margin Classifiers, 1999.",
  "[4] F. Pedregosa et al., « Scikit-learn: Machine Learning in Python », Journal of Machine Learning Research, vol. 12, pp. 2825–2830, 2011.",
  "[5] MITRE, « ATT&CK for Industrial Control Systems », https://attack.mitre.org/matrices/ics/ [consulté en 2026].",
  "[6] R. Langner, Robust Control System Networks: How to Achieve Reliable Control After Stuxnet. New York : Momentum Press, 2011.",
  "[7] A. Hahn et al., « Artificial Intelligence in Cyber-Physical Systems Security », IEEE Trans. Industrial Informatics, vol. 14, no 8, pp. 3582–3591, 2018.",
  "[8] S. Cheung, « Network Traffic Analysis using Zeek for Industrial Control Systems », Proc. Cybersecurity in Broadcasting Conf., 2021, pp. 112–118.",
  "[9] Société des ingénieurs SMPTE, « ST 2110: Professional Media Over Managed IP Networks », 2017.",
  "[10] The Zeek Project, « Zeek Network Security Monitor », https://zeek.org/ [consulté en 2026].",
].forEach(ref => children.push(new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 100, line: 264 }, indent: { left: 480, hanging: 480 }, children: [new TextRun({ text: ref, size: 20 })] })));

// ════════════════════════════ ANNEXES ════════════════════════════════
children.push(H1("ANNEXES"));
children.push(H2("Annexe A — Reproductibilité du modèle"));
children.push(P("Le pipeline d'entraînement est entièrement reproductible (graine fixe). L'entraînement et l'évaluation se relancent par : docker compose run --rm flask-ml python train.py. Les figures du présent mémoire sont régénérées par : docker compose run --rm flask-ml python make_figures.py. Les métriques sont exposées en direct par le service via l'endpoint /api/ml/metrics."));
children.push(H2("Annexe B — Comptes et rôles du prototype"));
children.push(tbl(["Rôle", "Droits"], [
  ["ADMIN", "Tout, y compris gestion des utilisateurs et résolution de séquences"],
  ["ANALYSTE", "Lecture, acquittement des alertes, injection d'événements"],
  ["VIEWER", "Lecture seule"],
], [2400, 6960]));
children.push(H2("Annexe C — Architecture réseau cible (RTS)"));
children.push(P("Le schéma ci-dessous présente le commutateur cœur (Aruba AOS-CX) assurant le routage inter-VLAN, les segments IT (VLAN 10) et OT (VLAN 20), ainsi que le port miroir (SPAN) qui duplique passivement le trafic vers la sonde SOC. La sonde, dotée d'une interface en mode promiscuous et sans adresse IP, ne peut rien injecter sur le réseau de production : la copie est strictement unidirectionnelle, garantissant un impact nul sur la diffusion."));
children.push(...fig("network_architecture.png", "Figure 8 — Architecture réseau cible : capture passive du trafic inter-VLAN via port miroir (SPAN).", 600, 349));

children.push(H2("Annexe D — Scripts de configuration du capteur (port miroir SPAN)"));
children.push(P("Stratégie de capture. Le trafic IT↔OT étant routé en couche 3, on mirroir la liaison qui porte le routage inter-VLAN (ou, à défaut, les VLAN concernés). On évite de mirrorer le VLAN OT entier afin de ne pas saturer la sonde avec les flux NDI/Dante intra-OT. Hypothèses : VLAN IT = 10, VLAN OT = 20, port capteur SOC = 1/1/24, liaison routée inter-VLAN = 1/1/48."));

children.push(H3("D.1 — Commutateur Aruba AOS-CX (gammes CX 6100/6200/6300/6400)"));
children.push(codeBlock([
  "configure terminal",
  "",
  "! Interface dédiée vers la sonde SOC (Zeek / moteur de détection)",
  "interface 1/1/24",
  "    no shutdown",
  "    description SPAN-to-SOC-Zeek-sensor",
  "    no routing",
  "exit",
  "",
  "! Session de mirroring locale",
  "mirror session 1",
  "    comment \"Copie trafic inter-VLAN IT/OT vers sonde SOC\"",
  "    destination interface 1/1/24",
  "    ! Option A (recommandée) : miroir de la liaison routée inter-VLAN",
  "    source interface 1/1/48 both",
  "    ! Option B : miroir par VLAN (selon modèle ; attention au volume OT)",
  "    ! source vlan 10 both",
  "    ! source vlan 20 both",
  "    enable",
  "exit",
  "",
  "write memory",
]));
children.push(P("Vérification : show mirror — show mirror session 1 — show interface 1/1/24.", { italics: true, size: 19, after: 120 }));

children.push(H3("D.2 — Commutateur Aruba AOS-Switch (gammes 2930F/2930M/3810/5400R)"));
children.push(codeBlock([
  "configure terminal",
  "",
  "mirror 1 port 24 name \"SOC-Zeek-sensor\"      # port 24 = destination",
  "",
  "# Source = liaison routée inter-VLAN (port 48)",
  "interface 48 monitor all both mirror 1",
  "",
  "# Alternative par VLAN (attention au volume OT)",
  "# vlan 10 monitor all both mirror 1",
  "# vlan 20 monitor all both mirror 1",
  "",
  "write memory",
]));
children.push(P("Vérification : show monitor — show mirror 1. (Aruba Instant On 1930/1960 : Web UI → Network → Port mirroring.)", { italics: true, size: 19, after: 120 }));

children.push(H3("D.3 — Interface d'écoute côté sonde (Linux)"));
children.push(P("Le port miroir n'émet que des copies de trames. L'interface de capture doit être passive : aucune adresse IP, mode promiscuous activé."));
children.push(codeBlock([
  "# ens224 = NIC reliée au port miroir 1/1/24 du commutateur",
  "sudo ip link set ens224 up",
  "sudo ip link set ens224 promisc on        # capte toutes les trames",
  "# NE PAS attribuer d'adresse IP à cette interface",
  "",
  "# Vérification : on doit voir passer le trafic IT <-> OT",
  "sudo tcpdump -i ens224 -nn -c 20",
  "",
  "# Mise en écoute de la sonde Zeek",
  "sudo zeek -i ens224     # ou interface=ens224 dans node.cfg",
]));

children.push(H3("D.4 — Bonnes pratiques de déploiement"));
children.push(BUL([r("Sur-abonnement : ", { b: true }), r("si le débit miroité dépasse celui du port capteur, le commutateur écarte des trames ; prévoir un port destination 10 G si le volume est élevé, ou filtrer la source.")]));
children.push(BUL([r("Doublons : ", { b: true }), r("mirrorer un VLAN dans les deux sens peut copier deux fois un paquet routé ; Zeek déduplique au niveau connexion, sinon limiter à un sens.")]));
children.push(BUL([r("Impact nul : ", { b: true }), r("l'interface capteur étant sans IP et passive, elle ne peut rien injecter sur le réseau de production — conformité à la contrainte de continuité de la RTS.")]));
children.push(BUL([r("Isolation : ", { b: true }), r("laisser le port destination hors de tout VLAN actif ; pas de Spanning-Tree ni de DHCP côté capture.")]));

// ── Build document ─────────────────────────────────────────────────────────
const doc = new Document({
  creator: "Ansoumane CAMARA",
  title: "Mémoire SOC RTS",
  styles: {
    default: { document: { run: { font: "Calibri", size: 23 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 32, bold: true, font: "Calibri", color: NAVY },
        paragraph: { spacing: { before: 240, after: 200 }, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 27, bold: true, font: "Calibri", color: BLUE },
        paragraph: { spacing: { before: 220, after: 110 }, outlineLevel: 1 } },
      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 24, bold: true, font: "Calibri", color: ACCENT },
        paragraph: { spacing: { before: 160, after: 90 }, outlineLevel: 2 } },
    ],
  },
  numbering: { config: [
    { reference: "bul", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 600, hanging: 280 } } } }] },
  ] },
  sections: [{
    properties: { page: {
      size: { width: 11906, height: 16838 },
      margin: { top: 1440, right: 1128, bottom: 1440, left: 1418 },
    } },
    headers: { default: new Header({ children: [new Paragraph({
      alignment: AlignmentType.RIGHT, border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: "CCCCCC", space: 4 } },
      children: [new TextRun({ text: "Mémoire M2 GLSI — Détection d'anomalies IT/OT par IA — RTS", italics: true, size: 16, color: GREY })],
    })] }) },
    footers: { default: new Footer({ children: [new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: "Ansoumane CAMARA — ", size: 16, color: GREY }),
                 new TextRun({ children: ["Page ", PageNumber.CURRENT], size: 16, color: GREY })],
    })] }) },
    children,
  }],
});

Packer.toBuffer(doc).then(buf => {
  let target = OUT;
  try { fs.writeFileSync(OUT, buf); }
  catch (e) {
    if (e.code === "EBUSY" || e.code === "EPERM") {
      target = OUT.replace(/\.docx$/, "_MAJ.docx");
      fs.writeFileSync(target, buf);
      console.log("⚠ Fichier original verrouillé (ouvert dans Word). Écrit sous :");
    } else throw e;
  }
  console.log("OK:", target, "(", (buf.length / 1024).toFixed(0), "KB )");
});
