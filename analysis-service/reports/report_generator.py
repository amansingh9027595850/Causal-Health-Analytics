import csv
import io
from typing import Any, Dict
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


def generate_csv_report(analysis: Dict[str, Any]) -> bytes:
    """Generate a structured CSV report containing estimands, group comparisons, and covariate balance."""
    buf = io.StringIO()
    writer = csv.writer(buf)

    writer.writerow(["CausalHealth Research Platform - Causal Inference Analysis Report"])
    writer.writerow(["Dataset", analysis.get("datasetName", "N/A")])
    writer.writerow(["Method", analysis.get("methodLabel", analysis.get("method", "N/A"))])
    writer.writerow(["Treatment Variable", analysis.get("treatmentVariable", "N/A")])
    writer.writerow(["Outcome Variable", analysis.get("outcomeVariable", "N/A")])
    writer.writerow(["Confounders", ", ".join(analysis.get("confounders", []))])
    writer.writerow(["Sample Size (Analyzed)", analysis.get("sampleSize", {}).get("nTotal", "N/A")])
    writer.writerow([])

    writer.writerow(["ESTIMAND SUMMARY"])
    writer.writerow(["Estimand", "Available", "Estimate", "Std Error", "CI Lower", "CI Upper", "P-Value", "Significant", "Note"])
    estimands = analysis.get("estimands", {})
    for key in ("ate", "att"):
        est = estimands.get(key, {})
        writer.writerow([
            key.upper(),
            est.get("available"),
            est.get("estimate"),
            est.get("se"),
            est.get("ciLower"),
            est.get("ciUpper"),
            est.get("pValue"),
            est.get("statSignificant"),
            est.get("unavailableReason") or "",
        ])
    writer.writerow([])

    gc = analysis.get("groupComparison", {})
    writer.writerow(["GROUP COMPARISON (BEFORE vs AFTER ADJUSTMENT)"])
    writer.writerow(["Stage", "Treated Mean", "Treated SD", "Treated N", "Control Mean", "Control SD", "Control N", "Difference"])
    for stage in ("before", "after"):
        s = gc.get(stage) or {}
        writer.writerow([
            stage.capitalize(),
            s.get("treatedMean"),
            s.get("treatedStd"),
            s.get("treatedN"),
            s.get("controlMean"),
            s.get("controlStd"),
            s.get("controlN"),
            s.get("rawDifference"),
        ])
    writer.writerow([])

    cov_bal = analysis.get("covariateBalance", {})
    writer.writerow(["COVARIATE BALANCE (STANDARDIZED MEAN DIFFERENCES)"])
    writer.writerow(["Covariate", "Treated Mean (Before)", "Control Mean (Before)", "SMD Before", "Treated Mean (After)", "Control Mean (After)", "SMD After", "Balanced (<0.1)"])
    for row in cov_bal.get("covariates", []):
        writer.writerow([
            row.get("covariate"),
            row.get("treatedMeanBefore"),
            row.get("controlMeanBefore"),
            row.get("smdBefore"),
            row.get("treatedMeanAfter"),
            row.get("controlMeanAfter"),
            row.get("smdAfter"),
            row.get("balancedAfter"),
        ])

    return buf.getvalue().encode("utf-8")


def generate_pdf_report(analysis: Dict[str, Any]) -> bytes:
    """Generate a publication-style PDF report using ReportLab."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=letter,
        rightMargin=0.6 * inch,
        leftMargin=0.6 * inch,
        topMargin=0.6 * inch,
        bottomMargin=0.6 * inch,
    )
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "ReportTitle",
        parent=styles["Heading1"],
        fontSize=16,
        textColor=colors.HexColor("#0F172A"),
        spaceAfter=6,
    )
    h2_style = ParagraphStyle(
        "SectionHeading",
        parent=styles["Heading2"],
        fontSize=12,
        textColor=colors.HexColor("#0D9488"),
        spaceBefore=12,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        "Body",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=13,
        textColor=colors.HexColor("#334155"),
    )

    story = []
    story.append(Paragraph("Causal Inference Treatment Effect Report", title_style))
    story.append(
        Paragraph(
            f"<b>Dataset:</b> {analysis.get('datasetName', 'N/A')} &nbsp;|&nbsp; "
            f"<b>Method:</b> {analysis.get('methodLabel', analysis.get('method', 'N/A'))}",
            body_style,
        )
    )
    story.append(
        Paragraph(
            f"<b>Treatment:</b> {analysis.get('treatmentVariable', 'N/A')} &nbsp;|&nbsp; "
            f"<b>Outcome:</b> {analysis.get('outcomeVariable', 'N/A')} &nbsp;|&nbsp; "
            f"<b>Sample Size:</b> {analysis.get('sampleSize', {}).get('nTotal', 'N/A')} "
            f"(Treated: {analysis.get('sampleSize', {}).get('nTreated', 'N/A')}, "
            f"Control: {analysis.get('sampleSize', {}).get('nControl', 'N/A')})",
            body_style,
        )
    )
    story.append(
        Paragraph(
            f"<b>Confounders Adjusted:</b> {', '.join(analysis.get('confounders', []))}",
            body_style,
        )
    )
    story.append(Spacer(1, 10))

    # Estimands table
    story.append(Paragraph("1. Estimated Treatment Effects", h2_style))
    est_rows = [["Estimand", "Estimate", "Std. Error", "95% CI", "P-Value", "Status"]]
    estimands = analysis.get("estimands", {})
    for key in ("ate", "att"):
        e = estimands.get(key, {})
        if e.get("available"):
            ci_str = (
                f"[{e.get('ciLower')}, {e.get('ciUpper')}]"
                if e.get("ciLower") is not None
                else "N/A"
            )
            est_rows.append([
                key.upper(),
                str(e.get("estimate")),
                str(e.get("se") or "N/A"),
                ci_str,
                str(e.get("pValue") if e.get("pValue") is not None else "N/A"),
                "Significant" if e.get("statSignificant") else "Not Sig.",
            ])
        else:
            est_rows.append([key.upper(), "Unavailable", "-", "-", "-", e.get("unavailableReason") or "N/A"])

    est_table = Table(est_rows, colWidths=[0.8 * inch, 1.0 * inch, 0.9 * inch, 1.6 * inch, 0.9 * inch, 2.0 * inch])
    est_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8.5),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ])
    )
    story.append(est_table)

    # Group comparison
    story.append(Paragraph("2. Treated vs. Control Group Comparison", h2_style))
    gc = analysis.get("groupComparison", {})
    gc_rows = [["Stage", "Treated Mean (SD)", "Treated N", "Control Mean (SD)", "Control N", "Difference"]]
    for stage in ("before", "after"):
        s = gc.get(stage) or {}
        gc_rows.append([
            "Unadjusted" if stage == "before" else "Adjusted",
            f"{s.get('treatedMean', '-')} ({s.get('treatedStd', '-')})",
            str(s.get("treatedN", "-")),
            f"{s.get('controlMean', '-')} ({s.get('controlStd', '-')})",
            str(s.get("controlN", "-")),
            str(s.get("rawDifference", "-")),
        ])
    gc_table = Table(gc_rows, colWidths=[1.1 * inch, 1.5 * inch, 0.9 * inch, 1.5 * inch, 0.9 * inch, 1.3 * inch])
    gc_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0D9488")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8.5),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
        ])
    )
    story.append(gc_table)

    # Covariate balance
    cov_list = analysis.get("covariateBalance", {}).get("covariates", [])[:20]
    if cov_list:
        story.append(Paragraph("3. Covariate Balance (Standardized Mean Differences)", h2_style))
        bal_rows = [["Covariate", "SMD Before", "SMD After", "Balanced (|SMD|<0.1)"]]
        for r in cov_list:
            bal_rows.append([
                str(r.get("covariate"))[:32],
                str(r.get("smdBefore")),
                str(r.get("smdAfter") if r.get("smdAfter") is not None else "N/A"),
                "Yes" if r.get("balancedAfter") else ("No" if r.get("balancedAfter") is False else "N/A"),
            ])
        bal_table = Table(bal_rows, colWidths=[2.8 * inch, 1.4 * inch, 1.4 * inch, 1.6 * inch])
        bal_table.setStyle(
            TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0284C7")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
            ])
        )
        story.append(bal_table)

    warnings = analysis.get("warnings", [])
    if warnings:
        story.append(Paragraph("4. Diagnostic & Assumption Notes", h2_style))
        for w in warnings:
            story.append(Paragraph(f"• {w}", body_style))

    story.append(Spacer(1, 14))
    story.append(
        Paragraph(
            "<i>Disclaimer: Generated for academic causal inference research on synthetic/de-identified observational healthcare data. "
            "Valid causal interpretation requires unconfoundedness (no unmeasured confounding), positivity, and SUTVA.</i>",
            body_style,
        )
    )

    doc.build(story)
    return buf.getvalue()
