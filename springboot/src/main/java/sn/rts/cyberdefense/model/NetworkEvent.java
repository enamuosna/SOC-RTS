package sn.rts.cyberdefense.model;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "network_events",
    indexes = {
        @Index(name = "ix_ev_src",      columnList = "src_ip"),
        @Index(name = "ix_ev_dst",      columnList = "dst_ip"),
        @Index(name = "ix_ev_captured", columnList = "captured_at"),
        @Index(name = "ix_ev_vlan",     columnList = "vlan_src, vlan_dst"),
    })
@Data @NoArgsConstructor @AllArgsConstructor @Builder
public class NetworkEvent {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "captured_at", nullable = false)
    private LocalDateTime capturedAt;

    @Column(name = "src_ip",   length = 15, nullable = false)
    private String srcIp;

    @Column(name = "src_name", length = 64)
    private String srcName;

    @Column(name = "dst_ip",   length = 15, nullable = false)
    private String dstIp;

    @Column(name = "dst_name", length = 64)
    private String dstName;

    @Column(length = 16, nullable = false)
    private String protocol;

    @Column(nullable = false)
    private Integer port;

    @Column(name = "bytes_sent")
    private Long bytesSent;

    @Column(name = "duration_ms")
    private Integer durationMs;

    @Column(name = "vlan_src", length = 8)
    private String vlanSrc;

    @Column(name = "vlan_dst", length = 8)
    private String vlanDst;

    @Column
    private Integer hour;

    @Column(name = "is_attack")
    private Boolean isAttack;

    @Column(name = "attack_type", length = 64)
    private String attackType;

    @OneToOne(mappedBy = "event", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private AnomalyAlert alert;

    @PrePersist
    public void prePersist() {
        if (capturedAt == null) capturedAt = LocalDateTime.now();
    }
}
