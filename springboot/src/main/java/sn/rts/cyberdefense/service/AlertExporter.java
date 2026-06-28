package sn.rts.cyberdefense.service;

import com.lowagie.text.Document;
import com.lowagie.text.DocumentException;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import sn.rts.cyberdefense.dto.AlertDto;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

/**
 * Génération des exports du journal des alertes au format CSV et PDF.
 * Classe utilitaire sans état — toute la logique est statique et testable.
 */
public final class AlertExporter {

    private AlertExporter() {}

    private static final DateTimeFormatter DT =
            DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm:ss");

    private static final String[] HEADERS = {
            "ID", "Date", "Sévérité", "Score", "IForest", "LOF",
            "Source IP", "Source", "Destination IP", "Destination",
            "Protocole", "Port", "VLAN Src", "VLAN Dst", "Heure",
            "Probabilité %", "Type attaque", "Acquittée", "Explication"
    };

    // ── CSV ───────────────────────────────────────────────────────────────────

    /** Construit un CSV (séparateur « ; », compatible Excel FR) avec BOM UTF-8. */
    public static byte[] toCsv(List<AlertDto> alerts) {
        StringBuilder sb = new StringBuilder("﻿"); // BOM → accents corrects dans Excel
        sb.append(String.join(";", HEADERS)).append("\r\n");

        for (AlertDto a : alerts) {
            sb.append(csvRow(
                    str(a.getId()),
                    a.getAlertedAt() != null ? a.getAlertedAt().format(DT) : "",
                    str(a.getSeverity()),
                    str(a.getScore()),
                    str(a.getScoreIforest()),
                    str(a.getScoreLof()),
                    str(a.getSrcIp()),
                    str(a.getSrcName()),
                    str(a.getDstIp()),
                    str(a.getDstName()),
                    str(a.getProtocol()),
                    str(a.getPort()),
                    str(a.getVlanSrc()),
                    str(a.getVlanDst()),
                    str(a.getHour()),
                    str(a.getProbabilityPct()),
                    str(a.getAttackType()),
                    Boolean.TRUE.equals(a.getAcknowledged()) ? "Oui" : "Non",
                    str(a.getExplanation())
            )).append("\r\n");
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    private static String csvRow(String... cells) {
        StringBuilder row = new StringBuilder();
        for (int i = 0; i < cells.length; i++) {
            if (i > 0) row.append(';');
            row.append(csvEscape(cells[i]));
        }
        return row.toString();
    }

    /** Échappe une valeur CSV : guillemets si elle contient ; " ou un saut de ligne. */
    static String csvEscape(String value) {
        if (value == null) return "";
        boolean mustQuote = value.contains(";") || value.contains("\"")
                || value.contains("\n") || value.contains("\r");
        if (!mustQuote) return value;
        return "\"" + value.replace("\"", "\"\"") + "\"";
    }

    private static String str(Object o) { return o == null ? "" : o.toString(); }

    // ── PDF ───────────────────────────────────────────────────────────────────

    /** Construit un rapport PDF (A4 paysage) du journal des alertes. */
    public static byte[] toPdf(List<AlertDto> alerts, String filterLabel) {
        Font titleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 16, new Color(0, 90, 130));
        Font subFont   = FontFactory.getFont(FontFactory.HELVETICA, 9, Color.DARK_GRAY);
        Font headFont  = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 8, Color.WHITE);
        Font cellFont  = FontFactory.getFont(FontFactory.HELVETICA, 8, new Color(40, 40, 40));

        Document doc = new Document(PageSize.A4.rotate(), 36, 36, 42, 36);
        ByteArrayOutputStream baos = new ByteArrayOutputStream();

        try {
            PdfWriter.getInstance(doc, baos);
            doc.open();

            Paragraph title = new Paragraph("RTS CyberDéfense — Journal des alertes SOC", titleFont);
            doc.add(title);

            String subtitle = "Généré le " + LocalDateTime.now().format(DT)
                    + "  ·  " + alerts.size() + " alerte(s)"
                    + (filterLabel != null && !filterLabel.isBlank() ? "  ·  Filtre : " + filterLabel : "");
            Paragraph sub = new Paragraph(subtitle, subFont);
            sub.setSpacingAfter(10);
            doc.add(sub);

            String[] cols = { "Date", "Sévérité", "Score", "Source", "Destination", "Proto:Port", "VLAN", "Type", "Acq." };
            PdfPTable table = new PdfPTable(new float[]{ 2.0f, 1.3f, 0.9f, 2.7f, 2.7f, 1.5f, 1.2f, 1.7f, 0.8f });
            table.setWidthPercentage(100);
            table.setHeaderRows(1);

            Color headerBg = new Color(0, 90, 130);
            for (String c : cols) {
                PdfPCell hc = new PdfPCell(new Phrase(c, headFont));
                hc.setBackgroundColor(headerBg);
                hc.setPadding(5);
                table.addCell(hc);
            }

            for (AlertDto a : alerts) {
                table.addCell(cell(a.getAlertedAt() != null ? a.getAlertedAt().format(DT) : "", cellFont));

                Font sevFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 8, severityColor(a.getSeverity()));
                table.addCell(cell(str(a.getSeverity()), sevFont));

                table.addCell(cell(str(a.getScore()), cellFont));
                table.addCell(cell(a.getSrcIp() + "\n" + str(a.getSrcName()), cellFont));
                table.addCell(cell(a.getDstIp() + "\n" + str(a.getDstName()), cellFont));
                table.addCell(cell(a.getProtocol() + ":" + a.getPort(), cellFont));
                table.addCell(cell(a.getVlanSrc() + "→" + a.getVlanDst(), cellFont));
                table.addCell(cell(str(a.getAttackType()), cellFont));
                table.addCell(cell(Boolean.TRUE.equals(a.getAcknowledged()) ? "Oui" : "Non", cellFont));
            }

            doc.add(table);
            doc.close();
        } catch (DocumentException e) {
            throw new IllegalStateException("Échec de génération du PDF : " + e.getMessage(), e);
        }
        return baos.toByteArray();
    }

    private static PdfPCell cell(String text, Font font) {
        PdfPCell c = new PdfPCell(new Phrase(text, font));
        c.setPadding(4);
        return c;
    }

    private static Color severityColor(String severity) {
        if ("CRITIQUE".equals(severity)) return new Color(200, 30, 50);
        if ("MOYEN".equals(severity))    return new Color(200, 140, 0);
        return new Color(40, 40, 40);
    }
}
