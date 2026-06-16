package sn.rts.cyberdefense.model;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "attack_sequences")
@Data @NoArgsConstructor @AllArgsConstructor @Builder
public class AttackSequence {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "detected_at")
    private LocalDateTime detectedAt;

    @Column(name = "attacker_ip", length = 15)
    private String attackerIp;

    @Column(name = "target_ip", length = 15)
    private String targetIp;

    @Column(name = "phases", columnDefinition = "TEXT")
    private String phases;       // JSON string list

    @Column(name = "max_score")
    private Integer maxScore;

    @Column(name = "alert_count")
    private Integer alertCount;

    @Column(name = "resolved")
    private Boolean resolved;

    @PrePersist
    public void prePersist() {
        if (detectedAt == null) detectedAt = LocalDateTime.now();
        if (resolved   == null) resolved   = false;
    }
}
