package sn.rts.cyberdefense.dto;

import lombok.*;
import java.time.LocalDateTime;

@Data @NoArgsConstructor @AllArgsConstructor @Builder
public class AlertDto {
    private Long          id;
    private LocalDateTime alertedAt;
    private Integer       score;
    private Integer       scoreIforest;
    private Integer       scoreLof;
    private String        severity;
    private String        explanation;
    private Double        probabilityPct;
    private Boolean       attackDetected;
    private String        attackType;
    private Boolean       acknowledged;
    // Champs de l'événement associé
    private String        srcIp;
    private String        srcName;
    private String        dstIp;
    private String        dstName;
    private String        protocol;
    private Integer       port;
    private String        vlanSrc;
    private String        vlanDst;
    private Integer       hour;
}
