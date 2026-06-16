package sn.rts.cyberdefense.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;
import sn.rts.cyberdefense.dto.NetworkEventDto;
import sn.rts.cyberdefense.dto.PredictionResult;

import java.time.Duration;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class MlClientService {

    private final WebClient mlWebClient;

    @Value("${ml.service.timeout-seconds:10}")
    private int timeoutSeconds;

    /**
     * Envoie un événement réseau au microservice Flask et retourne le score d'anomalie.
     * En cas d'indisponibilité Flask, retourne un résultat dégradé (score 0) sans crash.
     */
    public PredictionResult predict(NetworkEventDto event) {
        try {
            return mlWebClient.post()
                    .uri("/api/ml/predict")
                    .bodyValue(event)
                    .retrieve()
                    .bodyToMono(PredictionResult.class)
                    .timeout(Duration.ofSeconds(timeoutSeconds))
                    .onErrorResume(ex -> {
                        log.warn("[ML] Microservice indisponible : {}", ex.getMessage());
                        return Mono.just(fallback());
                    })
                    .block();
        } catch (Exception e) {
            log.error("[ML] Erreur inattendue : {}", e.getMessage());
            return fallback();
        }
    }

    /** Vérifie l'état de santé du microservice ML. */
    public Map<?, ?> health() {
        try {
            return mlWebClient.get()
                    .uri("/api/ml/health")
                    .retrieve()
                    .bodyToMono(Map.class)
                    .timeout(Duration.ofSeconds(3))
                    .onErrorReturn(Map.of("status", "DOWN"))
                    .block();
        } catch (Exception e) {
            return Map.of("status", "DOWN", "error", e.getMessage());
        }
    }

    /** Récupère les statistiques de baseline depuis Flask. */
    public Map<?, ?> baseline() {
        try {
            return mlWebClient.get()
                    .uri("/api/ml/baseline")
                    .retrieve()
                    .bodyToMono(Map.class)
                    .timeout(Duration.ofSeconds(5))
                    .onErrorReturn(Map.of("error", "unavailable"))
                    .block();
        } catch (Exception e) {
            return Map.of("error", e.getMessage());
        }
    }

    private PredictionResult fallback() {
        return PredictionResult.builder()
                .score(0).scoreIforest(0).scoreLof(0)
                .severity("UNKNOWN")
                .probabilityPct(100.0)
                .explanation("Microservice ML indisponible — analyse impossible.")
                .attackDetected(false)
                .build();
    }
}
