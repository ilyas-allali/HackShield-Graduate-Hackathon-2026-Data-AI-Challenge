# Public evaluation results

Run `make evaluate` from the repository root. Docker creates a fresh database, indexes the original policies, processes the four official claims without Gemini, prints the metrics and removes that evaluation project. The network-disabled arbiter receives validated evidence. Expected results are read by the evaluator after processing. The evaluator has no customer portal.

| Case | Coverage triage | Settlement workflow in the recorded standard run |
| --- | --- | --- |
| CLM-SYN-001 | Covered, automatic, EUR 1,550 | Covered, human review, EUR 1,550 |
| CLM-SYN-002 | Undetermined, human review | Undetermined, human review |
| CLM-SYN-003 | Undetermined, fraud review | Undetermined, fraud review |
| CLM-SYN-004 | Not covered, automatic | Not covered, automatic |

The coverage recommendation matches all four decision and routing labels. In settlement mode three routes match. The difference is whether approval authorizes a payment. Only that workflow applies extra documentary and amount checks. Missing evidence, elevated fraud risk, inconsistent findings and invalid citations are checked in both workflows.

- [Coverage decisions](triage-decisions.json) and [example API response](example-decision.json).
- [Measured offline triage run](triage-metrics.json). All 42 citations resolved, all required clauses were present, and all ten extraction jobs succeeded. Two cases required review. Mean processing time was 1,674.8 ms; maximum and nearest-rank p95 were 1,804.0 ms for four cases. Model and embedding calls were both zero. The four risk bands matched, including unassessed risk on case 002. The evaluator verifies required clause IDs against cited evidence, the claim’s policy ID and exact text in the supplied contract. Latencies are one local run with regression tests running concurrently.
- [Recorded settlement decisions](public-cases.json). This separate offline run used the standard EUR 1,000 settlement limit on 10 December 2026.

## Field mapping

The decision keeps the fields that `RESULTS_EXPECTATIONS.md` requires, with two documented differences:

| Expected | Here |
| --- | --- |
| `eligible_amount_eur` | `financials.eligible_amount_eur`, next to `repair_amount_eur` and `deductible_eur` |
| `citations` with clause IDs (`C-01`) | `citations` holds evidence IDs only, each resolvable in the claim's EvidenceStore. Clause IDs are in `applicable_clauses`, and each clause text is itself cited as `ev-contract-…` evidence. |

## Recorded settlement run

| Case | Decision · route | Fraud score | Eligible | Clauses | Expected |
| --- | --- | --- | --- | --- | --- |
| CLM-SYN-001 | covered · human review (illustration only, plain-text estimate, above the EUR 1,000 automatic limit) | 0.00 | EUR 1,550 (1,850 − 300) | C-01, C-03, C-05 | coverage and amount match; route differs (expected automatic) |
| CLM-SYN-002 | undetermined · human review (repair amount and vehicle damage missing) | 0.00 | — | C-01, C-03 | matches |
| CLM-SYN-003 | undetermined · fraud review (conflicting amounts, same image as CLM-SYN-001, estimate dated before the incident) | 1.00 | — | C-01, C-04 | matches |
| CLM-SYN-004 | not covered · automatic (mechanical failure without collision) | 0.15 | — | C-02 | matches |

Decision and route match the labels in `data/synthetic-dataset/expected-results.json` for 3 of 4 cases, and every required clause is cited (42/42 citations resolve). CLM-SYN-001 is the deliberate exception: its evidence (the public SVG illustration and a typed `.txt` estimate) is exactly what a security review reused for repeated automatic payouts, so automatic settlement now needs a real photograph, a paged estimate and an amount at or below `AUTO_SETTLEMENT_LIMIT_EUR` (default EUR 1,000). The claim stays covered at EUR 1,550 and waits for a reviewer (`docs/SECURITY-REVIEW.md`, C1). Before that fix the same run scored 4 of 4. The labels are used only to score this run, never at runtime. Four cases are a smoke test, not an accuracy estimate.

More measurements: `docs/evaluation/` (phase 4–6 offline and provider runs, end-to-end scenarios, vision quality calibration).


### Reproducing the routing difference

The EUR 1,000 ceiling above describes the recorded offline run and standard configuration. The isolated judge demo defaults to EUR 2,000. In CLM-SYN-001 the SVG illustration and plain-text estimate independently require review even at the higher ceiling. A separate photo-and-itemized-PDF replay returned `covered / automatic` at EUR 1,820. It is documented in [the implementation log](../docs/WORKLOG.md) and is separate from the four published results.
