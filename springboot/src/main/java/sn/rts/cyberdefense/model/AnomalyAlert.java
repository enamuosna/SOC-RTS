package sn.rts.cyberdefense.model;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "anomaly_alerts",
    indexes = {
        @Index(name = "ix_al_score",    columnList = "score"),
        @Index(name = "ix_al_severity", columnList = "severity"),
        @Index(name = "ix_al_alerted",  columnList = "alerted_at"),
    })
@Data @NoArgsConstructor @AllArgsConstructor @Builder
public class AnomalyAlert {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "event_id", nullable = false)
    private NetworkEvent event;

    @Column(name = "alerted_at", nullable = false)
    private LocalDateTime alertedAt;

    @Column(nullable = false)
    private Integer score;

    @Column(length = 16, nullable = false)
    private String severity;

    @Column(columnDefinition = "TEXT")
    private String explanation;

    @Column(name = "probability_pct")
    private Double probabilityPct;

    @Column(name = "score_iforest")
    private Integer scoreIforest;

    @Column(name = "score_lof")
    private Integer scoreLof;

    @Column(name = "attack_detected")
    private Boolean attackDetected;

    @Column(name = "attack_type", length = 64)
    private String attackType;

    @Column(name = "acknowledged")
    private Boolean acknowledged;

    @Column(name = "ack_comment", columnDefinition = "TEXT")
    private String ackComment;

    @PrePersist
    public void prePersist() {
        if (alertedAt   == null) alertedAt   = LocalDateTime.now();
        if (acknowledged == null) acknowledged = false;
    }
}
