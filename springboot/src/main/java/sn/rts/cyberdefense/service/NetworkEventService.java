package sn.rts.cyberdefense.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.rts.cyberdefense.dto.AlertDto;
import sn.rts.cyberdefense.dto.NetworkEventDto;
import sn.rts.cyberdefense.dto.PredictionResult;
import sn.rts.cyberdefense.model.AnomalyAlert;
import sn.rts.cyberdefense.model.AttackSequence;
import sn.rts.cyberdefense.model.NetworkEvent;
import sn.rts.cyberdefense.repository.AnomalyAlertRepository;
import sn.rts.cyberdefense.repository.AttackSequenceRepository;
import sn.rts.cyberdefense.repository.NetworkEventRepository;

import java.time.LocalDateTime;
import java.util.ArrayDeque;
import java.util.Collection;
import java.util.Deque;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class NetworkEventService {

    private final NetworkEventRepository    eventRepo;
    private final AnomalyAlertRepository    alertRepo;
    private final AttackSequenceRepository  seqRepo;
    private final MlClientService           mlClient;

    // Fenêtre de corrélation temporelle : srcIp → marqueurs d'alertes critiques
    private final Map<String, Deque<AlertMark>> correlWindow = new ConcurrentHashMap<>();

    private static final int CORR_WINDOW_SEC = 120;
    private static final int CORR_MIN_ALERTS = 5;

    /** Marqueur d'une alerte critique dans la fenêtre de corrélation. */
    private record AlertMark(LocalDateTime ts, String attackType, int score) {}

    /**
     * Traite un événement réseau entrant :
     *  1. Persiste en base
     *  2. Appelle Flask ML pour scorer
     *  3. Si alerte → persiste + vérifie corrélation
     */
    @Transactional
    public AlertDto processEvent(NetworkEventDto dto) {

        // 1. Sauvegarde de l'événement
        NetworkEvent event = NetworkEvent.builder()
                .srcIp(dto.getSrcIp()).srcName(dto.getSrcName())
                .dstIp(dto.getDstIp()).dstName(dto.getDstName())
                .protocol(dto.getProtocol()).port(dto.getPort())
                .bytesSent(dto.getBytesSent()).durationMs(dto.getDurationMs())
                .vlanSrc(dto.getVlanSrc()).vlanDst(dto.getVlanDst())
                .hour(dto.getHour())
                .isAttack(Boolean.TRUE.equals(dto.getIsAttack()))
                .attackType(dto.getAttackType())
                .build();
        event = eventRepo.save(event);

        // 2. Scoring ML via Flask
        PredictionResult pred = mlClient.predict(dto);
        log.debug("[EVENT] {}→{} proto={} score={} sev={}",
                dto.getSrcIp(), dto.getDstIp(), dto.getProtocol(),
                pred.getScore(), pred.getSeverity());

        // 3. Alerte si CRITIQUE ou MOYEN
        String sev = pred.getSeverity();
        if (!"NORMAL".equals(sev) && !"UNKNOWN".equals(sev)) {
            AnomalyAlert alert = AnomalyAlert.builder()
                    .event(event)
                    .score(pred.getScore())
                    .scoreIforest(pred.getScoreIforest())
                    .scoreLof(pred.getScoreLof())
                    .severity(sev)
                    .explanation(pred.getExplanation())
                    .probabilityPct(pred.getProbabilityPct())
                    .attackDetected(pred.getAttackDetected())
                    .attackType(dto.getAttackType())
                    .build();
            alert = alertRepo.save(alert);
            log.info("[ALERTE] {} score={} — {}→{}:{}",
                    sev, pred.getScore(),
                    dto.getSrcIp(), dto.getDstIp(), dto.getPort());

            // 4. Corrélation temporelle pour les alertes critiques
            if ("CRITIQUE".equals(sev)) {
                checkSequence(dto.getSrcIp(), dto.getDstIp(),
                        dto.getAttackType(), pred.getScore());
            }
            return toDto(alert, event);
        }
        return null;
    }

    /** Vérifie si une séquence d'attaque est en cours depuis srcIp. */
    private void checkSequence(String srcIp, String dstIp, String attackType, int score) {
        LocalDateTime now    = LocalDateTime.now();
        LocalDateTime cutoff = now.minusSeconds(CORR_WINDOW_SEC);

        // Obtenir ou créer la fenêtre pour cette IP (ArrayDeque thread-safe via ConcurrentHashMap)
        Deque<AlertMark> window = correlWindow.computeIfAbsent(
                srcIp, k -> new ArrayDeque<>()
        );

        synchronized (window) {
            window.addLast(new AlertMark(now, attackType, score));
            // Nettoyer les marqueurs hors fenêtre
            window.removeIf(m -> m.ts().isBefore(cutoff));

            if (window.size() >= CORR_MIN_ALERTS) {
                int count    = window.size();
                int maxScore = window.stream().mapToInt(AlertMark::score).max().orElse(score);

                // Phases réelles observées, dédupliquées et dans l'ordre chronologique
                LinkedHashSet<String> phases = new LinkedHashSet<>();
                for (AlertMark m : window) phases.add(mapPhase(m.attackType()));
                String phasesJson = toJsonArray(phases);

                window.clear(); // reset pour éviter les doublons

                log.warn("[SEQUENCE] Attaque détectée depuis {} → {} ({} alertes / {}s) phases={} maxScore={}",
                        srcIp, dstIp, count, CORR_WINDOW_SEC, phases, maxScore);

                AttackSequence seq = AttackSequence.builder()
                        .attackerIp(srcIp)
                        .targetIp(dstIp)
                        .phases(phasesJson)
                        .maxScore(maxScore)
                        .alertCount(count)
                        .build();
                seqRepo.save(seq);
            }
        }
    }

    /** Mappe un type d'attaque vers une phase de la kill-chain (lisible dans le dashboard). */
    static String mapPhase(String attackType) {
        if (attackType == null) return "Anomalie";
        return switch (attackType) {
            case "Port_Scan"                       -> "Reconnaissance";
            case "RDP_BruteForce", "SSH_BruteForce"-> "Accès_Initial";
            case "SMB_AdminShares", "SMB_Lateral"  -> "Mouvement_Latéral";
            case "Data_Exfiltration"               -> "Exfiltration";
            case "C2_Beacon"                       -> "Command_Control";
            case "Ransomware"                      -> "Impact";
            default                                 -> "Anomalie";
        };
    }

    /** Sérialise une collection de chaînes en tableau JSON (échappe les guillemets). */
    static String toJsonArray(Collection<String> items) {
        return items.stream()
                .map(s -> "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"") + "\"")
                .collect(Collectors.joining(",", "[", "]"));
    }

    // ── Mapper entité → DTO ──────────────────────────────────────

    public static AlertDto toDto(AnomalyAlert a, NetworkEvent e) {
        return AlertDto.builder()
                .id(a.getId()).alertedAt(a.getAlertedAt())
                .score(a.getScore())
                .scoreIforest(a.getScoreIforest())
                .scoreLof(a.getScoreLof())
                .severity(a.getSeverity())
                .explanation(a.getExplanation())
                .probabilityPct(a.getProbabilityPct())
                .attackDetected(a.getAttackDetected())
                .attackType(a.getAttackType())
                .acknowledged(a.getAcknowledged())
                .srcIp(e.getSrcIp()).srcName(e.getSrcName())
                .dstIp(e.getDstIp()).dstName(e.getDstName())
                .protocol(e.getProtocol()).port(e.getPort())
                .vlanSrc(e.getVlanSrc()).vlanDst(e.getVlanDst())
                .hour(e.getHour())
                .build();
    }
}
