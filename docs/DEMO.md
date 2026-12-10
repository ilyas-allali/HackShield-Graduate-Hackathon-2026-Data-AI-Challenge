# Jury walkthrough (5–8 minutes)

Before presenting, run `make evaluate` for the four official coverage recommendations. This command uses a temporary project and removes it afterwards. Open [the saved results](../results/triage-decisions.json) for the presentation. Use `make setup` separately for the interactive portals. The public-case results can be shown directly from the repository even on an empty demo database.

| Target time | What to show |
| --- | --- |
| 0:00–0:45 | Open slide 1 and introduce the task. Show the submitted form, illustration and text estimate under `data/sample-claim/`. |
| 0:45–1:45 | Open the French customer portal, show the claim intake form and, on an existing demo claim, its decision letter. A new account can start at intake. |
| 1:45–3:15 | Show the first public decision and its clause, form and estimate citations. Trace EUR 1,850 less EUR 300 to EUR 1,550. The coverage recommendation is automatic. The settlement workflow sends the same public documents for review before payment. |
| 3:15–4:30 | Show the conflicting amounts in case 003 and its fraud-review route. On case 002 show which evidence is missing. Open one investigator evidence card or graph on a populated portal. |
| 4:30–5:30 | Show the public metrics and the separate 30-case benchmark. Explain the image localization and Darija limitations. |
| 5:30–6:30 | Open staff analytics. Show an unknown cost, then close on the reproduction instructions. Allow time for a question or a live navigation delay. |

**Rehearsal on 10 December 2026.** Rendering the nine French speaker notes with eSpeak NG at speed 145 produced 5 min 13 s of audio. A separate automated browser walkthrough of all three roles, sidebar pages, staff analytics, the review queue and bilingual letter took 10.54 s. These are machine timings. The team's spoken delivery and handoffs still need a human run-through.

Degraded inputs worth showing live (see `docs/evaluation/end-to-end.md`): a blurred photo (flagged `low_quality`), an estimate with a different amount (elevated risk, fraud review), and a corrupt PDF (refused at upload).
