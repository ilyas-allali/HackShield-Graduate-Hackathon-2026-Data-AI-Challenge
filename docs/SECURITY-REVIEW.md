# Security review: findings and fixes

An internal review on 2026-12-10 found 1 critical, 1 high, 4 medium and 8 low issues. This file records what each one was and how it is handled now.

## C1 (critical): automatic payment for fabricated evidence

**Finding.** One customer account obtained three automatic settlements (1,550, 8,700 and 11,500 EUR, risk "low" each time) with the public SVG illustration from the repository (`damage-left-side.svg`) and a repair estimate typed into a `.txt` file. Three causes: the "trusted" illustration catalogue is mounted in every installation, including the judge demo; the `reused_image` rule fired only when the earlier incident had a different date; and there was no ceiling on automatic payment.

**Fix.** The final arbitration step (`backend/claimshield/pipeline/blind.py`, `settlement_holds`) now refuses straight-through payment when any of these holds, and sends the claim to a reviewer instead:

- the eligible amount is above `AUTO_SETTLEMENT_LIMIT_EUR` (default **1,000 EUR**, set in the environment; invalid values stop the pipeline);
- the only damage evidence is a reference illustration (SVG metadata), not a photograph of the vehicle;
- the repair amount comes only from a plain-text file, not a paged document.

The coverage decision itself is unchanged (still "covered", with the amount shown to the reviewer), but the customer sees "Under review" and nothing is paid until a reviewer approves. The limit is stored in the decision packet, so the isolated arbiter recomputes the same result. `reused_image` (`backend/claimshield/fraud/history.py`) now fires for the same photo file in any other claim, whatever the dates.

**Trade-off, accepted on 2026-12-10.** Claim 1 of the official sample is built exactly like the attack (the same SVG and a typed estimate) and the organizers expect it to be paid automatically. It is now held for review, so the offline smoke evaluation scores 3/4 instead of 4/4 on decision and route. Its coverage and amount (1,550 EUR) are still correct.

Tests: `test_settlement_holds_block_unattended_payment` (all three holds, the limit, and that a real photo plus a paged estimate under the limit still pays automatically), and the updated `test_exact_photo_reused_for_a_distinct_incident_requires_review`.

## H1 (high): claims on someone else's policy

**Finding.** A customer could file a claim on any policy number, including one that is not theirs.

**Fix.** Migration 0010 adds `portal_policy_holders` (each policy number belongs to one customer). `POST /portal-api/claims` refuses a policy the customer does not hold (`403 policy_not_held`). Administrators, and the investigator who manages a customer, record a customer's policies with `PUT /portal-api/accounts/{username}/policies` (audited; a policy already held by another customer is refused with 409). In the portal, **Accounts / Customers** has a **Policies held** editor, the claim form offers only the customer's own policies (and explains when none is linked), and **Profile** lists them. The judge demo links the four synthetic policies to `demo-customer`. Existing customers on other installations must have their policies added before they can file a new claim.

Tests: `test_browser_roles_and_claim_lifecycle` checks the refusal before linking, who may link, the 409 for a policy held by another customer, and that another customer cannot use it.

## M3 (medium): the narrative-versus-photo check could fail open

**Finding.** `fraud/semantic.py` returns `unavailable`, `provider_error`, `invalid_output` or `pair_limit` and then adds no signal; above 24 description × photo pairs the whole comparison was skipped; customer text reaches the model.

**What was already in place.** A semantic status other than `complete` or `not_needed` already makes the risk assessment `partial` (`fraud/api.py`), and arbitration sends every `partial` assessment to a reviewer, so a missing key, a provider outage or an invalid answer never led to automatic payment. A new assertion in `test_settlement_holds_block_unattended_payment` pins this down.

**Fix.** Comparisons are now sent in batches of 24 (up to 4 calls, 96 pairs) instead of being skipped above 24; only beyond that is the status `pair_limit`, which goes to review. Each batch is validated on its own (every pair answered once, literal quotes). The model's answer can only add a contradiction signal or confirm a pair; it can never lower the risk, and an "insufficient" verdict keeps the check incomplete. Prompt injection can at most hide a contradiction, which is why C1's settlement checks do not rely on this check.

Test: `test_large_claims_are_compared_in_batches` (30 pairs → 2 calls, complete; 110 pairs → `pair_limit`).

## M1 and M2 (medium): anyone could lock any account; sign-in had no rate limit

**Finding.** Eight wrong passwords locked an account for ten minutes, so an anonymous visitor could keep any user, including the administrator, locked out. Apart from that lockout there was no limit on sign-in attempts, and every attempt costs a 32 MiB scrypt hash.

**Fix** (`backend/claimshield/portal/throttle.py`, used by `portal/auth.py`):

- No more lockout. After 5 wrong passwords for an account, each new attempt must wait 1, 2, 4 … seconds (at most 5 minutes); an attempt during the wait gets `429 try_again_later` with `Retry-After`, before any hashing. The counter resets after a successful sign-in or 15 quiet minutes.
- Device cookies (the OWASP pattern): a successful sign-in sets `claimshield_device`, an HMAC-signed, HttpOnly, SameSite=Strict cookie valid 90 days and sent only to `/portal-api/login`. A browser carrying a valid cookie for that account is counted separately, so an attacker's guesses do not slow down the owner. Forged, expired or other-account cookies are ignored. The key is `PORTAL_DEVICE_SECRET` when set, otherwise random per process (cookies then become ordinary after a restart).
- All sign-ins share a budget of 60 attempts per 10 seconds, and at most 4 password hashes run at once (`503 busy_try_again` after 10 s of waiting).
- **Change password** uses the same slowdown under its own key, also without lockout.
- The client IP is not used: behind the Next.js proxy it is the proxy's address or a header the client controls.
- Counters live in memory. This is correct because the API runs as one uvicorn process; running several workers would need a shared store. A restart clears them.

Test: `test_wrong_passwords_slow_guessing_without_locking_the_owner` (free misses then 429 with `Retry-After`, a new browser is slowed, the owner's browser still signs in, a forged cookie does not help, expired tokens are rejected).

## M4 (medium): the demo login gave every visitor the administrator password

**Finding.** In the judge demo (`make setup`), the login page sent all three demo passwords, including the administrator's, to anyone who opened it.

**Fix.** `frontend/src/app/page.tsx` now offers only the customer and investigator demo accounts. The administrator password never reaches the browser: `make setup` prints it in the operator's terminal (it is also in the owner-readable `.env.judges`). Demo accounts still cannot change their password. `docs/PORTALS.md` explains how to sign in as administrator.

## L1–L8 (low)

| ID | Finding | Fix |
| --- | --- | --- |
| L1 | No security headers | Web (`frontend/next.config.ts`): CSP with `frame-ancestors 'none'`, `object-src 'none'`, `connect-src 'self'`; `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` (microphone only for this site); `poweredByHeader: false`. Next.js hydration needs inline scripts, so `script-src` allows `'self' 'unsafe-inline'` (a nonce-based CSP would force dynamic rendering). API (`claimshield/http.py`): `default-src 'none'; frame-ancestors 'none'`, `nosniff`, `DENY`, `no-referrer` on every response unless a route sets its own; uvicorn no longer sends `server: uvicorn`. HSTS belongs on the TLS proxy. |
| L2 | Public API schema | `/docs`, `/redoc` and `/openapi.json` exist only when `ENABLE_DOCS=1`. |
| L3 | Weak passwords | New and changed passwords must have at least 6 distinct characters and must not be a keyboard or alphabet run or a common word with digits around it (`aaaaaaaaaaaa`, `123456789012`, `Password1234`, `qwertyuiop12` are refused with `weak_password`). The portal explains the rule. |
| L4 | Unknown extensions stored and served inline | Only the listed extensions are accepted (`415 unsupported_extension`; `.md` added as text). Original attachments other than images are served as downloads (`Content-Disposition: attachment`). |
| L5 | Containers run as root | `backend/Dockerfile` runs as UID 10001. The arbiter socket volume is renamed `arbiter-socket` so a fresh volume is created with that owner; the old `arbitration-ipc` volume is no longer used and can be removed. The code is compiled at build time, because the non-root user cannot write `__pycache__` and recompiling in every extraction subprocess made them time out. |
| L6 | Session cookie not Secure by default | Session and device cookies are Secure whenever the request came over HTTPS (scheme or `X-Forwarded-Proto: https`); `PORTAL_HTTPS=1` still forces it. Loopback HTTP keeps working. |
| L7 | `.env` readable by other users | `make` and `make setup` run `chmod go-rwx .env` first; the local `.env` is now 600. |
| L8 | Implausible intake values | Portal claims refuse incident dates in the future (one day of time-zone margin) or before 2000, and declared amounts above 1,000,000 EUR (`422`), before a claim is created; the form enforces the same limits. Unknown policies were already refused by H1. |

Tests: `test_low_findings_are_refused` (L3, L4, L6, L8) and `test_liveness_and_contract` (L1 API headers, L2 hidden schema).
