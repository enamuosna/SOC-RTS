package sn.rts.cyberdefense.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.*;
import java.time.LocalDateTime;
import java.util.List;

// ── Requête : événement réseau entrant ───────────────────────────
@Data @NoArgsConstructor @AllArgsConstructor @Builder
public class NetworkEventDto {
    private String srcIp;
    private String srcName;
    private String dstIp;
    private String dstName;
    private String protocol;
    private Integer port;
    private Long bytesSent;
    private Integer durationMs;
    private String vlanSrc;
    private String vlanDst;
    private Integer hour;
    private Boolean isAttack;
    private String attackType;
}
