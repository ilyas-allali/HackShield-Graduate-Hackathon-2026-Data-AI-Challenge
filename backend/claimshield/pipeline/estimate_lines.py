"""Read priced rows from a single-page text estimate for scoped damage comparisons."""

import re
from decimal import Decimal

import pymupdf

from ..agents import AgentResult

PRICE = re.compile(r"^(.+?)\s+(\d{1,9}(?:[.,]\d{2})?)\s*(?:EUR|€)$", re.I)
TOTAL = re.compile(r"^total\s*:", re.I)


def attach_estimate_lines(content: bytes, result: AgentResult):
    amounts = [e for e in result.evidences if e.attributes.field == "repair_amount_eur"]
    if len(amounts) != 1 or amounts[0].attributes.extraction_method != "pymupdf":
        return
    attrs = amounts[0].attributes
    with pymupdf.open(stream=content, filetype="pdf") as doc:
        if len(doc) != 1:
            return
        lines = [" ".join(s.split()) for s in doc[0].get_text(sort=True).splitlines() if s.strip()]
    rows = []
    total = Decimal(0)
    for line in lines:
        if TOTAL.match(line):
            if (line == " ".join(str(attrs.source_text).split()) and rows
                    and total == Decimal(str(attrs.value))):
                attrs.priced_repair_lines = rows
            return
        match = PRICE.fullmatch(line)
        if match:
            rows.append(line)
            total += Decimal(match[2].replace(",", "."))
        elif rows:
            return  # Text between priced rows and the total is ambiguous.
