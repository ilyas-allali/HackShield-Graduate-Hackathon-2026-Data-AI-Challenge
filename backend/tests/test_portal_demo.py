from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from claimshield import provider
from claimshield.db import ContractChunk, Policy
from claimshield.portal.demo import seed_policies

PACK = Path(__file__).resolve().parents[2] / "data/synthetic-dataset"


def test_judge_demo_indexes_the_synthetic_policies_once(intake_db, monkeypatch):
    monkeypatch.setattr(provider, "embedding_model", lambda: None)  # keyword retrieval, no provider call
    _, connection = intake_db
    with Session(connection, join_transaction_mode="create_savepoint") as db:
        first = seed_policies(db, PACK)
        again = seed_policies(db, PACK)
        ids = sorted(db.scalars(select(Policy.policy_id)))
        chunks = db.scalar(select(func.count()).select_from(ContractChunk))

    assert ids == ["POL-SYN-AUTO-001", "POL-SYN-AUTO-002", "POL-SYN-AUTO-003", "POL-SYN-AUTO-004"]
    assert [r["clauses"] for r in first] == [5, 5, 5, 5]
    assert all(r["embedding_calls"] == 0 for r in first)
    assert [r.get("created") for r in again] == [False] * 4  # re-running make setup changes nothing
    assert chunks == 5  # one contract, shared by the four schedules


def test_judge_demo_keeps_a_policy_indexed_with_other_terms(intake_db, monkeypatch, tmp_path):
    monkeypatch.setattr(provider, "embedding_model", lambda: None)
    _, connection = intake_db
    (tmp_path / "contracts").mkdir()
    (tmp_path / "contracts/auto-policy-synthetic.md").write_bytes((PACK / "contracts/auto-policy-synthetic.md").read_bytes())
    changed = (PACK / "policies.json").read_text().replace('"deductible_eur": 300', '"deductible_eur": 999', 1)
    assert changed != (PACK / "policies.json").read_text()
    (tmp_path / "policies.json").write_text(changed)
    with Session(connection, join_transaction_mode="create_savepoint") as db:
        seed_policies(db, PACK)
        results = seed_policies(db, tmp_path)
        kept = db.get(Policy, "POL-SYN-AUTO-001").schedule["deductible_eur"]

    assert results[0] == {"policy_id": "POL-SYN-AUTO-001", "skipped": "policy_version_conflict"}
    assert all(r.get("created") is False for r in results[1:])
    assert float(kept) == 300
