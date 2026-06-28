package sn.rts.cyberdefense.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import sn.rts.cyberdefense.dto.AlertDto;
import sn.rts.cyberdefense.dto.PageResponse;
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

    private static final int EXPORT_CAP = 10_000;

    /** Dernières alertes (max 50), ordonnées par date desc. */
    public List<AlertDto> getRecent(int limit) {
        return alertRepo.findRecentWithEvent(PageRequest.of(0, limit))
                .stream()
                .map(a -> NetworkEventService.toDto(a, a.getEvent()))
                .toList();
    }

    /** Journal paginé avec filtres optionnels (sévérité, acquittement). */
    public PageResponse<AlertDto> getPage(int page, int size, String severity, Boolean acknowledged) {
        int safeSize = Math.min(Math.max(size, 1), 200);
        int safePage = Math.max(page, 0);
        Pageable pageable = PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "alertedAt"));

        Page<AnomalyAlert> result = query(severity, acknowledged, pageable);
        List<AlertDto> content = result.getContent().stream()
                .map(a -> NetworkEventService.toDto(a, a.getEvent()))
                .toList();

        return new PageResponse<>(content, result.getTotalElements(),
                result.getTotalPages(), result.getNumber(), result.getSize());
    }

    /** Export CSV du journal filtré (jusqu'à {@value #EXPORT_CAP} lignes). */
    public byte[] exportCsv(String severity, Boolean acknowledged) {
        return AlertExporter.toCsv(fetchForExport(severity, acknowledged));
    }

    /** Export PDF du journal filtré (jusqu'à {@value #EXPORT_CAP} lignes). */
    public byte[] exportPdf(String severity, Boolean acknowledged) {
        return AlertExporter.toPdf(fetchForExport(severity, acknowledged), filterLabel(severity, acknowledged));
    }

    private List<AlertDto> fetchForExport(String severity, Boolean acknowledged) {
        Pageable pageable = PageRequest.of(0, EXPORT_CAP, Sort.by(Sort.Direction.DESC, "alertedAt"));
        return query(severity, acknowledged, pageable).getContent().stream()
                .map(a -> NetworkEventService.toDto(a, a.getEvent()))
                .toList();
    }

    /** Choisit la requête repository selon les filtres présents. */
    private Page<AnomalyAlert> query(String severity, Boolean acknowledged, Pageable pageable) {
        boolean hasSeverity = severity != null && !severity.isBlank();
        if (hasSeverity && acknowledged != null)
            return alertRepo.findBySeverityAndAcknowledged(severity, acknowledged, pageable);
        if (hasSeverity)
            return alertRepo.findBySeverity(severity, pageable);
        if (acknowledged != null)
            return alertRepo.findByAcknowledged(acknowledged, pageable);
        return alertRepo.findAllWithEvent(pageable);
    }

    private static String filterLabel(String severity, Boolean acknowledged) {
        StringBuilder sb = new StringBuilder();
        if (severity != null && !severity.isBlank()) sb.append("sévérité=").append(severity);
        if (acknowledged != null) {
            if (sb.length() > 0) sb.append(", ");
            sb.append(acknowledged ? "acquittées" : "non acquittées");
        }
        return sb.toString();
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
