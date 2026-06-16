package sn.rts.cyberdefense.dto;

import lombok.*;

@Data @NoArgsConstructor @AllArgsConstructor @Builder
public class StatsDto {
    private Long   totalEvents;
    private Long   totalAlerts;
    private Long   critiques;
    private Long   moyens;
    private Long   unacknowledged;
    private Long   sequences;
    private String mlStatus;
    private Object baseline;
}
