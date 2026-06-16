package sn.rts.cyberdefense.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import sn.rts.cyberdefense.dto.AlertDto;
import sn.rts.cyberdefense.dto.NetworkEventDto;
import sn.rts.cyberdefense.service.NetworkEventService;

import java.util.ArrayList;
import java.util.List;

@RestController
@RequestMapping("/api/events")
@RequiredArgsConstructor
public class EventController {

    private final NetworkEventService eventService;

    /**
     * POST /api/events
     * Reçoit un événement réseau, le score via Flask ML, persiste l'alerte si détectée.
     */
    @PostMapping
    public ResponseEntity<AlertDto> ingest(@RequestBody NetworkEventDto dto) {
        AlertDto alert = eventService.processEvent(dto);
        if (alert != null) {
            return ResponseEntity.ok(alert);
        }
        return ResponseEntity.noContent().build();  // 204 = trafic normal
    }

    /**
     * POST /api/events/batch
     * Traite une liste d'événements en une seule requête (simulation / tests).
     */
    @PostMapping("/batch")
    public ResponseEntity<List<AlertDto>> ingestBatch(@RequestBody List<NetworkEventDto> events) {
        List<AlertDto> alerts = new ArrayList<>();
        for (NetworkEventDto dto : events) {
            AlertDto alert = eventService.processEvent(dto);
            if (alert != null) alerts.add(alert);
        }
        return ResponseEntity.ok(alerts);
    }
}
