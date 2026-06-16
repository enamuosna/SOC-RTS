package sn.rts.cyberdefense.auth;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService svc;

    // ── GET /api/users          (ADMIN) ─────────────────────────────────────
    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public List<UserService.UserDto> list() {
        return svc.findAll();
    }

    // ── GET /api/users/{id}     (ADMIN) ─────────────────────────────────────
    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public UserService.UserDto get(@PathVariable Long id) {
        return svc.findById(id);
    }

    // ── POST /api/users         (ADMIN) ─────────────────────────────────────
    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<UserService.UserDto> create(
            @RequestBody UserService.CreateRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(svc.create(req));
    }

    // ── PATCH /api/users/{id}   (ADMIN) ─────────────────────────────────────
    @PatchMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public UserService.UserDto update(
            @PathVariable Long id,
            @RequestBody UserService.UpdateRequest req) {
        return svc.update(id, req);
    }

    // ── POST /api/users/{id}/reset-password (ADMIN) ─────────────────────────
    @PostMapping("/{id}/reset-password")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> resetPassword(
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {
        String newPwd = body.get("newPassword");
        if (newPwd == null || newPwd.isBlank())
            return ResponseEntity.badRequest().body(Map.of("error", "newPassword requis"));
        svc.resetPassword(id, newPwd);
        return ResponseEntity.ok(Map.of("message", "Mot de passe réinitialisé"));
    }

    // ── DELETE /api/users/{id}  (ADMIN) ─────────────────────────────────────
    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<?> delete(@PathVariable Long id) {
        svc.delete(id);
        return ResponseEntity.noContent().build();
    }

    // ── POST /api/users/me/change-password  (tout utilisateur connecté) ─────
    @PostMapping("/me/change-password")
    public ResponseEntity<?> changeOwnPassword(
            Authentication auth,
            @RequestBody UserService.ChangePasswordRequest req) {
        svc.changeOwnPassword(auth.getName(), req.oldPassword(), req.newPassword());
        return ResponseEntity.ok(Map.of("message", "Mot de passe modifié"));
    }

    // ── Gestion des erreurs ──────────────────────────────────────────────────
    @ExceptionHandler(UserService.AuthException.class)
    public ResponseEntity<?> handleAuth(UserService.AuthException e) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", e.getMessage()));
    }
    @ExceptionHandler(UserService.ConflictException.class)
    public ResponseEntity<?> handleConflict(UserService.ConflictException e) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", e.getMessage()));
    }
    @ExceptionHandler(UserService.NotFoundException.class)
    public ResponseEntity<?> handleNotFound(UserService.NotFoundException e) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", e.getMessage()));
    }
    @ExceptionHandler(UserService.BusinessException.class)
    public ResponseEntity<?> handleBusiness(UserService.BusinessException e) {
        return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
    }
}
