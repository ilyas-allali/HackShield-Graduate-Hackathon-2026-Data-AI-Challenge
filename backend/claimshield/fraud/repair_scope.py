"""Conservative part matching for quoted repairs and incidental visual findings."""

import re

from .rules import facts, words

# Recognize only simple single-part priced operations. Unknown or compound work
# stays under review when a semantic comparison is unresolved.
ROW = re.compile(
    r"(?:replace|repair|refinish|repair and refinish) "
    r"((?:(?:front|rear|left|right) ){0,2})"
    r"(bumper|headlight|fender|door|hood|wheel|trunk|roof|windshield|taillight)"
    r"(?: cover and fittings| assembly| panel)? \d+(?:[.,]\d{2})? (?:eur|€)"
)


def additional_only(store, verified, additional):
    amounts = list(facts(store, {"repair_amount_eur"}, {"pdf"}))
    if len(amounts) != 1:
        return False
    lines = amounts[0][0].attributes.get("priced_repair_lines")
    if not isinstance(lines, list) or not lines:
        return False
    quoted = []
    for line in lines:
        match = ROW.fullmatch(words(line))
        if not match:
            return False
        quoted.append(set((match[1] + match[2]).split()))

    visuals = {
        e.evidence_id: set(words(v.get("vehicle_part", "")).split())
        for e, v in facts(store, {"vehicle_damage"}, {"image"}) if isinstance(v, dict)
    }
    narratives = {e.evidence_id: set(re.findall(r"\w+", words(v)))
                  for e, v in facts(store, {"incident_description"}, {"form"})}
    directions = {"front", "rear", "left", "right"}
    for narrative, extra in additional:
        part = visuals.get(extra)
        named = narratives.get(narrative, set())
        if not part or "other" in part or not (part - directions) or (part - directions) & named:
            return False
        matched = [visuals[v] for n, v in verified if n == narrative and v in visuals]
        for repair in quoted:
            # A different side of the same part is material even when one side matches.
            if (part & repair) - directions or not (repair - directions) <= named:
                return False
            if not any(repair <= detected for detected in matched):
                return False
    return True
