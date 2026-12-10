"""Seed synthetic judge accounts and policies inside the dedicated demo Compose project."""

import json
import os
from pathlib import Path

from sqlalchemy import text
from sqlalchemy.orm import Session

from ..db import PortalAccount, PortalPolicyHolder, engine
from ..policy.documents import Schedule
from ..policy.index import ingest
from .auth import NewAccount, audit, hash_password

CONTRACT = "contracts/auto-policy-synthetic.md"


def seed(db):
    db.execute(text("SELECT pg_advisory_xact_lock(19371275)"))
    for role in ("admin", "investigator", "customer"):
        body = NewAccount(
            username=f"demo-{role}",
            email=f"{role}@demo.invalid",
            password=os.environ[f"DEMO_{role.upper()}_PASSWORD"],
            role=role,
        )
        if db.get(PortalAccount, body.username):
            continue
        db.add(PortalAccount(
            username=body.username, email=body.email, role=role, active=True,
            failed=0, password_hash=hash_password(body.password),
            manager="demo-investigator" if role == "customer" else None,
        ))
        audit(db, "demo_setup", "account_created", body.username)
        db.flush()


def seed_policies(db, folder: Path):
    """Index the synthetic policies so judge claims can resolve their policy.

    `folder` holds policies.json and the synthetic contract, mounted read-only.
    Re-running is safe: ingest() keeps an identical policy and only fills
    missing embeddings. A policy already indexed with other terms is left as is.
    """
    contract = folder / CONTRACT
    raw = contract.read_bytes()
    results = []
    for item in json.loads((folder / "policies.json").read_text()):
        schedule = Schedule.model_validate(item)
        try:
            results.append(ingest(db, schedule, contract.name, raw))
        except FileExistsError:
            db.rollback()
            results.append({"policy_id": schedule.policy_id, "skipped": "policy_version_conflict"})
    # The demo customer holds the synthetic policies, so judges can claim on them.
    if db.get(PortalAccount, "demo-customer"):
        for item in results:
            pid = item["policy_id"]
            if not db.get(PortalPolicyHolder, pid):
                db.add(PortalPolicyHolder(policy_id=pid, customer="demo-customer"))
        db.commit()
    return results


if __name__ == "__main__":
    with Session(engine()) as db, db.begin():
        seed(db)
    folder = os.getenv("DEMO_POLICY_DIR")
    if folder and Path(folder).is_dir():
        with Session(engine()) as db:
            for result in seed_policies(db, Path(folder)):
                print(json.dumps(result))
