import json

import pytest
from claimshield import provider
from claimshield.fraud import semantic
from claimshield.fraud.rules import Settings, finding, score, structured
from claimshield.models import EvidenceStore
from pydantic import ValidationError


def snapshot(rows, claim_id="FRAUD-TEST"):
    return EvidenceStore.model_validate(
        {
            "claim_id": claim_id,
            "domain": "auto",
            "fraud": {"score": 0, "signals": []},
            "consistency": {"status": "consistent", "issues": []},
            "evidences": [
                {
                    "evidence_id": f"ev-{i}",
                    "source_type": source,
                    "source_ref": f"{source}-{i}.mock",
                    "claim": f"{field}: {value}"[:1400],
                    "confidence": 1,
                    "attributes": {"field": field, "value": value, "extraction_method": "mock"},
                }
                for i, (source, field, value) in enumerate(rows)
            ],
        }
    )


@pytest.mark.parametrize(
    "rows,kind",
    [
        (
            [("form", "estimated_amount_eur", "8 000,00 EUR"), ("pdf", "repair_amount_eur", "€1,850.00")],
            "amount_mismatch",
        ),
        (
            [("form", "incident_date", "03/04/2026"), ("pdf", "incident_date", "2026-04-04")],
            "date_mismatch",
        ),
        ([("form", "incident_date", "03/04/2026"), ("pdf", "estimate_date", "2026-04-04")], None),
        (
            [("form", "incident_date", "03/04/2026"), ("pdf", "estimate_date", "2026-04-02")],
            "record_precedes_incident",
        ),
        ([("pdf", "vehicle_registration", "TEST 123"), ("form", "vehicle_registration", "test-123")], None),
        (
            [("pdf", "vehicle_vin", "1TEST234567890123"), ("form", "vehicle_vin", "2TEST234567890123")],
            "vehicle_identity",
        ),
        (
            [
                ("image", "vehicle_damage", {"vehicle_part": "left_door"}),
                ("form", "vehicle_part", "portière droite"),
            ],
            "damage_location",
        ),
        ([("image", "vehicle_part", "left door"), ("form", "vehicle_part", "portière gauche")], None),
        ([("form", "estimated_amount_eur", 8000)], None),
    ],
)
def test_structured_comparisons(rows, kind):
    store = snapshot(rows)
    n, signals = structured(store, Settings())
    assert [s.type for s in signals] == ([kind] if kind else [])
    risk, band, _ = score(signals, n, Settings())
    if len(rows) == 1:
        assert risk is None and band == "unassessed"
    elif not kind:
        assert risk == 0


def test_correlated_weights_and_invalid_citations():
    store = snapshot(
        [
            ("pdf", "repair_amount_eur", 500),
            ("form", "estimated_amount_eur", 6000),
            ("pdf", "repair_amount_eur", 550),
        ]
    )
    cfg = Settings()
    checks, findings = structured(store, cfg)
    risk, band, details = score(findings, checks, cfg)
    assert risk == 0.55 and band == "elevated" and len(details) == 2
    assert sum(s.score_contribution for s in details) == risk
    with pytest.raises(ValueError, match="citation_invalid"):
        finding(store, "vehicle_identity", ["ev-absent"], "Conflict")
    with pytest.raises(ValidationError):
        Settings(high=0.3, elevated=0.4)


@pytest.mark.parametrize(
    "result,status,count",
    [
        ("valid", "complete", 1),
        ("fabricated", "invalid_output", 0),
        ("wrong_quote", "invalid_output", 0),
        ("malformed", "invalid_output", 0),
        ("error", "provider_error", 0),
        ("omitted", "invalid_output", 0),
    ],
)
def test_verified_semantics(monkeypatch, result, status, count):
    store = snapshot(
        [
            ("form", "incident_description", "Only the rear was damaged."),
            ("image", "vehicle_damage", "Only the front was damaged."),
        ]
    )
    monkeypatch.setenv("GEMINI_API_KEY", "offline-test")
    monkeypatch.setenv("GEMINI_MODEL", "mock")

    class Chain:
        def invoke(self, messages):
            data = json.loads(messages[-1].content)[0]
            if result == "error":
                raise TimeoutError()
            if result == "malformed":
                return {"invalid": True}
            return {
                "comparisons": []
                if result == "omitted"
                else [
                    {
                        "left_id": data["left_id"],
                        "right_id": "ev-foreign" if result == "fabricated" else data["right_id"],
                        "left_quote": "fiction" if result == "wrong_quote" else data["left"],
                        "right_quote": data["right"],
                        "verdict": "contradiction",
                    }
                ]
            }

    monkeypatch.setattr(provider, "structured_workflow", lambda _: Chain())
    checks, signals, actual, calls = semantic.compare(store)
    assert actual == status and len(signals) == count and checks == count and calls == 1


def test_missing_identifier_is_not_a_conflict():
    store = snapshot(
        [("pdf", "vehicle_registration", "non renseigné"), ("form", "vehicle_registration", "TEST123")]
    )
    checks, signals = structured(store, Settings())
    assert checks == 0 and signals == []


def test_large_claims_are_compared_in_batches(monkeypatch):
    """Security review M3: more than 24 pairs used to skip the whole check."""
    monkeypatch.setenv("GEMINI_API_KEY", "offline-test")
    monkeypatch.setenv("GEMINI_MODEL", "mock")
    sizes = []

    class Chain:
        def invoke(self, messages):
            batch = json.loads(messages[-1].content)
            sizes.append(len(batch))
            return {
                "comparisons": [
                    {
                        "left_id": p["left_id"],
                        "right_id": p["right_id"],
                        "left_quote": p["left"],
                        "right_quote": p["right"],
                        "verdict": "consistent",
                    }
                    for p in batch
                ]
            }

    monkeypatch.setattr(provider, "structured_workflow", lambda _: Chain())
    rows = [("form", "incident_description", "Rear bumper hit in a car park.")]
    rows += [("image", "vehicle_damage", f"Scratch number {n} on the rear.") for n in range(30)]
    checks, signals, status, calls = semantic.compare(snapshot(rows))
    assert (status, calls, sizes, checks, signals) == ("complete", 2, [24, 6], 30, [])
    # An unreasonable number of pairs still goes to a reviewer (status is not complete).
    rows += [("image", "vehicle_part", f"Panel {n}") for n in range(80)]
    assert semantic.compare(snapshot(rows))[2] == "pair_limit"


@pytest.mark.parametrize("variant,status", [
    ("supported", "complete_with_additional_damage"),
    ("unquoted_total", "insufficient"),
    ("missing_quoted_part", "insufficient"),
    ("same_part", "insufficient"),
    ("unresolved", "insufficient"),
])
def test_scoped_photo_comparisons(monkeypatch, variant, status):
    monkeypatch.setenv("GEMINI_API_KEY", "test-only")
    monkeypatch.setenv("GEMINI_MODEL", "mock")
    extra = "rear_bumper" if variant == "same_part" else "hood"
    verdict = "insufficient" if variant == "unresolved" else "additional_visual_damage"
    class Chain:
        def invoke(self, messages):
            return {"comparisons": [
                {**{k: pair[k] for k in ("left_id", "right_id")},
                 "left_quote": pair["left"], "right_quote": pair["right"],
                 "verdict": verdict if json.loads(pair["right"])["vehicle_part"] == extra else "consistent"}
                for pair in json.loads(messages[-1].content)
            ]}
    monkeypatch.setattr(provider, "structured_workflow", lambda _: Chain())
    store = snapshot([
        ("form", "incident_description", "The front bumper was damaged."),
        ("image", "vehicle_damage", {"vehicle_part": "front_bumper"}),
        ("image", "vehicle_damage", {"vehicle_part": extra}),
        ("pdf", "repair_amount_eur", 500),
    ])
    if variant != "unquoted_total":
        store.evidences[-1].attributes["priced_repair_lines"] = [
            "Replace front bumper 500 EUR" if variant != "missing_quoted_part" else "Replace headlight 500 EUR"
        ]
    checks, findings, actual, calls = semantic.compare(store)
    assert (checks, findings, actual, calls) == (1, [], status, 1)
