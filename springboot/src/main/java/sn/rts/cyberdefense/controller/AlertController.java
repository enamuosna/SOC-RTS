package sn.rts.cyberdefense.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.rts.cyberdefense.dto.AlertDto;
import sn.rts.cyberdefense.dto.StatsDto;
import sn.rts.cyberdefense.model.AttackSequence;
import sn.rts.cyberdefense.repository.AttackSequenceRepository;
import sn.rts.cyberdefense.service.AlertService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AlertController {

    private final AlertService             alertService;
    private final AttackSequenceRepository seqRepo;

    /** GET /api/alerts?limit=50 — Dernières alertes */
    @GetMapping("/alerts")
    public ResponseEntity<List<AlertDto>> getAlerts(
            @RequestParam(defaultValue = "50") int limit) {
        return ResponseEntity.ok(alertService.getRecent(limit));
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
