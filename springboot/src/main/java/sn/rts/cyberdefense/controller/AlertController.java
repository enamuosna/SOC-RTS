package sn.rts.cyberdefense.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.rts.cyberdefense.dto.AlertDto;
import sn.rts.cyberdefense.dto.PageResponse;
import sn.rts.cyberdefense.dto.StatsDto;
import sn.rts.cyberdefense.model.AttackSequence;
import sn.rts.cyberdefense.repository.AttackSequenceRepository;
import sn.rts.cyberdefense.service.AlertService;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AlertController {

    private final AlertService             alertService;
    private final AttackSequenceRepository seqRepo;

    private static final DateTimeFormatter FILE_TS =
            DateTimeFormatter.ofPattern("yyyyMMdd_HHmm");

    /** GET /api/alerts?limit=50 — Dernières alertes (liste simple, dashboard) */
    @GetMapping("/alerts")
    public ResponseEntity<List<AlertDto>> getAlerts(
            @RequestParam(defaultValue = "50") int limit) {
        return ResponseEntity.ok(alertService.getRecent(limit));
    }

    /** GET /api/alerts/page — Journal paginé avec filtres optionnels */
    @GetMapping("/alerts/page")
    public ResponseEntity<PageResponse<AlertDto>> getAlertsPage(
            @RequestParam(defaultValue = "0")  int page,
            @RequestParam(defaultValue = "25") int size,
            @RequestParam(required = false) String severity,
            @RequestParam(required = false) Boolean acknowledged) {
        return ResponseEntity.ok(alertService.getPage(page, size, severity, acknowledged));
    }

    /** GET /api/alerts/export?format=csv|pdf — Export du journal filtré */
    @GetMapping("/alerts/export")
    public ResponseEntity<byte[]> export(
            @RequestParam(defaultValue = "csv") String format,
            @RequestParam(required = false) String severity,
            @RequestParam(required = false) Boolean acknowledged) {

        boolean pdf = "pdf".equalsIgnoreCase(format);
        byte[] body = pdf
                ? alertService.exportPdf(severity, acknowledged)
                : alertService.exportCsv(severity, acknowledged);

        String filename = "alertes_" + LocalDateTime.now().format(FILE_TS) + (pdf ? ".pdf" : ".csv");
        MediaType type = pdf ? MediaType.APPLICATION_PDF : MediaType.parseMediaType("text/csv");

        return ResponseEntity.ok()
                .contentType(type)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(filename).build().toString())
                .body(body);
    }

    /** PATCH /api/alerts/{id}/acknowledge — Acquittement SOC */
    @PatchMapping("/alerts/{id}/acknowledge")
    public ResponseEntity<AlertDto> acknowledge(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> body) {
        String comment = body != null ? body.get("comment") : null;
        return ResponseEntity.ok(alertService.acknowledge(id, comment));
    }

    /** GET /api/stats — KPIs pour le dashboard */
    @GetMapping("/stats")
    public ResponseEntity<StatsDto> stats() {
        return ResponseEntity.ok(alertService.getStats());
    }

    /** GET /api/sequences — Séquences d'attaque corrélées */
    @GetMapping("/sequences")
    public ResponseEntity<List<AttackSequence>> sequences() {
        return ResponseEntity.ok(seqRepo.findTop20ByOrderByDetectedAtDesc());
    }

    /** PATCH /api/sequences/{id}/resolve */
    @PatchMapping("/sequences/{id}/resolve")
    public ResponseEntity<AttackSequence> resolve(@PathVariable Long id) {
        return seqRepo.findById(id).map(seq -> {
            seq.setResolved(true);
            return ResponseEntity.ok(seqRepo.save(seq));
        }).orElse(ResponseEntity.notFound().build());
    }

    /** GET /api/ml/health — Proxy health du microservice ML */
    @GetMapping("/ml/health")
    public ResponseEntity<Map<?, ?>> mlHealth() {
        return ResponseEntity.ok(alertService.getStats().getBaseline() != null
                ? Map.of("status", alertService.getStats().getMlStatus())
                : Map.of("status", "UNKNOWN"));
    }
}
