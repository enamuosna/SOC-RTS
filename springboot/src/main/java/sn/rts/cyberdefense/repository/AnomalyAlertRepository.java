package sn.rts.cyberdefense.repository;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import sn.rts.cyberdefense.model.AnomalyAlert;
import java.util.List;

public interface AnomalyAlertRepository extends JpaRepository<AnomalyAlert, Long> {

    @Query("SELECT a FROM AnomalyAlert a JOIN FETCH a.event e ORDER BY a.alertedAt DESC")
    List<AnomalyAlert> findRecentWithEvent(Pageable pageable);

    long countBySeverity(String severity);

    long countByAcknowledgedFalseAndSeverity(String severity);
}
