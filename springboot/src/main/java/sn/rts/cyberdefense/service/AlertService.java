package sn.rts.cyberdefense.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.rts.cyberdefense.dto.AlertDto;
import sn.rts.cyberdefense.dto.StatsDto;
import sn.rts.cyberdefense.model.AnomalyAlert;
import sn.rts.cyberdefense.repository.AnomalyAlertRepository;
import sn.rts.cyberdefense.repository.AttackSequenceRepository;
import sn.rts.cyberdefense.repository.NetworkEventRepository;

import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;

@Service
@RequiredArgsConstructor
@Slf4j
public class AlertService {

    private final AnomalyAlertRepository   alertRepo;
    private final NetworkEventRepository   eventRepo;
    private final AttackSequenceRepository seqRepo;
    private final MlClientService          mlClient;

    /** Dernières alertes (max 50), ordonnées par date desc. */
    public List<AlertDto> getRecent(int limit) {
        return alertRepo.findRecentWithEvent(PageRequest.of(0, limit))
                .stream()
                .map(a -> NetworkEventService.toDto(a, a.getEvent()))
                .toList();
    }

    /** Statistiques globales pour le dashboard Angular. */
    public StatsDto getStats() {
        long totalEvents = eventRepo.count();
        long totalAlerts = alertRepo.count();
        long critiques   = alertRepo.countBySeverity("CRITIQUE");
        long moyens      = alertRepo.countBySeverity("MOYEN");
        long unacked     = alertRepo.countByAcknowledgedFalseAndSeverity("CRITIQUE");
        long sequences   = seqRepo.count();

        // ── Appels Flask ML ──────────────────────────────────────────────
        Map<?, ?> mlHealth = mlClient.health();
        Map<?, ?> baseline = mlClient.baseline();

        // Extraction sécurisée du statut ML (Map<?,?> → cast via Object)
        Object statusObj = mlHealth != null ? mlHealth.get("status") : null;
        String mlStatus  = statusObj != null ? statusObj.toString() : "UNKNOWN";

        return StatsDto.builder()
                .totalEvents(totalEvents)
                .totalAlerts(totalAlerts)
                .critiques(critiques)
                .moyens(moyens)
                .unacknowledged(unacked)
                .sequences(sequences)
                .mlStatus(mlStatus)
                .baseline(baseline)
                .build();
    }

    /** Acquittement d'une alerte par l'analyste SOC. */
    @Transactional
    public AlertDto acknowledge(Long alertId, String comment) {
        AnomalyAlert alert = alertRepo.findById(alertId)
                .orElseThrow(() -> new NoSuchElementException("Alerte #" + alertId + " introuvable"));
        alert.setAcknowledged(true);
        alert.setAckComment(comment != null ? comment : "Acquitté via dashboard");
        alertRepo.save(alert);
        log.info("[ACK] Alerte #{} acquittée", alertId);
        return NetworkEventService.toDto(alert, alert.getEvent());
    }
}
