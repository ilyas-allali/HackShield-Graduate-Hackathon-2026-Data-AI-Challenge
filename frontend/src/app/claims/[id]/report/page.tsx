import { getI18n } from "@/i18n/server";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { PrintButton } from "@/components/report/print-button";
import {
  dataMode,
  getAudit,
  getEvidenceStore,
  getFraudAssessment,
  getHistory,
  getReview,
  getVersionEvidence,
} from "@/lib/api";
import { auditLabel, auditSummary, evidenceRows, formatUtc } from "@/lib/report";
import { DISPOSITION_LABELS, ROUTE_LABELS, formatEur } from "@/lib/review";

export const metadata = { title: "Claim report · ClaimShield AI" };

const pct = (v: number | null | undefined) => (v === null || v === undefined ? "Not assessed" : `${Math.round(v * 100)}%`);

// Short sections stay on one page; long tables (evidence, audit) may break between rows.
async function Section({ title, children, long = false }: { title: string; children: React.ReactNode; long?: boolean }) {
  const { t: tr } = await getI18n();
  return (
    <section className={long ? "space-y-2" : "space-y-2 break-inside-avoid-page"}>
      <h2 className="border-b pb-1 text-base font-semibold">{tr(title)}</h2>
      {children}
    </section>
  );
}

async function Missing({ text }: { text: string }) {
  const { t: tr } = await getI18n();
  return <p className="text-sm text-muted-foreground">{tr(text)}</p>;
}

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { t: tr, locale } = await getI18n();
  const claimId = decodeURIComponent((await params).id);
  const [review, store, fraud, history, audit] = await Promise.all([
    getReview(claimId),
    getEvidenceStore(claimId),
    getFraudAssessment(claimId),
    getHistory(claimId),
    getAudit(claimId),
  ]);
  // Evidence is reported from the packet the displayed decision was made from, when available.
  const packet = review.ok ? await getVersionEvidence(claimId, review.data.version) : null;
  const evidences = packet?.ok ? packet.data.evidences : store.ok ? store.data.evidences : [];
  const evidenceSource = packet?.ok ? tr("decision v{0} evidence packet", review.ok ? review.data.version : "?") : tr("latest evidence snapshot");
  const rows = evidenceRows(evidences);
  const d = review.ok ? review.data.automated_recommendation : null;
  const generated = formatUtc(new Date().toISOString());

  return (
    <article className="mx-auto max-w-4xl space-y-6 text-sm print:max-w-none print:text-[11px]">
      <div className="flex items-center justify-between print:hidden">
        <Link href={`/claims/${encodeURIComponent(claimId)}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden />{" "}{tr("Back to claim")}</Link>
        <PrintButton />
      </div>

      <header className="space-y-1">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{tr("ClaimShield AI · Claim investigation report")}</p>
        <h1 className="font-mono text-2xl font-semibold">{claimId}</h1>
        <p className="text-xs text-muted-foreground">{tr("Generated")}{" "}{generated} · {tr(dataMode() === "mock" ? "mock fixtures" : "live backend")}
          {review.ok && ` · decision v${review.data.version} (evidence v${review.data.evidence_version})`}
        </p>
        <p className="rounded border border-amber-300 bg-amber-50 px-2 py-1 text-xs text-amber-900">{tr("Internal document: contains risk indicators and reviewer notes. Not for the customer. Synthetic data only.")}</p>
      </header>

      <Section title={tr("Disposition")}>
        {review.ok ? (
          <div className="space-y-1">
            <p className="text-lg font-semibold">
              {tr(DISPOSITION_LABELS[review.data.disposition] ?? review.data.disposition)}
              {review.data.disposition === "covered" && review.data.eligible_amount_eur !== null && (
                <span className="font-mono font-normal"> · {formatEur(review.data.eligible_amount_eur, locale)}</span>
              )}
            </p>
            <p>
              {tr(review.data.action === "automated" ? "Automated recommendation" : `Reviewer action: ${review.data.action.replace(/_/g, " ")}`)}
              {review.data.actor && review.data.action !== "automated" && ` by ${review.data.actor}`} · {formatUtc(review.data.at)}
            </p>
            {review.data.detail?.justification && <p className="border-l-2 pl-2 text-muted-foreground">{review.data.detail.justification}</p>}
          </div>
        ) : (
          <Missing text={tr("No decision recorded.")} />
        )}
      </Section>

      {d && (
        <Section title={tr("Automated recommendation")}>
          <p>{d.explanation.split(/(?<=\.)\s+/).map(sentence => tr(sentence)).join(" ")}</p>
          <table className="w-full border-collapse text-left">
            <tbody className="[&_td]:border [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:bg-muted/40 [&_th]:px-2 [&_th]:py-1 [&_th]:font-medium">
              <tr><th>{tr("Decision")}</th><td>{d.decision.replace(/_/g, " ")}</td><th>{tr("Route")}</th><td>{tr(ROUTE_LABELS[d.route])}</td></tr>
              <tr><th>{tr("Confidence")}</th><td>{pct(d.confidence)}</td><th>{tr("Evidence completeness")}</th><td>{pct(d.evidence_completeness)}</td></tr>
              <tr><th>{tr("Repair amount")}</th><td>{formatEur(d.financials.repair_amount_eur, locale)}</td><th>{tr("Deductible")}</th><td>{formatEur(d.financials.deductible_eur, locale)}</td></tr>
              <tr><th>{tr("Eligible amount")}</th><td>{formatEur(d.financials.eligible_amount_eur, locale)}</td><th>{tr("Applicable clauses")}</th><td>{tr(d.applicable_clauses.join(", ") || "—")}</td></tr>
              <tr><th>{tr("Missing documents")}</th><td>{tr(d.missing_documents.join(", ").replace(/_/g, " ") || "None")}</td><th>{tr("Recommended actions")}</th><td>
                  {d.recommended_actions.length === 0 ? "None" : (
                    <ul className="list-disc pl-4">{d.recommended_actions.map((a) => <li key={a}>{a}</li>)}</ul>
                  )}
                </td></tr>
            </tbody>
          </table>
          <p className="text-xs text-muted-foreground">{d.citations.length}{" "}{tr("cited evidence items, listed below.")}</p>
        </Section>
      )}

      <Section title={tr("Risk indicators")}>
        {fraud.ok ? (
          <div className="space-y-1">
            <p>{tr("Score")}{" "}{tr(fraud.data.score === null ? "unassessed" : fraud.data.score.toFixed(2))}
              {fraud.data.band && ` · band ${fraud.data.band}`}{" "}{tr("· status")}{" "}{fraud.data.assessment_status}
            </p>
            {fraud.data.signal_details.length === 0 ? (
              <Missing text={tr("No indicator raised.")} />
            ) : (
              <ul className="list-disc pl-5">
                {fraud.data.signal_details.map((s) => (
                  <li key={s.signal_id}>
                    <span className="font-medium">{s.type.replace(/_/g, " ")}</span> ({s.severity}): {s.description}
                    {s.recommended_action && <span className="text-muted-foreground">{" "}{tr("Action:")}{" "}{s.recommended_action}</span>}
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-muted-foreground">{tr("Indicators are reasons for review, not proof of fraud.")}</p>
          </div>
        ) : d && d.fraud_signals.length > 0 ? (
          <p>{tr("Indicators cited by the recommendation:")}{" "}{d.fraud_signals.join(", ")}{tr(". They are reasons for review, not proof of fraud.")}</p>
        ) : (
          <Missing text={tr("No risk assessment available.")} />
        )}
      </Section>

      <Section title={tr("Evidence ({0}, {1})", String(rows.length), String(evidenceSource))} long>
        {rows.length === 0 ? (
          <Missing text={tr("No evidence recorded.")} />
        ) : (
          <table className="w-full table-fixed border-collapse text-left text-xs">
            <thead className="[&_th]:border [&_th]:bg-muted/40 [&_th]:px-1.5 [&_th]:py-1 [&_th]:font-medium">
              <tr>
                <th className="w-[13%]">{tr("Source")}</th>
                <th className="w-[40%]">{tr("Statement")}</th>
                <th className="w-[9%]">{tr("Conf.")}</th>
                <th className="w-[24%]">{tr("Location")}</th>
                <th className="w-[14%]">{tr("Method")}</th>
              </tr>
            </thead>
            <tbody className="[&_td]:border [&_td]:px-1.5 [&_td]:py-1 [&_td]:align-top [&_tr]:break-inside-avoid">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.source}<div className="break-all font-mono text-[10px] text-muted-foreground">{r.field}</div></td>
                  <td dir="auto">{r.statement}</td>
                  <td className="tabular-nums">{r.confidence}</td>
                  <td className="break-all font-mono text-[10px]">{r.location}</td>
                  <td className="break-all">{r.method}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section title={tr("Decision history")}>
        {history.ok ? (
          <ol className="space-y-1">
            {history.data.map((v) => (
              <li key={v.version}>{tr("v")}{v.version} · {tr(v.action === "automated" ? "automated run" : v.action.replace(/_/g, " "))} · {tr(v.actor ?? "system")} · {formatUtc(v.at)}
                {v.detail?.justification && <span className="text-muted-foreground"> — {v.detail.justification}</span>}
              </li>
            ))}
          </ol>
        ) : (
          <Missing text={tr("No history available.")} />
        )}
      </Section>

      <Section title={tr("Audit trail")} long>
        {audit.ok ? (
          audit.data.length === 0 ? (
            <Missing text={tr("No audited event.")} />
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <tbody className="[&_td]:border [&_td]:px-1.5 [&_td]:py-1">
                {audit.data.map((e) => (
                  <tr key={e.id}>
                    <td className="whitespace-nowrap">{formatUtc(e.at)}</td>
                    <td>{auditLabel(e.kind)}</td>
                    <td>{e.actor}</td>
                    <td>{tr(e.version !== null ? `v${e.version}` : "—")}</td>
                    <td>{auditSummary(e)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : (
          <Missing text={tr(dataMode() === "mock" ? "The audit trail is available in live mode only." : "The audit trail is unavailable.")} />
        )}
      </Section>
    </article>
  );
}
