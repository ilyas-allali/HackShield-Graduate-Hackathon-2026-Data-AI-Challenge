import os
from decimal import Decimal, InvalidOperation

from ..db import FraudAssessment
from ..fraud.api import RiskReport
from ..models import EvidenceStore, FraudSignal
from ..policy.api import policy_for
from ..policy.coverage import (
    Scenario,
    assess,
    observations,
    illustration_support,
    damage_observed,
)
from ..policy.documents import Schedule
from ..fraud.rules import money
from .blind import CoverageFinding, DecisionStore, RECEIPT


def settlement_limit():
    """AUTO_SETTLEMENT_LIMIT_EUR, default 1000; payments above it need a reviewer."""
    raw = os.getenv("AUTO_SETTLEMENT_LIMIT_EUR", "").strip()
    try:
        value = Decimal(raw) if raw else Decimal("1000.00")
    except InvalidOperation:
        raise ValueError("invalid AUTO_SETTLEMENT_LIMIT_EUR") from None
    if not value.is_finite() or value < 0:
        raise ValueError("invalid AUTO_SETTLEMENT_LIMIT_EUR")
    return value


def unresolved_assets(agents, damage_assets):
    """Assets whose extraction did not succeed and still leave a gap in the file.

    A photo refused only for its quality (too small, blurry, too dark) stops
    counting once another photo of the same claim shows the damage: customers
    are asked to send a better photo and cannot withdraw the first one."""
    return [
        r["asset_id"]
        for r in agents
        if r["status"] != "success"
        and not (
            r.get("source_type") == "image"
            and r["status"] == "partial"
            and set(r.get("errors") or ()) == {"low_quality"}
            and damage_assets - {r["asset_id"], None}
        )
    ]


def packet(db, job, policy_report, risk_data):
    store = EvidenceStore.model_validate(policy_report["evidence_store"])
    cov = CoverageFinding.model_validate(
        {
            k: v
            for k, v in (
                policy_report["assessment"]
                if isinstance(policy_report["assessment"], dict)
                else policy_report["assessment"].model_dump()
            ).items()
            if k in CoverageFinding.model_fields
        }
    )
    risk = RiskReport.model_validate(risk_data)
    if store.claim_id != job.claim_id or risk.claim_id != job.claim_id:
        raise ValueError("ownership_invalid")
    verified_risk = db.get(FraudAssessment, job.claim_id)
    if verified_risk is None or RiskReport.model_validate(verified_risk.report) != risk:
        raise ValueError("unsupported_risk")
    # Compare the entire extraction checkpoint, not only IDs/filenames, to the admitted observations.
    checkpoint = job.extraction["store"]
    trusted = EvidenceStore.model_validate(checkpoint)
    if (
        trusted.claim_id != job.claim_id
        or store.resolve([e.evidence_id for e in trusted.evidences])
        != trusted.evidences
    ):
        raise ValueError("ownership_invalid")
    manifest = {a["asset_id"] for a in job.manifest}
    for e in trusted.evidences:
        if e.attributes.get("owner_claim_id") != job.claim_id or (
            e.evidence_id != RECEIPT and e.attributes.get("asset_id") not in manifest
        ):
            raise ValueError("ownership_invalid")
    policy = policy_for(
        db, store
    )  # verifies clause ID, version, exact quote and locator
    trusted_ids = {x.evidence_id for x in trusted.evidences}
    additions = [e for e in store.evidences if e.evidence_id not in trusted_ids]
    clause_ids = {
        e.attributes["value"]["clause_id"]: e.evidence_id
        for e in additions
        if e.attributes.get("field") == "policy_clause"
    }
    schedules = [e for e in additions if e.attributes.get("field") == "coverage"]
    if any(
        e.source_type != "contract"
        or e.attributes.get("field") not in {"policy_clause", "coverage"}
        for e in additions
    ):
        raise ValueError("unsupported_evidence")
    if policy:
        if (
            len(schedules) != 1
            or schedules[0].attributes.get("value") != policy.schedule
            or schedules[0].source_ref != policy.policy_id + "#schedule"
        ):
            raise ValueError("invalid_schedule")
        checked = assess(
            store,
            Schedule.model_validate(policy.schedule),
            policy.rule_digest,
            clause_ids,
            schedules[0].evidence_id,
            Scenario(),
        )
        if CoverageFinding.model_validate(checked.model_dump(exclude={"route"})) != cov:
            raise ValueError("unsupported_coverage")
    elif additions or cov != CoverageFinding(
        decision="undetermined",
        reason="Applicable policy unresolved.",
        citations=[e.evidence_id for e in trusted.evidences],
        applicable_clauses=[],
        calculation={},
        missing=["applicable_policy"],
    ):
        raise ValueError("unsupported_coverage")
    store.resolve(cov.citations)
    if cov.decision == "covered":
        calc = cov.calculation
        amounts = {
            Decimal(str(v))
            for e, v in observations(store, "repair_amount_eur", {"pdf"})
            if e.evidence_id in cov.citations
        }
        deductible = Decimal(str(policy.schedule["deductible_eur"]))
        if (
            amounts != {calc["repair_amount_eur"]}
            or calc["deductible_eur"] != deductible
        ):
            raise ValueError("unsupported_financials")
        net = max(Decimal(0), amounts.pop() - deductible)
        limit = policy.schedule.get("limit_eur")
        if calc["eligible_amount_eur"] != (
            min(net, Decimal(str(limit))) if limit is not None else net
        ):
            raise ValueError("unsupported_financials")
    requirements = {
        field: [
            e.evidence_id for e, v in observations(store, field, {"form", "audio"}) if v
        ]
        for field in (
            "policy_id",
            "incident_date",
            "incident_type",
            "incident_description",
        )
    }
    requirements["policy_clause"] = [clause_ids[c] for c in cov.applicable_clauses]
    if cov.decision != "not_covered":
        requirements["repair_amount_eur"] = [
            e.evidence_id
            for e, value in observations(store, "repair_amount_eur", {"pdf"})
            if money(value) is not None
        ]
        requirements["vehicle_damage"] = [
            e.evidence_id
            for e, value in observations(store, "vehicle_damage", {"image"})
            if damage_observed(value)
        ] + illustration_support(store)
    # Phase 3 persists a risk assessment independently of the required portable numeric score.
    details = [
        FraudSignal.model_validate(s.model_dump(include=set(FraudSignal.model_fields)))
        for s in risk.signal_details
    ]
    for s in details:
        store.resolve(s.evidence_ids)
    if (
        risk.score is not None
        and abs(sum(s.score_contribution for s in details) - risk.score) > 1e-5
    ):
        raise ValueError("unsupported_risk")
    conflicts = [
        s.description
        for s in details
        if s.type
        not in {"record_precedes_incident", "unusual_frequency", "potential_duplicate", "reused_image"}
    ]
    if "conflict" in cov.reason.lower():
        conflicts.append(cov.reason)
    shown = set(requirements.get("vehicle_damage", []))
    failures = unresolved_assets(
        job.extraction["agents"],
        {e.attributes.get("asset_id") for e in store.evidences if e.evidence_id in shown},
    )
    return DecisionStore.model_validate(
        {
            **store.model_dump(),
            "coverage_finding": cov.model_dump(),
            "consistency": {
                "status": "inconsistent"
                if conflicts
                else "ambiguous"
                if failures
                else "consistent",
                "issues": conflicts,
            },
            "fraud": {
                "score": risk.score or 0,
                "signals": risk.signals,
                "signal_details": details,
            },
            "risk_status": risk.assessment_status,
            "risk_band": risk.band,
            "auto_settlement_limit_eur": settlement_limit(),
            "assessment_purpose": os.environ.get("CLAIM_ASSESSMENT_PURPOSE", "settlement"),
            "unreliable_assets": failures,
            "requirements": requirements,
            "investigation_actions": [
                s.recommended_action for s in risk.signal_details
            ],
        }
    )
