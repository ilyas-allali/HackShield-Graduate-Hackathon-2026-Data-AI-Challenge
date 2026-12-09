"""Render ClaimShield-report.md to ClaimShield-report.pdf.

Needs the `markdown` package and Google Chrome or Chromium:
    pip install markdown && python docs/report/build_pdf.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

import markdown

HERE = Path(__file__).resolve().parent
CSS = """
@page { size: A4; margin: 16mm 15mm 18mm 15mm; }
body { font-family: Arial, Helvetica, sans-serif; font-size: 10pt; line-height: 1.45; color: #1b1f3b; }
h1 { font-size: 20pt; color: #00008f; margin: 0 0 4pt; }
h2, h3 { break-after: avoid; page-break-after: avoid; }
h2 { font-size: 14pt; color: #00008f; margin: 18pt 0 6pt; border-bottom: 1px solid #d5dae8; padding-bottom: 3pt; }
h3 { font-size: 11.5pt; color: #00008f; margin: 12pt 0 4pt; }
p, li { margin: 3pt 0; }
table { border-collapse: collapse; width: 100%; margin: 6pt 0 8pt; font-size: 9pt; page-break-inside: avoid; }
th, td { border: 1px solid #d5dae8; padding: 3pt 5pt; text-align: left; vertical-align: top; }
th { background: #eef1f8; }
code { font-family: "Courier New", monospace; font-size: 8.5pt; background: #f3f4f8; padding: 0 2pt; }
pre { background: #f3f4f8; padding: 6pt; font-size: 8.5pt; white-space: pre-wrap; }
pre code { background: none; padding: 0; }
img { break-before: avoid; display: block; max-width: 100%; max-height: 80mm; margin: 6pt auto 2pt; border: 1px solid #d5dae8; }
img + em, p > em:only-child { display: block; text-align: center; font-size: 8.5pt; color: #5b6078; }
.flow { display: flex; flex-wrap: wrap; gap: 4pt; margin: 6pt 0 8pt; }
.flow div { flex: 1 1 22%; border: 1px solid #00008f; border-radius: 4pt; padding: 4pt 5pt; font-size: 8.5pt; background: #f5f6fc; }
.flow b { color: #00008f; }
"""


def main() -> None:
    source = HERE / "ClaimShield-report.md"
    html_path = HERE / "ClaimShield-report.html"
    pdf_path = HERE / "ClaimShield-report.pdf"
    body = markdown.markdown(source.read_text(encoding="utf-8"), extensions=["tables", "fenced_code", "md_in_html"])
    html_path.write_text(
        f'<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>ClaimShield AI report</title>'
        f"<style>{CSS}</style></head><body>{body}</body></html>",
        encoding="utf-8",
    )
    chrome = next((c for c in ("google-chrome", "chromium", "chromium-browser") if shutil.which(c)), None)
    if chrome is None:
        sys.exit("Chrome or Chromium is required to print the PDF.")
    subprocess.run(
        [chrome, "--headless=new", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer",
         f"--print-to-pdf={pdf_path}", html_path.as_uri()],
        check=True, capture_output=True,
    )
    html_path.unlink()
    print(pdf_path)


if __name__ == "__main__":
    main()
