package sn.rts.cyberdefense.repository;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import sn.rts.cyberdefense.model.NetworkEvent;
import java.util.List;

public interface NetworkEventRepository extends JpaRepository<NetworkEvent, Long> {

    @Query("SELECT e FROM NetworkEvent e ORDER BY e.capturedAt DESC")
    List<NetworkEvent> findRecent(Pageable pageable);

    long countByIsAttackTrue();
}
