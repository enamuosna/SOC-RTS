package sn.rts.cyberdefense.config;

import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import sn.rts.cyberdefense.auth.UserService;

import java.util.Map;
import java.util.NoSuchElementException;

/**
 * Gestion centralisée des erreurs pour tous les contrôleurs REST.
 * Convertit les exceptions métier en réponses HTTP cohérentes (404/409/400/401)
 * au lieu de l'erreur 500 générique par défaut.
 */
@RestControllerAdvice
@Slf4j
public class GlobalExceptionHandler {

    private static ResponseEntity<Map<String, String>> body(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(Map.of("error", message));
    }

    // ── Exceptions métier (gestion des utilisateurs) ──────────────────────────
    @ExceptionHandler(UserService.AuthException.class)
    public ResponseEntity<?> handleAuth(UserService.AuthException e) {
        return body(HttpStatus.UNAUTHORIZED, e.getMessage());
    }

    @ExceptionHandler(UserService.ConflictException.class)
    public ResponseEntity<?> handleConflict(UserService.ConflictException e) {
        return body(HttpStatus.CONFLICT, e.getMessage());
    }

    @ExceptionHandler(UserService.NotFoundException.class)
    public ResponseEntity<?> handleNotFound(UserService.NotFoundException e) {
        return body(HttpStatus.NOT_FOUND, e.getMessage());
    }

    @ExceptionHandler(UserService.BusinessException.class)
    public ResponseEntity<?> handleBusiness(UserService.BusinessException e) {
        return body(HttpStatus.BAD_REQUEST, e.getMessage());
    }

    // ── Ressource introuvable (alertes, séquences…) ───────────────────────────
    @ExceptionHandler(NoSuchElementException.class)
    public ResponseEntity<?> handleNoSuchElement(NoSuchElementException e) {
        return body(HttpStatus.NOT_FOUND, e.getMessage());
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<?> handleIllegalArgument(IllegalArgumentException e) {
        return body(HttpStatus.BAD_REQUEST, e.getMessage());
    }

    // ── Filet de sécurité — toute autre exception non prévue ───────────────────
    @ExceptionHandler(Exception.class)
    public ResponseEntity<?> handleUnexpected(Exception e) {
        log.error("[ERREUR] Exception non gérée", e);
        return body(HttpStatus.INTERNAL_SERVER_ERROR, "Erreur interne du serveur");
    }
}
