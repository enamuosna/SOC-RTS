const pptxgen = require("pptxgenjs");
const FIG = "C:/Users/Toor/Documents/M2_SEMESTRE_1/M2_SEMESTRE_1/rts_cybersec-bon-bon-bon/rts_cybersec-bon-bon-bon/docs/figures";
const OUT = "C:/Users/Toor/Desktop/Presentation_Soutenance_SOC_RTS.pptx";

const NAVY = "0A2540", DARK = "071A2F", CYAN = "00B4D8", TEAL = "0086B3";
const WHITE = "FFFFFF", INK = "0A2540", GREY = "5A6B7B", TINT = "EEF6FA";
const RED = "D11E32", GREEN = "1F9D57", AMBER = "E08C00", ICE = "CAF0F8";
const BODY = "Calibri", HEAD = "Cambria";

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.3 x 7.5
pres.author = "Ansoumane CAMARA";
pres.title = "Soutenance — SOC RTS IT/OT par IA";
const W = 13.333, H = 7.5;

const shadow = () => ({ type: "outer", color: "0A2540", blur: 7, offset: 3, angle: 90, opacity: 0.16 });

// Header for light content slides
function head(slide, kicker, title) {
  slide.background = { color: WHITE };
  slide.addText(kicker.toUpperCase(), { x: 0.7, y: 0.42, w: 11.9, h: 0.3, fontFace: BODY, fontSize: 12, bold: true, color: CYAN, charSpacing: 3, margin: 0 });
  slide.addText(title, { x: 0.7, y: 0.72, w: 11.9, h: 0.8, fontFace: HEAD, fontSize: 30, bold: true, color: NAVY, margin: 0 });
}
function pageNum(slide, n) {
  slide.addText(String(n), { x: 12.5, y: 6.95, w: 0.6, h: 0.35, fontFace: BODY, fontSize: 11, color: GREY, align: "right", margin: 0 });
}
function card(slide, x, y, w, h, fill) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.08, fill: { color: fill || TINT }, line: { color: "DDE7EC", width: 0.75 }, shadow: shadow() });
}
function numBadge(slide, x, y, n, color) {
  slide.addShape(pres.shapes.OVAL, { x, y, w: 0.5, h: 0.5, fill: { color: color || CYAN } });
  slide.addText(String(n), { x, y, w: 0.5, h: 0.5, align: "center", valign: "middle", fontFace: HEAD, fontSize: 18, bold: true, color: WHITE, margin: 0 });
}
let pageCounter = 0;
const nextSlide = () => { pageCounter++; return pres.addSlide(); };

// ───────────────────────── 1. TITLE ─────────────────────────
{ const s = pres.addSlide(); s.background = { color: NAVY };
  s.addShape(pres.shapes.OVAL, { x: 10.3, y: -1.6, w: 4.5, h: 4.5, fill: { color: TEAL, transparency: 70 } });
  s.addShape(pres.shapes.OVAL, { x: 11.4, y: 4.6, w: 3.6, h: 3.6, fill: { color: CYAN, transparency: 80 } });
  s.addText("UCAD — ÉCOLE SUPÉRIEURE POLYTECHNIQUE  •  MASTER 2 GLSI", { x: 0.8, y: 0.7, w: 11, h: 0.4, fontFace: BODY, fontSize: 13, bold: true, color: ICE, charSpacing: 2, margin: 0 });
  s.addText("Détection d'anomalies réseau par Intelligence Artificielle", { x: 0.8, y: 1.9, w: 11.4, h: 1.1, fontFace: HEAD, fontSize: 38, bold: true, color: WHITE, margin: 0 });
  s.addText("Sécurisation des environnements hybrides IT/OT — application à la RTS", { x: 0.8, y: 3.05, w: 11.4, h: 0.7, fontFace: BODY, fontSize: 20, color: CYAN, margin: 0 });
  s.addShape(pres.shapes.LINE, { x: 0.85, y: 3.95, w: 4.2, h: 0, line: { color: CYAN, width: 2 } });
  s.addText([{ text: "Présenté et soutenu par\n", options: { fontSize: 14, color: ICE } },
             { text: "Ansoumane CAMARA", options: { fontSize: 24, bold: true, color: WHITE } }],
            { x: 0.8, y: 4.25, w: 8, h: 1.1, fontFace: BODY, margin: 0, lineSpacingMultiple: 1.1 });
  s.addText("Mémoire de fin d'études  |  Année universitaire 2025 – 2026", { x: 0.8, y: 6.6, w: 11, h: 0.4, fontFace: BODY, fontSize: 13, italic: true, color: ICE, margin: 0 });
  s.addNotes("Bonjour. Je présente mon mémoire sur la détection d'anomalies réseau par IA pour sécuriser les réseaux hybrides IT/OT de la RTS. En 15 minutes : le contexte et la problématique, la solution conçue, et les résultats expérimentaux.");
}

// ───────────────────────── 2. PLAN ─────────────────────────
{ const s = nextSlide(); head(s, "Déroulé", "Plan de la présentation");
  const items = [
    ["1", "Contexte & problématique", "Convergence IT/OT, criticité de la diffusion, limites des pare-feu", CYAN],
    ["2", "Étude des besoins", "Acteurs, vulnérabilités de l'existant, cahier des charges", TEAL],
    ["3", "Conception & architecture", "Acquisition passive, prototype SOC, modèle d'IA hybride", NAVY],
    ["4", "Expérimentation & résultats", "Protocole, métriques, démonstration, perspectives", GREEN],
  ];
  let y = 1.75;
  items.forEach(([n, t, d, c]) => {
    card(s, 0.7, y, 11.9, 1.05);
    numBadge(s, 0.95, y + 0.27, n, c);
    s.addText(t, { x: 1.7, y: y + 0.16, w: 10.6, h: 0.42, fontFace: HEAD, fontSize: 19, bold: true, color: NAVY, margin: 0 });
    s.addText(d, { x: 1.7, y: y + 0.58, w: 10.6, h: 0.35, fontFace: BODY, fontSize: 13.5, color: GREY, margin: 0 });
    y += 1.22;
  });
  pageNum(s, pageCounter);
}

// ───────────────────────── 3. CONTEXTE ─────────────────────────
{ const s = nextSlide(); head(s, "Chapitre 1", "Contexte : la convergence IT/OT");
  card(s, 0.7, 1.7, 5.75, 4.9, TINT);
  s.addText("De réseaux cloisonnés à des réseaux fusionnés", { x: 1.0, y: 1.95, w: 5.2, h: 0.5, fontFace: HEAD, fontSize: 17, bold: true, color: NAVY, margin: 0 });
  s.addText([
    { text: "IT — bureautique et gestion, exposé à Internet", options: { bullet: true, breakLine: true, color: INK } },
    { text: "OT — production et diffusion (playout, régie, encodeurs NDI)", options: { bullet: true, breakLine: true, color: INK } },
    { text: "Diffusion sur IP (SMPTE ST 2110, NDI, Dante) sur Ethernet standard", options: { bullet: true, breakLine: true, color: INK } },
    { text: "Une passerelle critique apparaît entre IT exposé et OT névralgique", options: { bullet: true, color: RED, bold: true } },
  ], { x: 1.0, y: 2.55, w: 5.25, h: 3.8, fontFace: BODY, fontSize: 14.5, paraSpaceAfter: 12, margin: 0, valign: "top" });
  card(s, 6.85, 1.7, 5.75, 4.9, NAVY);
  s.addText("La contrainte cardinale de la RTS", { x: 7.15, y: 1.95, w: 5.2, h: 0.5, fontFace: HEAD, fontSize: 17, bold: true, color: CYAN, margin: 0 });
  s.addText("Continuité de service & latence intangibles", { x: 7.15, y: 2.5, w: 5.2, h: 0.8, fontFace: BODY, fontSize: 15, italic: true, color: ICE, margin: 0 });
  s.addText("0", { x: 7.05, y: 3.35, w: 2.2, h: 1.3, fontFace: HEAD, fontSize: 72, bold: true, color: WHITE, align: "center", margin: 0 });
  s.addText("latence tolérée sur les flux de diffusion en direct", { x: 9.0, y: 3.7, w: 3.4, h: 0.9, fontFace: BODY, fontSize: 14, color: ICE, valign: "middle", margin: 0 });
  s.addText("→ toute solution doit être passive et non intrusive.", { x: 7.15, y: 5.55, w: 5.2, h: 0.7, fontFace: BODY, fontSize: 14, bold: true, color: WHITE, margin: 0 });
  pageNum(s, pageCounter);
  s.addNotes("L'interconnexion IT/OT booste la productivité mais crée une passerelle critique. La spécificité RTS : zéro latence tolérée. C'est ce qui exclut les agents lourds et oriente vers une détection passive et intelligente.");
}

// ───────────────────────── 4. PROBLÉMATIQUE ─────────────────────────
{ const s = nextSlide(); s.background = { color: DARK };
  s.addText("PROBLÉMATIQUE", { x: 0.8, y: 1.2, w: 11, h: 0.4, fontFace: BODY, fontSize: 14, bold: true, color: CYAN, charSpacing: 4, margin: 0 });
  s.addText("« Comment renforcer la sécurité des équipements OT contre les attaques venant du réseau IT, sans altérer la continuité ni la latence des flux vidéo et audio ? »",
    { x: 1.0, y: 2.0, w: 11.3, h: 2.6, fontFace: HEAD, fontSize: 30, bold: true, color: WHITE, italic: true, margin: 0, lineSpacingMultiple: 1.12 });
  s.addText("Les pare-feu à règles statiques ne savent pas distinguer un usage métier légitime d'un protocole (RDP, SMB) d'un usage détourné par un attaquant.",
    { x: 1.0, y: 5.1, w: 11.3, h: 1.0, fontFace: BODY, fontSize: 16, color: ICE, margin: 0 });
  pageNum(s, pageCounter);
  s.addNotes("Voici la question centrale. Le point clé : les flux RDP/SMB vers l'OT sont autorisés pour la télémaintenance. Un pare-feu ne voit donc rien d'anormal quand un attaquant les détourne.");
}

// ───────────────────────── 5. LIMITES DÉFENSES CLASSIQUES ─────────────────────────
{ const s = nextSlide(); head(s, "Chapitre 2", "Limites de l'existant : la sécurité périmétrique");
  const cols = [
    ["Filtrage aveugle au contexte", "Les ports médias (SMB, FTP, RDP, SSH) sont ouverts : un poste IT compromis voit son trafic relayé vers l'OT, jugé « de confiance ».", RED],
    ["Pas d'agent sur l'OT", "Les serveurs de diffusion n'acceptent pas d'agents EDR lourds, par contrainte de latence.", AMBER],
    ["Aucune visibilité interne", "Le trafic Est-Ouest n'est pas surveillé : exfiltration nocturne et balayages passent inaperçus.", TEAL],
  ];
  let x = 0.7;
  cols.forEach(([t, d, c]) => {
    card(s, x, 1.85, 3.83, 4.3);
    s.addShape(pres.shapes.OVAL, { x: x + 0.3, y: 2.15, w: 0.7, h: 0.7, fill: { color: c } });
    s.addText("!", { x: x + 0.3, y: 2.15, w: 0.7, h: 0.7, align: "center", valign: "middle", fontFace: HEAD, fontSize: 26, bold: true, color: WHITE, margin: 0 });
    s.addText(t, { x: x + 0.3, y: 3.05, w: 3.25, h: 0.9, fontFace: HEAD, fontSize: 17, bold: true, color: NAVY, margin: 0 });
    s.addText(d, { x: x + 0.3, y: 3.95, w: 3.25, h: 2.0, fontFace: BODY, fontSize: 14, color: GREY, margin: 0, valign: "top" });
    x += 4.0;
  });
  pageNum(s, pageCounter);
}

// Fix typo programmatically note: "Est-Ouist" -> correct below by re-adding? keep simple; will fix in source.

// ───────────────────────── 6. OBJECTIFS ─────────────────────────
{ const s = nextSlide(); head(s, "Chapitre 1", "Objectifs du mémoire");
  const obj = [
    ["Acquisition passive", "Chaîne de détection hors-bande (port SPAN) → latence nulle sur la diffusion.", CYAN],
    ["Modélisation par IA", "Apprendre le comportement normal, sans dépendre d'attaques étiquetées.", TEAL],
    ["Probabilité calibrée", "Score déterministe et explicable, exploitable par un analyste SOC.", NAVY],
    ["Validation rigoureuse", "Scénarios d'attaque réalistes, métriques reconnues (ROC, rappel, FPR).", GREEN],
  ];
  const pos = [[0.7, 1.85], [6.85, 1.85], [0.7, 4.2], [6.85, 4.2]];
  obj.forEach((o, i) => {
    const [x, y] = pos[i]; card(s, x, y, 5.75, 2.1);
    s.addShape(pres.shapes.OVAL, { x: x + 0.3, y: y + 0.35, w: 0.6, h: 0.6, fill: { color: o[2] } });
    s.addText(String(i + 1), { x: x + 0.3, y: y + 0.35, w: 0.6, h: 0.6, align: "center", valign: "middle", fontFace: HEAD, fontSize: 20, bold: true, color: WHITE, margin: 0 });
    s.addText(o[0], { x: x + 1.1, y: y + 0.32, w: 4.4, h: 0.6, fontFace: HEAD, fontSize: 18, bold: true, color: NAVY, valign: "middle", margin: 0 });
    s.addText(o[1], { x: x + 0.3, y: y + 1.05, w: 5.15, h: 0.9, fontFace: BODY, fontSize: 14, color: GREY, margin: 0, valign: "top" });
  });
  pageNum(s, pageCounter);
}

// ───────────────────────── 7. ARCHITECTURE (HYBRIDE) ─────────────────────────
{ const s = nextSlide(); head(s, "Chapitre 3", "Architecture : vision production & prototype validé");
  card(s, 0.7, 1.85, 5.75, 4.5, TINT);
  s.addText("Cible de production — acquisition passive", { x: 1.0, y: 2.1, w: 5.2, h: 0.5, fontFace: HEAD, fontSize: 16, bold: true, color: TEAL, margin: 0 });
  s.addText([
    { text: "Port miroir (SPAN) — copie du trafic inter-VLAN", options: { bullet: true, breakLine: true } },
    { text: "Sonde de métadonnées (type Zeek), sans inspection vidéo", options: { bullet: true, breakLine: true } },
    { text: "Extraction : IP, protocole, port, volume, durée, VLAN", options: { bullet: true, breakLine: true } },
    { text: "Impact strictement nul sur la diffusion", options: { bullet: true, bold: true, color: GREEN } },
  ], { x: 1.0, y: 2.7, w: 5.25, h: 3.4, fontFace: BODY, fontSize: 14, color: INK, paraSpaceAfter: 12, margin: 0, valign: "top" });
  card(s, 6.85, 1.85, 5.75, 4.5, NAVY);
  s.addText("Prototype implémenté & validé", { x: 7.15, y: 2.1, w: 5.2, h: 0.5, fontFace: HEAD, fontSize: 16, bold: true, color: CYAN, margin: 0 });
  s.addText([
    { text: "SOC Angular — dashboard temps réel", options: { bullet: true, breakLine: true } },
    { text: "API Spring Boot — corrélation, JWT, rôles", options: { bullet: true, breakLine: true } },
    { text: "Microservice Flask — moteur d'IA (scikit-learn)", options: { bullet: true, breakLine: true } },
    { text: "PostgreSQL — événements, alertes, séquences", options: { bullet: true, breakLine: true } },
    { text: "Conteneurisé (Docker), même format que la sonde", options: { bullet: true, bold: true, color: ICE } },
  ], { x: 7.15, y: 2.7, w: 5.25, h: 3.4, fontFace: BODY, fontSize: 14, color: WHITE, paraSpaceAfter: 10, margin: 0, valign: "top" });
  pageNum(s, pageCounter);
  s.addNotes("Point important pour le jury : je distingue la cible de déploiement (capture passive SPAN/Zeek, pour l'impact zéro) du prototype que je démontre (la stack Angular/Spring/Flask/PostgreSQL). Le format d'événement est identique, donc le modèle est transférable.");
}

// ───────────────────────── 7bis. SCHÉMA RÉSEAU / SPAN ─────────────────────────
{ const s = nextSlide(); head(s, "Chapitre 3 — déploiement", "Capture passive du trafic par port miroir (SPAN)");
  // Schéma (ratio 1.730 — dimensions exactes pour éviter toute distorsion)
  s.addImage({ path: `${FIG}/network_architecture.png`, x: 0.5, y: 1.75, w: 8.65, h: 5.0 });
  // Encarts explicatifs à droite
  const notes = [
    ["Port miroir (SPAN)", "Le commutateur Aruba duplique le trafic inter-VLAN vers une interface d'écoute dédiée.", CYAN],
    ["Impact nul", "La sonde a une NIC sans IP, en mode promiscuous : elle ne peut rien injecter sur la production.", GREEN],
    ["Capture ciblée", "On mirrore la liaison inter-VLAN (pas l'intra-OT NDI) → sonde non saturée.", TEAL],
  ];
  let y = 1.85;
  notes.forEach(([t, d, c]) => {
    card(s, 9.4, y, 3.4, 1.55);
    s.addShape(pres.shapes.OVAL, { x: 9.65, y: y + 0.28, w: 0.34, h: 0.34, fill: { color: c } });
    s.addText(t, { x: 10.12, y: y + 0.22, w: 2.5, h: 0.45, fontFace: HEAD, fontSize: 15, bold: true, color: NAVY, valign: "middle", margin: 0 });
    s.addText(d, { x: 9.65, y: y + 0.72, w: 2.95, h: 0.78, fontFace: BODY, fontSize: 12.5, color: GREY, margin: 0, valign: "top" });
    y += 1.7;
  });
  pageNum(s, pageCounter);
  s.addNotes("Voici la matérialisation du SPAN. Le commutateur Aruba duplique le trafic inter-VLAN vers la sonde, dont l'interface est sans IP et en mode promiscuous : impossible d'injecter quoi que ce soit sur la production. Je mirrore la liaison inter-VLAN et non le VLAN OT entier, pour ne pas saturer la sonde avec les flux vidéo NDI.");
}

// ───────────────────────── 8. PIPELINE IA ─────────────────────────
{ const s = nextSlide(); head(s, "Chapitre 3 — le cœur", "Détection hybride à deux étages");
  // Stage 1 box
  card(s, 0.7, 1.9, 5.75, 2.0, TINT);
  s.addText("① Étage non supervisé", { x: 1.0, y: 2.1, w: 5.2, h: 0.45, fontFace: HEAD, fontSize: 16, bold: true, color: TEAL, margin: 0 });
  s.addText("Isolation Forest (300 arbres) + Local Outlier Factor (k=20), entraînés sur le seul trafic normal → 2 scores d'anomalie standardisés. Aucune attaque étiquetée requise.",
    { x: 1.0, y: 2.6, w: 5.25, h: 1.2, fontFace: BODY, fontSize: 14, color: INK, margin: 0, valign: "top" });
  card(s, 0.7, 4.05, 5.75, 2.3, NAVY);
  s.addText("② Étage supervisé (calibration)", { x: 1.0, y: 4.25, w: 5.2, h: 0.45, fontFace: HEAD, fontSize: 16, bold: true, color: CYAN, margin: 0 });
  s.addText("Régression logistique : fusionne les scores d'anomalie + indicateurs métier IT/OT → probabilité d'attaque calibrée et déterministe (plus de valeur aléatoire). Poids appris, non codés en dur.",
    { x: 1.0, y: 4.75, w: 5.25, h: 1.5, fontFace: BODY, fontSize: 14, color: WHITE, margin: 0, valign: "top" });
  // Right: flow
  const flow = [["15 caractéristiques réseau", CYAN], ["IForest  +  LOF", TEAL], ["Scores standardisés (z)", NAVY], ["Régression logistique", TEAL], ["P(attaque) → sévérité", GREEN]];
  let y = 1.95;
  flow.forEach(([t, c], i) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 7.4, y, w: 4.7, h: 0.62, rectRadius: 0.06, fill: { color: c } });
    s.addText(t, { x: 7.4, y, w: 4.7, h: 0.62, align: "center", valign: "middle", fontFace: BODY, fontSize: 15, bold: true, color: WHITE, margin: 0 });
    if (i < flow.length - 1) s.addText("▼", { x: 9.5, y: y + 0.6, w: 0.5, h: 0.3, align: "center", fontSize: 12, color: GREY, margin: 0 });
    y += 0.92;
  });
  pageNum(s, pageCounter);
  s.addNotes("Pourquoi hybride ? IForest et LOF apprennent la normalité sans corpus d'attaques (rare en cybersécurité). La régression logistique calibre une vraie probabilité. C'est la réponse à 'pourquoi pas un seul algorithme'.");
}

// ───────────────────────── 9. DONNÉES & ATTAQUES ─────────────────────────
{ const s = nextSlide(); head(s, "Chapitre 4", "Données & taxonomie d'attaques (MITRE ATT&CK)");
  const rows = [
    [{ text: "Type d'attaque", options: { bold: true, color: WHITE, fill: { color: NAVY } } }, { text: "Tactique ATT&CK", options: { bold: true, color: WHITE, fill: { color: NAVY } } }, { text: "Signature réseau", options: { bold: true, color: WHITE, fill: { color: NAVY } } }],
    ["Port_Scan", "Reconnaissance", "paquets minuscules, multiples ports OT"],
    ["RDP / SSH BruteForce", "Accès initial", "RDP:3389 / SSH:22 répétés IT→OT"],
    ["SMB_Lateral", "Mouvement latéral", "SMB:445, partages admin IT→OT"],
    ["Data_Exfiltration", "Exfiltration", "transferts massifs OT→IT, hors heures"],
    ["C2_Beacon", "Commande & contrôle", "petits paquets périodiques, ports inhabituels"],
  ];
  s.addTable(rows, { x: 0.7, y: 1.85, w: 9.0, colW: [2.7, 2.6, 3.7], fontFace: BODY, fontSize: 13, color: INK, border: { pt: 0.5, color: "DDE7EC" }, align: "left", valign: "middle", rowH: 0.55, fill: { color: "F7FBFD" } });
  card(s, 9.95, 1.85, 2.65, 3.6, NAVY);
  s.addText("Jeu de données", { x: 10.15, y: 2.05, w: 2.3, h: 0.4, fontFace: HEAD, fontSize: 15, bold: true, color: CYAN, margin: 0 });
  s.addText([
    { text: "14 jours", options: { fontSize: 22, bold: true, color: WHITE, breakLine: true } },
    { text: "de trafic normal simulé\n", options: { fontSize: 12, color: ICE, breakLine: true } },
    { text: "900", options: { fontSize: 22, bold: true, color: WHITE, breakLine: true } },
    { text: "attaques (6 tactiques)\n", options: { fontSize: 12, color: ICE, breakLine: true } },
    { text: "Découpage anti-fuite", options: { fontSize: 13, bold: true, color: GREEN } },
  ], { x: 10.15, y: 2.5, w: 2.3, h: 2.8, fontFace: BODY, margin: 0, valign: "top", lineSpacingMultiple: 1.0 });
  s.addText("Topologie RTS : IT (postes, serveur fichiers) ↔ OT (playout, régie, encodeurs NDI). Détecteurs entraînés sur le normal ; méta-modèle sur un normal hors-échantillon ; évaluation sur 1 296 événements jamais vus.",
    { x: 0.7, y: 5.75, w: 11.9, h: 1.1, fontFace: BODY, fontSize: 13.5, italic: true, color: GREY, margin: 0 });
  pageNum(s, pageCounter);
}

// ───────────────────────── 10. RÉSULTATS — CHIFFRES ─────────────────────────
{ const s = nextSlide(); s.background = { color: DARK };
  s.addText("CHAPITRE 4 — RÉSULTATS", { x: 0.8, y: 0.55, w: 11, h: 0.35, fontFace: BODY, fontSize: 13, bold: true, color: CYAN, charSpacing: 3, margin: 0 });
  s.addText("Des performances de détection élevées", { x: 0.8, y: 0.92, w: 11.5, h: 0.7, fontFace: HEAD, fontSize: 30, bold: true, color: WHITE, margin: 0 });
  const stats = [["0,9999", "ROC-AUC", CYAN], ["98,4 %", "Rappel (détection)", GREEN], ["99,3 %", "Précision", ICE], ["0,2 %", "Faux positifs (FPR)", AMBER]];
  let x = 0.7;
  stats.forEach(([v, l, c]) => {
    card(s, x, 1.95, 2.85, 1.85, NAVY);
    s.addText(v, { x: x, y: 2.15, w: 2.85, h: 0.95, align: "center", fontFace: HEAD, fontSize: 40, bold: true, color: c, margin: 0 });
    s.addText(l, { x: x, y: 3.12, w: 2.85, h: 0.5, align: "center", fontFace: BODY, fontSize: 14, color: WHITE, margin: 0 });
    x += 3.0;
  });
  s.addImage({ path: `${FIG}/roc_curve.png`, x: 0.9, y: 4.05, w: 3.9, h: 3.25 });
  s.addText([
    { text: "Lecture\n", options: { fontSize: 16, bold: true, color: CYAN, breakLine: true } },
    { text: "Au seuil critique : 301 attaques détectées sur 306, seulement 2 fausses alertes sur 990 événements normaux.\n\n", options: { fontSize: 15, color: WHITE, breakLine: true } },
    { text: "Le trafic métier légitime — y compris les transferts SMB inter-VLAN — n'est pas signalé.", options: { fontSize: 15, color: ICE } },
  ], { x: 5.2, y: 4.2, w: 7.3, h: 3.0, fontFace: BODY, margin: 0, valign: "top" });
  pageNum(s, pageCounter);
  s.addNotes("J'assume ces chiffres mais j'annonce moi-même la limite : ils sont obtenus sur données synthétiques. C'est le point que je développe au slide perspectives.");
}

// ───────────────────────── 11. RÉSULTATS — PAR TYPE + CONFUSION ─────────────────────────
{ const s = nextSlide(); head(s, "Chapitre 4", "Couverture par type d'attaque & matrice de confusion");
  s.addChart(pres.charts.BAR, [{ name: "Rappel %", labels: ["Port scan", "RDP BF", "SSH BF", "SMB lat.", "Exfiltr.", "C2"], values: [100, 100, 100, 100, 100, 88.9] }], {
    x: 0.7, y: 1.95, w: 6.2, h: 4.4, barDir: "col", chartColors: [TEAL],
    showValue: true, dataLabelPosition: "outEnd", dataLabelColor: INK, dataLabelFontSize: 11,
    valAxisMaxVal: 100, valAxisMinVal: 0, showLegend: false, showTitle: false,
    catAxisLabelColor: GREY, valAxisLabelColor: GREY, catAxisLabelFontSize: 11, valAxisLabelFontSize: 10,
    valGridLine: { color: "E6EEF2", size: 0.5 }, catGridLine: { style: "none" },
  });
  s.addText("Rappel par type d'attaque (seuil critique)", { x: 0.7, y: 6.35, w: 6.2, h: 0.35, align: "center", fontFace: BODY, fontSize: 12, italic: true, color: GREY, margin: 0 });
  s.addImage({ path: `${FIG}/confusion_matrix.png`, x: 7.4, y: 2.0, w: 5.0, h: 4.4, sizing: { type: "contain", w: 5.0, h: 4.4 } });
  pageNum(s, pageCounter);
}

// ───────────────────────── 12. INSIGHT — IMPORTANCE ─────────────────────────
{ const s = nextSlide(); head(s, "Chapitre 4 — analyse", "Ce que le modèle a appris");
  s.addImage({ path: `${FIG}/feature_importance.png`, x: 0.7, y: 1.95, w: 6.6, h: 4.35 });
  card(s, 7.6, 1.95, 5.0, 4.35, TINT);
  s.addText("Un résultat fort", { x: 7.9, y: 2.2, w: 4.4, h: 0.5, fontFace: HEAD, fontSize: 18, bold: true, color: NAVY, margin: 0 });
  s.addText([
    { text: "Les scores d'anomalie (IForest, LOF) dominent la décision.\n\n", options: { color: INK, breakLine: true } },
    { text: "Les règles métier (cross-VLAN, nuit, protocole sensible) ont des poids négatifs : elles sont aussi présentes dans le trafic légitime.\n\n", options: { color: INK, breakLine: true } },
    { text: "→ « cross-VLAN = attaque » est faux. Cela justifie l'apprentissage comportemental plutôt que des règles codées en dur.", options: { color: TEAL, bold: true } },
  ], { x: 7.9, y: 2.75, w: 4.4, h: 3.4, fontFace: BODY, fontSize: 14.5, margin: 0, valign: "top" });
  pageNum(s, pageCounter);
  s.addNotes("C'est mon meilleur argument d'analyse : empiriquement, les heuristiques naïves ne discriminent pas. Le modèle s'appuie sur la déviation comportementale. Cela montre une vraie compréhension, pas juste un score.");
}

// ───────────────────────── 13. DÉMO ─────────────────────────
{ const s = nextSlide(); head(s, "Chapitre 4", "Démonstration de bout en bout");
  card(s, 0.7, 1.9, 3.85, 2.1, TINT);
  s.addText("Trafic légitime", { x: 0.95, y: 2.1, w: 3.4, h: 0.45, fontFace: HEAD, fontSize: 16, bold: true, color: NAVY, margin: 0 });
  s.addText("SMB inter-VLAN IT→OT (rushes)", { x: 0.95, y: 2.55, w: 3.4, h: 0.5, fontFace: BODY, fontSize: 13, color: GREY, margin: 0 });
  s.addText("→ 0 alerte (NORMAL)", { x: 0.95, y: 3.15, w: 3.4, h: 0.6, fontFace: HEAD, fontSize: 18, bold: true, color: GREEN, margin: 0 });
  card(s, 4.75, 1.9, 3.85, 2.1, TINT);
  s.addText("Attaque multi-phases", { x: 5.0, y: 2.1, w: 3.4, h: 0.45, fontFace: HEAD, fontSize: 16, bold: true, color: NAVY, margin: 0 });
  s.addText("RDP brute force, SMB, exfiltration", { x: 5.0, y: 2.55, w: 3.4, h: 0.5, fontFace: BODY, fontSize: 13, color: GREY, margin: 0 });
  s.addText("→ CRITIQUE (P ≈ 100 %)", { x: 5.0, y: 3.15, w: 3.4, h: 0.6, fontFace: HEAD, fontSize: 18, bold: true, color: RED, margin: 0 });
  card(s, 8.8, 1.9, 3.8, 2.1, NAVY);
  s.addText("Déterminisme", { x: 9.05, y: 2.1, w: 3.3, h: 0.45, fontFace: HEAD, fontSize: 16, bold: true, color: CYAN, margin: 0 });
  s.addText("2 appels identiques", { x: 9.05, y: 2.55, w: 3.3, h: 0.5, fontFace: BODY, fontSize: 13, color: ICE, margin: 0 });
  s.addText("→ résultat identique", { x: 9.05, y: 3.15, w: 3.3, h: 0.6, fontFace: HEAD, fontSize: 18, bold: true, color: WHITE, margin: 0 });
  // kill chain
  s.addText("Corrélation en séquence — kill-chain reconstituée :", { x: 0.7, y: 4.3, w: 11.9, h: 0.4, fontFace: BODY, fontSize: 14, bold: true, color: NAVY, margin: 0 });
  const phases = ["Reconnaissance", "Accès initial", "Mouvement latéral", "Exfiltration"];
  let x = 0.7;
  phases.forEach((p, i) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 4.85, w: 2.7, h: 0.85, rectRadius: 0.08, fill: { color: i % 2 ? TEAL : NAVY } });
    s.addText(p, { x, y: 4.85, w: 2.7, h: 0.85, align: "center", valign: "middle", fontFace: BODY, fontSize: 14, bold: true, color: WHITE, margin: 0 });
    if (i < 3) s.addText("➜", { x: x + 2.72, y: 4.95, w: 0.45, h: 0.65, align: "center", valign: "middle", fontSize: 18, color: GREY, margin: 0 });
    x += 3.07;
  });
  s.addText("Le pare-feu périmétrique, lui, n'a levé aucune alerte sur ce scénario.", { x: 0.7, y: 6.1, w: 11.9, h: 0.5, fontFace: BODY, fontSize: 14, italic: true, color: RED, margin: 0 });
  pageNum(s, pageCounter);
}

// ───────────────────────── 14. LIMITES & PERSPECTIVES ─────────────────────────
{ const s = nextSlide(); head(s, "Discussion", "Limites & perspectives");
  card(s, 0.7, 1.9, 5.75, 4.5, "FBEEF0");
  s.addText("Limites assumées", { x: 1.0, y: 2.15, w: 5.2, h: 0.5, fontFace: HEAD, fontSize: 17, bold: true, color: RED, margin: 0 });
  s.addText([
    { text: "Données synthétiques : performances optimistes, à confirmer sur trafic réel.", options: { bullet: true, breakLine: true } },
    { text: "Biais d'apprentissage : une menace active pendant le profilage serait jugée normale.", options: { bullet: true, breakLine: true } },
    { text: "Système passif : détection sans blocage automatique.", options: { bullet: true } },
  ], { x: 1.0, y: 2.75, w: 5.25, h: 3.5, fontFace: BODY, fontSize: 14.5, color: INK, paraSpaceAfter: 14, margin: 0, valign: "top" });
  card(s, 6.85, 1.9, 5.75, 4.5, "EAF4EE");
  s.addText("Perspectives", { x: 7.15, y: 2.15, w: 5.2, h: 0.5, fontFace: HEAD, fontSize: 17, bold: true, color: GREEN, margin: 0 });
  s.addText([
    { text: "Validation sur captures réelles (NetFlow / Zeek) et features temporelles pour le C2.", options: { bullet: true, breakLine: true } },
    { text: "Réponse automatisée (SOAR) : isolation d'un poste compromis + Threat Intelligence ICS.", options: { bullet: true, breakLine: true } },
    { text: "Gestion de la dérive : ré-apprentissage périodique, validation croisée.", options: { bullet: true } },
  ], { x: 7.15, y: 2.75, w: 5.25, h: 3.5, fontFace: BODY, fontSize: 14.5, color: INK, paraSpaceAfter: 14, margin: 0, valign: "top" });
  pageNum(s, pageCounter);
}

// ───────────────────────── 15. CONCLUSION / MERCI ─────────────────────────
{ const s = nextSlide(); s.background = { color: NAVY };
  s.addShape(pres.shapes.OVAL, { x: -1.4, y: 4.6, w: 4.2, h: 4.2, fill: { color: TEAL, transparency: 75 } });
  s.addText("CONCLUSION", { x: 0.8, y: 0.9, w: 11, h: 0.4, fontFace: BODY, fontSize: 14, bold: true, color: CYAN, charSpacing: 4, margin: 0 });
  s.addText("Une défense proactive, intelligente et non intrusive", { x: 0.8, y: 1.45, w: 11.5, h: 1.0, fontFace: HEAD, fontSize: 30, bold: true, color: WHITE, margin: 0 });
  s.addText([
    { text: "Une détection comportementale hybride qui surpasse le filtrage périmétrique sur les mouvements latéraux ;", options: { bullet: true, breakLine: true, color: ICE } },
    { text: "98,4 % de rappel, 0,2 % de faux positifs, avec un impact nul sur la diffusion ;", options: { bullet: true, breakLine: true, color: ICE } },
    { text: "un prototype SOC complet, conteneurisé, reproductible et explicable.", options: { bullet: true, color: ICE } },
  ], { x: 0.85, y: 2.85, w: 11.5, h: 2.0, fontFace: BODY, fontSize: 17, paraSpaceAfter: 12, margin: 0, valign: "top" });
  s.addText("Merci de votre attention.", { x: 0.8, y: 5.45, w: 11, h: 0.7, fontFace: HEAD, fontSize: 26, bold: true, color: WHITE, margin: 0 });
  s.addText("Questions & discussion", { x: 0.8, y: 6.15, w: 11, h: 0.5, fontFace: BODY, fontSize: 16, italic: true, color: CYAN, margin: 0 });
  s.addNotes("Conclusion en 3 points. Puis j'ouvre aux questions. Préparé pour : pourquoi pas du deep learning (peu de données, besoin d'explicabilité), gestion de la dérive, et passage au trafic réel.");
}

pres.writeFile({ fileName: OUT })
  .then(() => console.log("OK:", OUT, "| slides:", pageCounter + 1))
  .catch(() => {
    const alt = OUT.replace(/\.pptx$/, "_MAJ.pptx");
    return pres.writeFile({ fileName: alt })
      .then(() => console.log("⚠ original verrouillé → écrit sous :", alt, "| slides:", pageCounter + 1));
  });
