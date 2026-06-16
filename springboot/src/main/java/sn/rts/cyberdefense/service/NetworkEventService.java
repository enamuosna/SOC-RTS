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
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
@RequiredArgsConstructor
@Slf4j
public class NetworkEventService {

    private final NetworkEventRepository    eventRepo;
    private final AnomalyAlertRepository    alertRepo;
    private final AttackSequenceRepository  seqRepo;
    private final MlClientService           mlClient;

    // Fenêtre de corrélation temporelle : srcIp → timestamps alertes critiques
    private final Map<String, Deque<LocalDateTime>> correlWindow = new ConcurrentHashMap<>();

    private static final int CORR_WINDOW_SEC = 120;
    private static final int CORR_MIN_ALERTS = 5;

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
                checkSequence(dto.getSrcIp(), dto.getDstIp());
            }
            return toDto(alert, event);
        }
        return null;
    }

    /** Vérifie si une séquence d'attaque est en cours depuis srcIp. */
    private void checkSequence(String srcIp, String dstIp) {
        LocalDateTime now    = LocalDateTime.now();
        LocalDateTime cutoff = now.minusSeconds(CORR_WINDOW_SEC);

        // Obtenir ou créer la fenêtre pour cette IP (ArrayDeque thread-safe via ConcurrentHashMap)
        Deque<LocalDateTime> window = correlWindow.computeIfAbsent(
                srcIp, k -> new ArrayDeque<>()
        );

        synchronized (window) {
            window.addLast(now);
            // Nettoyer les timestamps hors fenêtre
            window.removeIf(t -> t.isBefore(cutoff));

            if (window.size() >= CORR_MIN_ALERTS) {
                int count = window.size();
                window.clear(); // reset pour éviter doublons

                log.warn("[SEQUENCE] Attaque détectée depuis {} → {} ({} alertes / {}s)",
                        srcIp, dstIp, count, CORR_WINDOW_SEC);

                AttackSequence seq = AttackSequence.builder()
                        .attackerIp(srcIp)
                        .targetIp(dstIp)
                        .phases("[\"Reconnaissance\",\"Mouvement_Lateral\"]")
                        .maxScore(100)
                        .alertCount(count)
                        .build();
                seqRepo.save(seq);
            }
        }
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
