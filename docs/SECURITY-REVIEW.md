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
