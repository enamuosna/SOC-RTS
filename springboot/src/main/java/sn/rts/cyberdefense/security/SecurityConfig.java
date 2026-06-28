package sn.rts.cyberdefense.security;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtFilter jwtFilter;

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .csrf(AbstractHttpConfigurer::disable)
            .cors(c -> c.configurationSource(corsSource()))
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            // 401 si non authentifié (token absent/expiré/invalide) → déconnexion auto côté front.
            // 403 si authentifié mais rôle insuffisant (pas de déconnexion).
            .exceptionHandling(e -> e
                    .authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED))
                    .accessDeniedHandler((req, res, ex) -> res.setStatus(HttpStatus.FORBIDDEN.value())))
            .authorizeHttpRequests(auth -> auth
                // ── Endpoint de login public ──────────────────────────
                .requestMatchers("/api/auth/login").permitAll()
                // ── Healthcheck (appelé par Docker) ───────────────────
                .requestMatchers("/api/stats").permitAll()
                // ── Injection d'événements : ADMIN + ANALYSTE ─────────
                .requestMatchers(HttpMethod.POST, "/api/events/**")
                    .hasAnyRole("ADMIN", "ANALYSTE")
                // ── Acquittement alertes : ADMIN + ANALYSTE ───────────
                .requestMatchers(HttpMethod.PATCH, "/api/alerts/**")
                    .hasAnyRole("ADMIN", "ANALYSTE")
                // ── Changement de son propre mot de passe : tout utilisateur connecté
                .requestMatchers(HttpMethod.POST, "/api/users/me/change-password")
                    .authenticated()
                // ── Gestion utilisateurs : ADMIN seulement
                .requestMatchers("/api/users/**").hasRole("ADMIN")
                // ── Résolution séquences : ADMIN seulement ────────────
                .requestMatchers(HttpMethod.PATCH, "/api/sequences/**")
                    .hasRole("ADMIN")
                // ── Lecture : tous les rôles authentifiés ─────────────
                .anyRequest().authenticated()
            )
            .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsSource() {
        var cfg = new CorsConfiguration();
        cfg.setAllowedOriginPatterns(List.of("*"));
        cfg.setAllowedMethods(List.of("GET","POST","PATCH","PUT","DELETE","OPTIONS"));
        cfg.setAllowedHeaders(List.of("*"));
        cfg.setAllowCredentials(true);
        var src = new UrlBasedCorsConfigurationSource();
        src.registerCorsConfiguration("/**", cfg);
        return src;
    }
}
