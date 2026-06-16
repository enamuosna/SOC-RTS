package sn.rts.cyberdefense.auth;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "app_users",
    uniqueConstraints = @UniqueConstraint(name = "uk_user_username", columnNames = "username"))
@Data @NoArgsConstructor @AllArgsConstructor @Builder
public class AppUser {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 50)
    private String username;

    @Column(nullable = false)
    private String passwordHash;

    /** ADMIN | ANALYSTE | VIEWER */
    @Column(nullable = false, length = 20)
    private String role;

    @Column(nullable = false)
    @Builder.Default
    private boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    @Builder.Default
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @Column(name = "last_login")
    private LocalDateTime lastLogin;

    /** Note optionnelle (ex: "Analyste sécurité – équipe nuit") */
    @Column(length = 200)
    private String note;

    @PreUpdate
    void onUpdate() { this.updatedAt = LocalDateTime.now(); }
}
