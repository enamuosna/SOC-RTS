package sn.rts.cyberdefense.service;

import org.junit.jupiter.api.Test;
import sn.rts.cyberdefense.dto.AlertDto;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class AlertExporterTest {

    private AlertDto sampleAlert() {
        return AlertDto.builder()
                .id(1L).alertedAt(LocalDateTime.of(2026, 6, 24, 3, 15, 0))
                .severity("CRITIQUE").score(92).scoreIforest(80).scoreLof(60)
                .srcIp("10.10.0.10").srcName("PC-Journaliste-01")
                .dstIp("10.20.0.10").dstName("Serveur-Playout-01")
                .protocol("RDP").port(3389).vlanSrc("IT").vlanDst("OT").hour(3)
                .probabilityPct(0.02).attackType("RDP_BruteForce").acknowledged(false)
                .explanation("Cross-VLAN IT->OT; brute force détecté")
                .build();
    }

    @Test
    void csvKeepsPlainValuesUnquoted() {
        assertEquals("abc", AlertExporter.csvEscape("abc"));
        assertEquals("", AlertExporter.csvEscape(null));
    }

    @Test
    void csvQuotesValuesWithSeparatorOrQuote() {
        assertEquals("\"a;b\"", AlertExporter.csvEscape("a;b"));
        assertEquals("\"say \"\"hi\"\"\"", AlertExporter.csvEscape("say \"hi\""));
        assertEquals("\"line1\nline2\"", AlertExporter.csvEscape("line1\nline2"));
    }

    @Test
    void csvContainsHeaderAndQuotedExplanation() {
        String csv = new String(AlertExporter.toCsv(List.of(sampleAlert())), StandardCharsets.UTF_8);

        assertTrue(csv.contains("ID;Date;Sévérité"), "en-tête présente");
        assertTrue(csv.contains("CRITIQUE"));
        assertTrue(csv.contains("\"Cross-VLAN IT->OT; brute force détecté\""),
                "l'explication contenant « ; » doit être entre guillemets");
    }

    @Test
    void pdfStartsWithPdfMagicBytes() {
        byte[] pdf = AlertExporter.toPdf(List.of(sampleAlert()), "sévérité=CRITIQUE");

        assertTrue(pdf.length > 0);
        String header = new String(pdf, 0, 4, StandardCharsets.US_ASCII);
        assertEquals("%PDF", header, "le fichier doit commencer par la signature PDF");
    }

    @Test
    void pdfHandlesEmptyList() {
        byte[] pdf = AlertExporter.toPdf(List.of(), null);
        assertTrue(pdf.length > 0);
    }
}
