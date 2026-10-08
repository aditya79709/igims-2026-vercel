"""Generate the public, credential-free team manual from the in-app guide source."""
import json
import shutil
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
guide = json.loads((ROOT / "src/data/teamEntryGuide.json").read_text())
output = ROOT / "output/pdf/cerebrexia-team-entry-guide.pdf"
output.parent.mkdir(parents=True, exist_ok=True)
public = ROOT / "public/guides/cerebrexia-team-entry-guide.pdf"
public.parent.mkdir(parents=True, exist_ok=True)

INK = colors.HexColor("#1c2028")
MUTED = colors.HexColor("#505866")
RED = colors.HexColor("#a7192d")
LIGHT = colors.HexColor("#f2f4f7")
WIDTH = A4[0] - 88
body = ParagraphStyle("Body", fontName="Helvetica", fontSize=10.5, leading=14.5, textColor=INK, spaceAfter=7)
intro = ParagraphStyle("Intro", parent=body, fontSize=11, leading=15.5, textColor=MUTED, spaceAfter=12)
heading = ParagraphStyle("Heading", parent=body, fontName="Helvetica-Bold", fontSize=12.5, leading=16, spaceBefore=10, spaceAfter=7, keepWithNext=True)
title = ParagraphStyle("Title", parent=body, fontName="Helvetica-Bold", fontSize=27, leading=32, spaceAfter=12)
cell = ParagraphStyle("Cell", parent=body, fontSize=10.2, leading=13.5, spaceAfter=0)
label = ParagraphStyle("Label", parent=cell, fontName="Helvetica-Bold")
th = ParagraphStyle("TableHeading", parent=label, textColor=colors.white)

def p(text, style=body):
    return Paragraph(escape(text), style)

def table(headers, rows):
    data = [[p(t, th) for t in headers]] + [[p(a, label), p(b, cell)] for a, b in rows]
    result = Table(data, colWidths=[WIDTH * .29, WIDTH * .71], repeatRows=1, hAlign="LEFT")
    result.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), INK),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [LIGHT, colors.white]),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 11),
        ("RIGHTPADDING", (0, 0), (-1, -1), 11),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LINEBELOW", (0, 1), (-1, -1), .35, colors.HexColor("#dfe3e9")),
    ]))
    return result

def page_frame(canvas, doc):
    canvas.setTitle("CEREBREXIA 2026 - Team & Entry Guide")
    canvas.setAuthor("CEREBREXIA Organising Team")
    canvas.setFillColor(INK)
    canvas.rect(0, A4[1]-62, A4[0], 62, fill=1, stroke=0)
    canvas.setFillColor(colors.white)
    canvas.setFont("Helvetica-Bold", 12)
    canvas.drawString(44, A4[1]-32, "CEREBREXIA 2026")
    canvas.setFont("Helvetica", 9)
    canvas.drawRightString(A4[0]-44, A4[1]-32, "TEAM & ENTRY  /  OPERATIONS GUIDE")
    canvas.setStrokeColor(RED)
    canvas.setLineWidth(3)
    canvas.line(44, A4[1]-64, 92, A4[1]-64)
    canvas.setStrokeColor(colors.HexColor("#dfe3e9"))
    canvas.setLineWidth(.5)
    canvas.line(44, 39, A4[0]-44, 39)
    canvas.setFillColor(MUTED)
    canvas.setFont("Helvetica", 8.5)
    canvas.drawString(44, 25, "Updated " + guide["version"] + "  |  Keep team passwords private")
    canvas.drawRightString(A4[0]-44, 25, f"{doc.page} / 4")

last = guide["pages"][2]
pages = guide["pages"][:2] + [
    {**last, "sections": last["sections"][:1]},
    {"title": "Results, exceptions & handover", "intro": "Read the result before admitting anyone. A valid-looking image or an open pass page is not a recorded entry.", "sections": last["sections"][1:]},
]
story = []
for index, page in enumerate(pages):
    if index:
        story.append(PageBreak())
    story.extend([p(f"0{index+1}  /  QUICK MANUAL", ParagraphStyle("Kicker", parent=body, fontName="Helvetica-Bold", fontSize=9, textColor=RED)), p(page["title"], title), p(page["intro"], intro)])
    for section in page["sections"]:
        story.append(p(section["title"], heading))
        story.extend(p(text) for text in section.get("paragraphs", []))
        if "rows" in section:
            story.extend([table(section["headers"], section["rows"]), Spacer(1, 9)])
        story.extend(p(text) for text in section.get("paragraphsAfter", []))
    if index == 2:
        story.extend([
            Spacer(1, 20),
            table(["At the screen", "Keep this in mind"], [
                ["Checking entry for", "Always read the checkpoint and gate before starting."],
                ["One QR", "It finds the pass. The chosen checkpoint determines which entry is checked."],
                ["All-access team login", "It does not use all of the visitor's events. The scanner still checks one checkpoint at a time."],
                ["Scan next", "Continue at the same checkpoint. No need to pick an event for every visitor."]
            ]),
            Spacer(1, 16),
            p("Scanner: www.cognitoresources.in.net/team/scanner", label),
            p("Visitor pass: www.cognitoresources.in.net/profile", label),
        ])

doc = SimpleDocTemplate(str(output), pagesize=A4, leftMargin=44, rightMargin=44, topMargin=87, bottomMargin=53)
doc.build(story, onFirstPage=page_frame, onLaterPages=page_frame)
reader = PdfReader(output)
assert len(reader.pages) == 4, f"Guide overflow: {len(reader.pages)} pages, expected 4"
for page in reader.pages:
    assert len(page.extract_text()) > 400, "Unexpected blank/near-empty page"
text = " ".join(page.extract_text() for page in reader.pages)
for required in ["All published events", "Day 3", "Already checked in", "Gate or entrance name", "no check-out/re-entry"]:
    assert required in text, f"Missing guide content: {required}"
shutil.copyfile(output, public)
print(f"Guide built and checked: {len(reader.pages)} pages, {public.stat().st_size} bytes")
