"""Pure arbitration boundary. This module has no storage, model, retrieval or adapter dependencies."""

from decimal import Decimal
from typing import Literal

from ..decisions import Decision, Financials
from ..models import EvidenceStore, Model


class CoverageFinding(Model):
    decision: Literal["covered", "not_covered", "undetermined"]
    reason: str
    citations: list[str]
    applicable_clauses: list[str]
    missing: list[str]
    calculation: dict[str, Decimal | None]


class DecisionStore(EvidenceStore):
    coverage_finding: CoverageFinding
    risk_band: Literal["unassessed", "low", "elevated", "high"]
    risk_status: Literal["assessed", "partial", "unassessed"]
    requirements: dict[str, list[str]]
    unreliable_assets: list[str]
    investigation_actions: list[str]
    assessment_purpose: Literal["settlement", "coverage_triage"] = "settlement"
    # Ceiling for straight-through payment; larger amounts always go to a person.
    auto_settlement_limit_eur: Decimal = Decimal("1000.00")


RECEIPT = "ev-processing-intake"
ACTIONS = {
    "policy_id": "Verify the applicable policy identifier and schedule.",
    "policy_clause": "Obtain and verify the applicable policy wording.",
    "incident_date": "Obtain a dated incident record.",
    "incident_type": "Verify the event type from an independent record.",
    "incident_description": "Request a description of the accident.",
    "vehicle_damage": "Request a damage inspection or supporting photographs.",
    "repair_amount_eur": "Request an itemized repair estimate.",
    "applicable_policy": "Obtain the applicable policy schedule and contract.",
}


def damage_observed(value):
    return (
        isinstance(value, dict)
        and isinstance(value.get("damage_type"), str)
        and value["damage_type"] not in ("", "none", "unknown")
        and value.get("severity") not in (None, "", "none", "unknown")
    )


def settlement_holds(store: DecisionStore, cov: CoverageFinding):
    """Reasons a covered claim may not be paid without a person, with the action each needs.

    Coverage can be established from evidence that is fine for a reviewer but too
    easy to fabricate for unattended payment: a public reference illustration, a
    typed plain-text estimate, or simply a large amount."""
    if store.assessment_purpose == "coverage_triage":
        return []
    holds = []
    cited = set(cov.citations)
    evidences = [e for e in store.evidences if e.evidence_id in cited]
    eligible = cov.calculation.get("eligible_amount_eur")
    if eligible is not None and eligible > store.auto_settlement_limit_eur:
        holds.append((
            f"The eligible amount is above the {store.auto_settlement_limit_eur} EUR automatic settlement limit.",
            "Have a reviewer confirm the repair amount before payment.",
        ))
    images = [e for e in evidences if e.source_type == "image"]
    photographed = any(
        e.attributes.get("extraction_method") != "svg_metadata"
        and damage_observed(
            e.attributes.get("value")
            if e.attributes.get("field") == "vehicle_damage"
            else e.attributes.get("vehicle_damage")
        )
        for e in images
    )
    if images and not photographed:
        holds.append((
            "The damage is shown only by a reference illustration, not by a photograph of the vehicle.",
            "Request photographs of the damaged vehicle.",
        ))
    estimates = [
        e
        for e in evidences
        if e.source_type == "pdf"
        and (
            e.attributes.get("field") == "repair_amount_eur"
            or "repair_amount_eur" in e.attributes
            or "amount_eur" in e.attributes
        )
    ]
    if estimates and not any("page" in e.attributes for e in estimates):
        holds.append((
            "The repair estimate is a plain-text file rather than a garage document.",
            "Obtain the original repair estimate or invoice from the garage.",
        ))
    return holds


def arbitrate(store: DecisionStore) -> Decision:
    # Revalidate even on an in-process handoff; model_copy can bypass Pydantic validators.
    store = DecisionStore.model_validate(store.model_dump())
    cov = store.coverage_finding
    refs = list(dict.fromkeys([RECEIPT, *cov.citations]))
    details = store.fraud.signal_details or []
    for signal in details:
        refs.extend(signal.evidence_ids)
    for support in store.requirements.values():
        refs.extend(support)
    refs = list(dict.fromkeys(refs))
    store.resolve(refs)
    if not store.requirements:
        raise ValueError("missing_requirement_audit")
    for ids in store.requirements.values():
        if ids:
            store.resolve(ids)
    missing = list(
        dict.fromkeys([k for k, v in store.requirements.items() if not v] + cov.missing)
    )
    completeness = round(
        sum(bool(ids) for ids in store.requirements.values()) / len(store.requirements),
        4,
    )
    decision, route, reason = cov.decision, "automatic", cov.reason
    actions = [ACTIONS[k] for k in missing if k in ACTIONS]
    if store.risk_band in {"elevated", "high"}:
        decision, route = "undetermined", "fraud_review"
        reason = (
            "Cited indicators require investigation before settlement. " + cov.reason
        )
        actions.extend(store.investigation_actions)
    elif (
        cov.decision == "undetermined"
        or missing
        or store.unreliable_assets
        or store.consistency.status != "consistent"
        or store.risk_status != "assessed"
    ):
        decision, route = "undetermined", "human_review"
        reason = "The available evidence requires human review. " + cov.reason
    elif holds := settlement_holds(store, cov):
        # Coverage stands and the amount is shown to the reviewer; only the
        # straight-through payment is withheld.
        route = "human_review"
        reason = (
            "Automatic settlement is not allowed. "
            + " ".join(h for h, _ in holds)
            + " "
            + cov.reason
        )
        actions.extend(a for _, a in holds)
    if store.unreliable_assets:
        actions.append(
            "Obtain a readable source for each unsuccessful or partial extraction."
        )
    if store.consistency.status == "inconsistent":
        actions.append(
            "Reconcile the conflicting observations with independent records."
        )
    if store.risk_status != "assessed":
        actions.append("Complete the outstanding investigation checks.")
    if route != "automatic" and not actions:
        actions.append(
            "Have a reviewer verify the cited policy conditions and source records."
        )
    if store.assessment_purpose == "coverage_triage":
        reason += " Coverage recommendation only; payment has not been authorized."
    confidence = completeness
    for unresolved in (
        bool(store.unreliable_assets),
        store.consistency.status != "consistent",
        store.risk_status != "assessed",
        cov.decision == "undetermined",
    ):
        if unresolved:
            confidence *= 0.75
    if route == "fraud_review":
        confidence *= 0.75
    calc = cov.calculation if decision == "covered" else {}
    result = Decision(
        claim_id=store.claim_id,
        decision=decision,
        route=route,
        fraud_score=None if store.risk_band == "unassessed" else store.fraud.score,
        fraud_signals=store.fraud.signals,
        confidence=round(confidence, 4),
        evidence_completeness=completeness,
        needs_human_review=route != "automatic",
        financials=Financials(
            **{name: calc.get(name) for name in Financials.model_fields}
        ),
        citations=refs,
        applicable_clauses=cov.applicable_clauses,
        explanation=reason,
        missing_documents=missing,
        recommended_actions=list(dict.fromkeys(actions)),
        counterfactuals=[
            {
                "verification": a,
                "effect": "Reassess the affected finding once independently verified.",
            }
            for a in dict.fromkeys(actions)
        ]
        if route != "automatic"
        else [],
    )
    result.validate_citations(store)
    return result


def audit_decision(store: DecisionStore, result: Decision):
    """Verify the complete assertion set, including routing, wording and financials."""
    result.validate_citations(store)
    if result != arbitrate(store):
        raise ValueError("unsupported_decision")
