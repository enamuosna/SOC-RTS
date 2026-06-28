package sn.rts.cyberdefense.dto;

import java.util.List;

/**
 * Enveloppe de pagination renvoyée par l'API (sérialisation JSON stable,
 * contrairement à PageImpl de Spring Data).
 */
public record PageResponse<T>(
        List<T> content,
        long    totalElements,
        int     totalPages,
        int     page,
        int     size
) {}
