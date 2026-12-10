import secrets

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from claimshield.api import app
from claimshield.pipeline import worker
from claimshield.portal.auth import NewAccount, create
from test_pipeline import stack as stack


def test_browser_roles_and_claim_lifecycle(stack):
    _, bind = stack
    root = "/portal-api"
    password = "isolated-test-password"

    def client():
        return TestClient(app, headers={"x-portal-request": "1"})

    def login(c, name):
        return c.post(root + "/login", json={"identifier": name, "password": password})

    def add(c, name, role):
        return c.post(
            root + "/accounts",
            json={
                "username": name,
                "email": name + "@example.test",
                "role": role,
                "password": password,
            },
        )

    with Session(bind) as db:
        create(
            db,
            NewAccount(
                username="manager",
                email="manager@example.test",
                role="admin",
                password=password,
            ),
            "test",
        )
    admin, staff, owner, other = client(), client(), client(), client()
    assert admin.get(root + "/dashboard").status_code == 401
    assert (
        TestClient(app)
        .post(root + "/login", json={"identifier": "manager", "password": password})
        .status_code
        == 403
    )
    assert login(admin, "manager@example.test").status_code == 200
    assert add(admin, "staff", "investigator").status_code == 201
    assert login(staff, "staff").status_code == 200
    assert add(staff, "owner", "customer").status_code == 201
    assert add(staff, "escalation", "admin").status_code == 403
    assert add(admin, "other", "customer").status_code == 201
    assert login(owner, "owner").status_code == login(other, "other").status_code == 200
    assert owner.get(root + "/evaluation").status_code == 403
    claim_form = {
        "incident_date": "2026-01-01",
        "incident_type": "collision",
        "description": "Vehicle impact",
    }
    # H1: a customer may only claim on a policy recorded as theirs.
    assert (
        owner.post(root + "/claims", data={**claim_form, "policy_id": "TEST"}).status_code
        == 403
    )
    holdings = root + "/accounts/owner/policies"
    assert owner.put(holdings, json={"policies": ["TEST"]}).status_code == 403
    assert staff.put(root + "/accounts/other/policies", json={"policies": ["X"]}).status_code == 403
    assert staff.put(holdings, json={"policies": ["bad id!"]}).status_code == 422
    assert staff.put(holdings, json={"policies": ["TEST"]}).json()["policies"] == ["TEST"]
    assert (
        admin.put(root + "/accounts/other/policies", json={"policies": ["TEST"]}).status_code
        == 409
    )
    assert (
        other.post(root + "/claims", data={**claim_form, "policy_id": "TEST"}).status_code
        == 403
    )
    assert owner.get(root + "/dashboard").json()["user"]["policies"] == ["TEST"]
    res = owner.post(
        root + "/claims",
        data={
            "policy_id": "TEST",
            "incident_date": "2026-01-01",
            "incident_type": "collision",
            "description": "Vehicle impact",
        },
    )
    res.raise_for_status()
    cid = res.json()["id"]
    base = root + "/claims/" + cid
    assert other.get(base).status_code == 404
    assert other.get(base + "/letter").status_code == 404
    assert owner.get(base + "/report").status_code == 403
    assert staff.get(root + "/dashboard").json()["claims"][0]["id"] == cid
    assert worker.run_one(bind)
    detail = staff.get(base).raise_for_status().json()
    assert detail["evidence"] and detail["decision"] and detail["graph"]
    assert staff.post(root + "/staff/claims", json={}).status_code == 403
    advanced = root + "/staff/claims/" + cid
    for resource in (
        "evidence",
        "history",
        "history/1/evidence",
        "letter",
        "events",
        "audit",
        "chat",
        "fraud",
        "review",
        "graph",
    ):
        assert staff.get(advanced + "/" + resource).status_code == 200
        assert owner.get(advanced + "/" + resource).status_code == 403
    assert staff.get(root + "/analytics", params={"claim_id": cid}).status_code == 200
    public = owner.get(base).raise_for_status().json()
    assert {"evidence", "decision", "signals", "graph", "attachments", "failed_extractions"}.isdisjoint(
        public
    )
    assert detail["failed_extractions"] == []
    retry = {"expected_version": detail["version"]}
    assert owner.post(base + "/retry-extraction", json=retry).status_code == 403
    assert staff.post(base + "/retry-extraction", json=retry).json()["detail"] == "no_failed_extraction"
    asset = detail["attachments"][0]["id"]
    assert staff.get(base + "/assets/" + asset).status_code == 200
    assert owner.get(base + "/assets/" + asset).status_code == 403
    assert staff.get(base + "/report").content.startswith(b"%PDF")
    assert owner.get(base + "/letter").status_code == 200
    assert (
        staff.post(base + "/chat", json={"question": "What is missing?"}).status_code
        == 200
    )
    review = {
        "expected_version": detail["version"],
        "action": "request_evidence",
        "justification": "Verify the repair amount.",
        "citations": [detail["evidence"][0]["evidence_id"]],
        "requested_fields": ["repair_amount_eur"],
    }
    assert owner.post(base + "/review", json=review).status_code == 403
    assert staff.post(base + "/review", json=review).status_code == 200
    data = owner.get(base).json()
    assert data["requested"] == ["repair_amount_eur"]
    assert (
        owner.post(
            base + "/documents",
            data={"expected_version": data["version"]},
            files={"files": ("estimate.txt", b"Estimate total: EUR 150", "text/plain")},
        ).status_code
        == 200
    )
    assert worker.run_one(bind)
    assert (
        admin.put(
            base + "/assignment", json={"customer": "owner", "investigator": None}
        ).status_code
        == 200
    )
    assert staff.get(advanced + "/history").status_code == 404
    assert staff.get(root + "/analytics", params={"claim_id": cid}).status_code == 404
    assert (
        staff.get(base).status_code == 404
        and not staff.get(root + "/dashboard").json()["claims"]
    )
    assert (
        admin.patch(
            root + "/accounts/owner", json={"password": "different-test-password"}
        ).status_code
        == 200
    )
    assert (
        owner.get(root + "/dashboard").status_code == 401
        and login(owner, "owner").status_code == 401
    )
    assert (
        admin.patch(root + "/accounts/staff", json={"active": False}).status_code == 200
    )
    assert staff.get(root + "/dashboard").status_code == 401
    assert admin.get(root + "/evaluation").json()[0]["cases"] > 0
    assert (
        admin.post(root + "/logout").status_code == 200
        and admin.get(root + "/me").status_code == 401
    )


def test_own_profile_and_password_change(stack, monkeypatch):
    _, bind = stack
    root = "/portal-api"
    password = "isolated-test-password"

    def client():
        return TestClient(app, headers={"x-portal-request": "1"})

    def login(c, name, secret=password):
        return c.post(root + "/login", json={"identifier": name, "password": secret})

    with Session(bind) as db:
        for name, role in (("selfserve", "customer"), ("demo-customer", "customer")):
            create(
                db,
                NewAccount(
                    username=name,
                    email=name + "@example.test",
                    role=role,
                    password=password,
                ),
                "test",
            )
    first, second = client(), client()
    assert login(first, "selfserve").status_code == login(second, "selfserve").status_code == 200
    profile = first.get(root + "/me/profile").json()
    assert profile["username"] == "selfserve" and profile["session_expires"]
    assert profile["password_change"] is True
    change = root + "/me/password"
    assert (
        first.post(
            change,
            json={"current_password": "wrong-password", "new_password": "a-new-password-1"},
        ).status_code
        == 403
    )
    assert (
        first.post(
            change, json={"current_password": password, "new_password": "short"}
        ).status_code
        == 422
    )
    assert (
        first.post(
            change, json={"current_password": password, "new_password": password}
        ).status_code
        == 422
    )
    assert (
        first.post(
            change,
            json={"current_password": password, "new_password": "a-new-password-1"},
        ).status_code
        == 200
    )
    # this browser stays signed in, the other one is signed out
    assert first.get(root + "/me").status_code == 200
    assert second.get(root + "/me").status_code == 401
    assert login(client(), "selfserve").status_code == 401
    assert login(client(), "selfserve", "a-new-password-1").status_code == 200
    # demo accounts keep the password the sign-in page prefills
    monkeypatch.setenv("DEMO_CUSTOMER_PASSWORD", password)
    demo = client()
    assert login(demo, "demo-customer").status_code == 200
    assert demo.get(root + "/me/profile").json()["password_change"] is False
    assert (
        demo.post(
            change,
            json={"current_password": password, "new_password": "a-new-password-1"},
        ).status_code
        == 403
    )


def test_wrong_passwords_slow_guessing_without_locking_the_owner(stack):
    from claimshield.portal import throttle

    _, bind = stack
    root = "/portal-api"
    password = "isolated-test-password"
    throttle.reset()
    name = "target-" + secrets.token_hex(4)
    with Session(bind) as db:
        create(
            db,
            NewAccount(
                username=name,
                email=name + "@example.test",
                role="customer",
                password=password,
            ),
            "test",
        )

    def client():
        return TestClient(app, headers={"x-portal-request": "1"})

    def login(c, secret):
        return c.post(root + "/login", json={"identifier": name, "password": secret})

    owner = client()
    assert login(owner, password).status_code == 200
    assert owner.cookies.get(throttle.DEVICE_COOKIE)

    attacker = client()
    codes = [login(attacker, "wrong-password-guess").status_code for _ in range(8)]
    # Free misses, then guesses wait before any password is hashed.
    assert codes[: throttle.FREE_FAILURES] == [401] * throttle.FREE_FAILURES
    assert 429 in codes[throttle.FREE_FAILURES :]
    blocked = login(attacker, password)
    assert blocked.status_code == 429 and int(blocked.headers["retry-after"]) >= 1
    # A fresh browser is slowed too, but the owner's known browser is not.
    assert login(client(), password).status_code == 429
    assert login(owner, password).status_code == 200
    # A forged or foreign device cookie does not help.
    forged = client()
    forged.cookies.set(throttle.DEVICE_COOKIE, throttle.device_token(name)[:-4] + "AAAA")
    assert login(forged, password).status_code == 429
    assert throttle.device_owner(throttle.device_token(name)) == name
    assert throttle.device_owner(throttle.device_token(name, now=0)) is None
    throttle.reset()


def test_low_findings_are_refused(stack):
    from fastapi import HTTPException
    from pydantic import ValidationError

    from claimshield.portal.auth import https
    from claimshield.uploads import validate_file

    # L3: length alone is not enough.
    for weak in ("aaaaaaaaaaaa", "123456789012", "Password1234", "qwertyuiop12"):
        try:
            NewAccount(username="weak", email="w@example.test", role="customer", password=weak)
        except ValidationError as e:
            assert e.errors()[0]["type"] == "weak_password"
        else:
            raise AssertionError(weak)
    # L4: unknown extensions are not stored, whatever type is declared.
    for name, media in (("x.html", "text/plain"), ("x", "text/plain"), ("x.exe", "image/png")):
        try:
            validate_file(name, media, b"hello")
        except HTTPException as e:
            assert e.status_code == 415
        else:
            raise AssertionError(name)
    validate_file("notes.txt", "text/plain", b"hello")

    # L6: Secure cookies whenever the browser came over HTTPS.
    class Req:
        def __init__(self, headers, scheme="http"):
            self.headers, self.url = headers, type("U", (), {"scheme": scheme})()

    assert https(Req({"x-forwarded-proto": "https"})) and https(Req({}, "https"))
    assert not https(Req({"x-forwarded-proto": "http"}))

    # L8: implausible intake values are refused before a claim exists.
    _, bind = stack
    password = "isolated-test-password"
    name = "intake-" + secrets.token_hex(4)
    with Session(bind) as db:
        create(
            db,
            NewAccount(username=name, email=name + "@example.test", role="customer", password=password),
            "test",
        )
    c = TestClient(app, headers={"x-portal-request": "1"})
    assert c.post("/portal-api/login", json={"identifier": name, "password": password}).status_code == 200
    form = {"policy_id": "POL-X", "incident_type": "collision", "description": "x"}
    for extra, detail in (
        ({"incident_date": "2099-01-01"}, "incident_date_in_future"),
        ({"incident_date": "1990-01-01"}, "incident_date_too_old"),
        ({"incident_date": "2026-01-01", "estimated_amount_eur": "99999999999.99"}, "estimated_amount_too_high"),
    ):
        r = c.post("/portal-api/claims", data={**form, **extra})
        assert (r.status_code, r.json()["detail"]) == (422, detail)
