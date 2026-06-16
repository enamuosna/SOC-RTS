package sn.rts.cyberdefense.auth;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDateTime;
import java.util.Optional;

public interface AppUserRepository extends JpaRepository<AppUser, Long> {

    Optional<AppUser> findByUsernameIgnoreCase(String username);

    boolean existsByUsernameIgnoreCase(String username);

    @Modifying
    @Query("UPDATE AppUser u SET u.lastLogin = :ts WHERE u.username = :username")
    void updateLastLogin(String username, LocalDateTime ts);
}
