package sn.rts.cyberdefense.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import sn.rts.cyberdefense.model.AttackSequence;
import java.util.List;

public interface AttackSequenceRepository extends JpaRepository<AttackSequence, Long> {
    List<AttackSequence> findTop20ByOrderByDetectedAtDesc();
    List<AttackSequence> findByResolvedFalse();
}
