# Results

`example-decision.json` is the decision returned by `GET /api/v1/claims/CLM-SYN-001/decision`, unedited. `public-cases.json` holds the four public cases. They were produced on 2026-12-10, after the security fixes, by a fresh stack seeded with `backend/evaluation/pipeline_smoke.py`, with **Gemini disabled** (deterministic extraction, offline retrieval and router), fraud rules `risk-1.1`.

## Field mapping

The decision keeps the fields that `RESULTS_EXPECTATIONS.md` requires, with two documented differences:

| Expected | Here |
| --- | --- |
| `eligible_amount_eur` | `financials.eligible_amount_eur`, next to `repair_amount_eur` and `deductible_eur` |
| `citations` with clause IDs (`C-01`) | `citations` holds evidence IDs only, each resolvable in the claim's EvidenceStore. Clause IDs are in `applicable_clauses`, and each clause text is itself cited as `ev-contract-…` evidence. |

## Public cases

| Case | Decision · route | Fraud score | Eligible | Clauses | Expected |
| --- | --- | --- | --- | --- | --- |
| CLM-SYN-001 | covered · human review (illustration only, plain-text estimate, above the EUR 1,000 automatic limit) | 0.00 | EUR 1,550 (1,850 − 300) | C-01, C-03, C-05 | coverage and amount match; route differs (expected automatic) |
| CLM-SYN-002 | undetermined · human review (repair amount and vehicle damage missing) | 0.00 | — | C-01, C-03 | matches |
| CLM-SYN-003 | undetermined · fraud review (conflicting amounts, same image as CLM-SYN-001, estimate dated before the incident) | 1.00 | — | C-01, C-04 | matches |
| CLM-SYN-004 | not covered · automatic (mechanical failure without collision) | 0.15 | — | C-02 | matches |

Decision and route match the labels in `data/synthetic-dataset/expected-results.json` for 3 of 4 cases, and every required clause is cited (42/42 citations resolve). CLM-SYN-001 is the deliberate exception: its evidence (the public SVG illustration and a typed `.txt` estimate) is exactly what a security review reused for repeated automatic payouts, so automatic settlement now needs a real photograph, a paged estimate and an amount at or below `AUTO_SETTLEMENT_LIMIT_EUR` (default EUR 1,000). The claim stays covered at EUR 1,550 and waits for a reviewer (`docs/SECURITY-REVIEW.md`, C1). Before that fix the same run scored 4 of 4. The labels are used only to score this run, never at runtime. Four cases are a smoke test, not an accuracy estimate.

More measurements: `docs/evaluation/` (phase 4–6 offline and provider runs, end-to-end scenarios, vision quality calibration).
