package sn.rts.cyberdefense.auth;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
@Slf4j
public class UserService {

    private final AppUserRepository repo;
    private final PasswordEncoder   encoder;

    private static final Set<String> VALID_ROLES = Set.of("ADMIN","ANALYSTE","VIEWER");

    // ── DTOs ────────────────────────────────────────────────────────────────

    public record UserDto(
        Long   id,
        String username,
        String role,
        boolean active,
        String  note,
        String  createdAt,
        String  lastLogin
    ) {}

    public record CreateRequest(String username, String password, String role, String note) {}
    public record UpdateRequest(String role, Boolean active, String note) {}
    public record ChangePasswordRequest(String oldPassword, String newPassword) {}

    // ── Seed initial — 3 comptes par défaut au premier démarrage ────────────

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void seedDefaultUsers() {
        if (repo.count() > 0) return;   // déjà initialisé

        log.info("[USERS] Création des comptes par défaut…");
        seed("admin",    "RTS@Admin2024",   "ADMIN",    "Administrateur système RTS");
        seed("analyste", "SOC@Analyste1",   "ANALYSTE", "Analyste SOC – équipe jour");
        seed("viewer",   "RTS@Viewer99",    "VIEWER",   "Accès lecture seule");
        log.info("[USERS] 3 comptes créés (admin / analyste / viewer)");
    }

    private void seed(String username, String pwd, String role, String note) {
        repo.save(AppUser.builder()
            .username(username)
            .passwordHash(encoder.encode(pwd))
            .role(role)
            .active(true)
            .note(note)
            .build());
    }

    // ── Authentification ─────────────────────────────────────────────────────

    public AppUser authenticate(String username, String password) {
        AppUser user = repo.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new AuthException("Identifiants invalides"));
        if (!user.isActive())
            throw new AuthException("Compte désactivé");
        if (!encoder.matches(password, user.getPasswordHash()))
            throw new AuthException("Identifiants invalides");
        return user;
    }

    @Transactional
    public void recordLogin(String username) {
        repo.updateLastLogin(username, LocalDateTime.now());
    }

    // ── CRUD admin ───────────────────────────────────────────────────────────

    public List<UserDto> findAll() {
        return repo.findAll().stream().map(this::toDto).toList();
    }

    public UserDto findById(Long id) {
        return toDto(getOrThrow(id));
    }

    @Transactional
    public UserDto create(CreateRequest req) {
        validateUsername(req.username());
        validateRole(req.role());
        validatePassword(req.password());

        if (repo.existsByUsernameIgnoreCase(req.username()))
            throw new ConflictException("Username '" + req.username() + "' déjà utilisé");

        AppUser user = repo.save(AppUser.builder()
            .username(req.username().toLowerCase().trim())
            .passwordHash(encoder.encode(req.password()))
            .role(req.role().toUpperCase())
            .active(true)
            .note(req.note())
            .build());

        log.info("[USERS] Créé : {} ({})", user.getUsername(), user.getRole());
        return toDto(user);
    }

    @Transactional
    public UserDto update(Long id, UpdateRequest req) {
        AppUser user = getOrThrow(id);

        if ("admin".equalsIgnoreCase(user.getUsername()) && Boolean.FALSE.equals(req.active()))
            throw new BusinessException("Impossible de désactiver le compte admin principal");

        if (req.role() != null) {
            validateRole(req.role());
            user.setRole(req.role().toUpperCase());
        }
        if (req.active() != null)  user.setActive(req.active());
        if (req.note()   != null)  user.setNote(req.note());

        log.info("[USERS] Mis à jour : {} → role={} active={}", user.getUsername(), user.getRole(), user.isActive());
        return toDto(repo.save(user));
    }

    @Transactional
    public void resetPassword(Long id, String newPassword) {
        validatePassword(newPassword);
        AppUser user = getOrThrow(id);
        user.setPasswordHash(encoder.encode(newPassword));
        repo.save(user);
        log.info("[USERS] Mot de passe réinitialisé : {}", user.getUsername());
    }

    @Transactional
    public void changeOwnPassword(String username, String oldPwd, String newPwd) {
        AppUser user = repo.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new AuthException("Utilisateur introuvable"));
        if (!encoder.matches(oldPwd, user.getPasswordHash()))
            throw new AuthException("Ancien mot de passe incorrect");
        validatePassword(newPwd);
        user.setPasswordHash(encoder.encode(newPwd));
        repo.save(user);
        log.info("[USERS] Mot de passe changé par l'utilisateur : {}", username);
    }

    @Transactional
    public void delete(Long id) {
        AppUser user = getOrThrow(id);
        if ("admin".equalsIgnoreCase(user.getUsername()))
            throw new BusinessException("Impossible de supprimer le compte admin principal");
        repo.delete(user);
        log.info("[USERS] Supprimé : {}", user.getUsername());
    }

    // ── Helpers ──────────────────────────────────────────────────────────────

    private AppUser getOrThrow(Long id) {
        return repo.findById(id)
                .orElseThrow(() -> new NotFoundException("Utilisateur #" + id + " introuvable"));
    }

    private UserDto toDto(AppUser u) {
        return new UserDto(
            u.getId(), u.getUsername(), u.getRole(), u.isActive(), u.getNote(),
            u.getCreatedAt() != null ? u.getCreatedAt().toString() : null,
            u.getLastLogin()  != null ? u.getLastLogin().toString()  : null
        );
    }

    private void validateRole(String role) {
        if (role == null || !VALID_ROLES.contains(role.toUpperCase()))
            throw new BusinessException("Rôle invalide. Valeurs acceptées : ADMIN, ANALYSTE, VIEWER");
    }

    private void validateUsername(String username) {
        if (username == null || username.isBlank() || username.length() < 3 || username.length() > 30)
            throw new BusinessException("Username requis (3-30 caractères)");
        if (!username.matches("[a-zA-Z0-9_.-]+"))
            throw new BusinessException("Username : lettres, chiffres, _ . - uniquement");
    }

    private void validatePassword(String pwd) {
        if (pwd == null || pwd.length() < 8)
            throw new BusinessException("Mot de passe minimum 8 caractères");
    }

    // ── Exceptions métier ────────────────────────────────────────────────────
    public static class AuthException     extends RuntimeException { public AuthException(String m)     { super(m); } }
    public static class ConflictException extends RuntimeException { public ConflictException(String m) { super(m); } }
    public static class NotFoundException extends RuntimeException { public NotFoundException(String m) { super(m); } }
    public static class BusinessException extends RuntimeException { public BusinessException(String m) { super(m); } }
}
