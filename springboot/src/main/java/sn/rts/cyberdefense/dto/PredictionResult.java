package sn.rts.cyberdefense.dto;

import lombok.*;
import java.time.LocalDateTime;

// ── Réponse du microservice ML Flask ─────────────────────────────
@Data @NoArgsConstructor @AllArgsConstructor @Builder
public class PredictionResult {
    private Integer score;
    private Integer scoreIforest;
    private Integer scoreLof;
    private String  severity;
    private Double  probabilityPct;
    private String  explanation;
    private Boolean attackDetected;
    private String  timestamp;
}
