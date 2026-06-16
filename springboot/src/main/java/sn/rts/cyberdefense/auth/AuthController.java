package sn.rts.cyberdefense.auth;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import sn.rts.cyberdefense.security.JwtService;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@Slf4j
public class AuthController {

    private final JwtService  jwtService;
    private final UserService userService;

    public record LoginRequest(String username, String password) {}
    public record LoginResponse(String token, String username, String role, long expiresIn) {}

    // ── POST /api/auth/login ─────────────────────────────────────────────────
    @PostMapping("/login")
    @Transactional
    public ResponseEntity<?> login(@RequestBody LoginRequest req) {
        if (req.username() == null || req.password() == null)
            return ResponseEntity.badRequest().body(Map.of("error", "username et password requis"));

        try {
            AppUser user = userService.authenticate(req.username().trim(), req.password());
            userService.recordLogin(user.getUsername());

            String token = jwtService.generate(user.getUsername(), user.getRole());
            log.info("[AUTH] Login réussi → {} ({})", user.getUsername(), user.getRole());

            return ResponseEntity.ok(new LoginResponse(
                token, user.getUsername(), user.getRole(), 86_400_000L));

        } catch (UserService.AuthException e) {
            log.warn("[AUTH] Échec login → '{}' : {}", req.username(), e.getMessage());
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", e.getMessage()));
        }
    }

    // ── GET /api/auth/me ─────────────────────────────────────────────────────
    @GetMapping("/me")
    public ResponseEntity<?> me() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated())
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        String role = auth.getAuthorities().stream().findFirst()
                .map(a -> a.getAuthority().replace("ROLE_","")).orElse("UNKNOWN");
        return ResponseEntity.ok(Map.of("username", auth.getName(), "role", role));
    }
}
