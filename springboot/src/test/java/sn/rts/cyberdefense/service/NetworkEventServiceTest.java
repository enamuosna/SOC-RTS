package sn.rts.cyberdefense.service;

import org.junit.jupiter.api.Test;

import java.util.LinkedHashSet;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class NetworkEventServiceTest {

    @Test
    void mapsKnownAttackTypesToKillChainPhases() {
        assertEquals("Reconnaissance",     NetworkEventService.mapPhase("Port_Scan"));
        assertEquals("Accès_Initial",      NetworkEventService.mapPhase("RDP_BruteForce"));
        assertEquals("Mouvement_Latéral",  NetworkEventService.mapPhase("SMB_AdminShares"));
        assertEquals("Exfiltration",       NetworkEventService.mapPhase("Data_Exfiltration"));
    }

    @Test
    void mapsUnknownOrNullAttackTypeToAnomaly() {
        assertEquals("Anomalie", NetworkEventService.mapPhase("Quelque_Chose"));
        assertEquals("Anomalie", NetworkEventService.mapPhase(null));
    }

    @Test
    void serializesPhasesAsJsonArray() {
        var phases = new LinkedHashSet<>(List.of("Reconnaissance", "Accès_Initial"));
        assertEquals("[\"Reconnaissance\",\"Accès_Initial\"]",
                NetworkEventService.toJsonArray(phases));
    }

    @Test
    void serializesEmptyCollectionAsEmptyArray() {
        assertEquals("[]", NetworkEventService.toJsonArray(List.of()));
    }

    @Test
    void escapesQuotesInPhaseNames() {
        assertEquals("[\"a\\\"b\"]", NetworkEventService.toJsonArray(List.of("a\"b")));
    }
}
