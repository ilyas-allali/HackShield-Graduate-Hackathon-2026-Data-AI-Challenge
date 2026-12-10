"use client";
import { useI18n } from "@/i18n/client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Download, FileText } from "lucide-react";
import { EvidenceCard } from "@/components/evidence/evidence-card";
import { EvidenceGraph } from "@/components/investigation/evidence-graph";
import { SupportingFiles } from "./supporting-files";
import { DateField, localISODate } from "@/components/ui/date-field";
import { SearchField } from "@/components/ui/search-field";
import { stagger } from "@/components/ui/stagger";
import { SelectField } from "@/components/ui/select-field";
import { readDamage } from "@/lib/evidence";
import {
  ActionForm,
  api,
  Status,
  Field,
  Panel,
  Empty,
  dateLabel,
  eur,
  words,
  type Dashboard,
  type Detail,
  type Claim,
} from "./shared";

export function Claims({
  rows,
  open,
}: {
  rows: Claim[];
  open: (id: string) => void;
}) {
  const { t: tr, locale } = useI18n();
  const [q, setQ] = useState("");
  const filtered = rows.filter((c) =>
    (
      c.title +
      " " +
      c.id +
      " " +
      (c.customer || "") +
      " " +
      (c.investigator || "") +
      " " +
      c.status
    )
      .toLowerCase()
      .includes(q.toLowerCase()),
  );
  return (
    <Panel
      title={tr("Claim register")}
      side={<span className="cs-count">{rows.length}</span>}
    >
      <div className="cs-searchbar">
        <SearchField
          aria-label={tr("Search claims")}
          placeholder={tr("Search by claim, customer or status")}
          value={q}
          onValueChange={setQ}
          shortcut
        />
        {q && (
          <span className="cs-search-count" aria-live="polite">
            {filtered.length}{" "}{tr("of")}{" "}{rows.length}
          </span>
        )}
      </div>
      {filtered.length ? (
        <div className="cs-tablewrap">
          <table>
            <thead>
              <tr>
                <th>{tr("Claim")}</th>
                <th>{tr("Submitted")}</th>
                <th>{tr("Status")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id}>
                  <td>
                    <button className="cs-name" onClick={() => open(c.id)}>
                      {tr(c.title)}
                      <small>{c.id}</small>
                    </button>
                  </td>
                  <td>{dateLabel(c.created, locale)}</td>
                  <td>
                    <Status value={c.status} />
                  </td>
                  <td>
                    <button
                      aria-label={tr("Open " + c.id)}
                      onClick={() => open(c.id)}
                    >
                      <ArrowRight size={17} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>
          {tr(q
            ? "No matching claims."
            : "Claims will appear here when submitted or assigned.")}
        </Empty>
      )}
    </Panel>
  );
}
export type DemoPolicy = { id: string; label: string };
export function SubmitClaim({
  onDone,
  demoPolicies = [],
  policies = [],
}: {
  onDone: (id: string) => void;
  demoPolicies?: DemoPolicy[];
  /** Policies recorded as this customer's; only these can be claimed on. */
  policies?: string[];
}) {
  const { t: tr } = useI18n();
  if (!policies.length)
    return (
      <Panel title={tr("Incident details")}>
        <Empty>{tr("No policy is linked to your account yet, so a claim cannot be filed. Ask your investigator to add your policy number to your account.")}</Empty>
      </Panel>
    );
  const labels = new Map(demoPolicies.map((p) => [p.id, p.label]));
  return (
    <Panel title={tr("Incident details")}>
      <ActionForm
        label={tr("Submit claim")}
        success={tr("Claim submitted")}
        successDetail={tr("Processing has started. Follow it on the claim page.")}
        run={async (f) => {
          if (!f.get("estimated_amount_eur")) f.delete("estimated_amount_eur");
          const r = await api<{ id: string }>("/claims", "POST", f);
          onDone(r.id);
        }}
      >
        <div className="cs-two">
          <Field name={tr("Policy number")}>
            <SelectField
              name="policy_id"
              required
              defaultValue={policies[0]}
              options={policies.map((id) => ({
                value: id,
                label: labels.has(id) ? `${id} · ${tr(labels.get(id))}` : id,
              }))}
            />
          </Field>
          <Field name={tr("Incident date")}>
            <DateField
              name="incident_date"
              required
              min="2000-01-01"
              max={localISODate()}
            />
          </Field>
        </div>
        <Field name={tr("Incident type")}>
          <SelectField
            name="incident_type"
            options={[
              "collision",
              "theft",
              "vandalism",
              "mechanical failure",
              "other",
            ].map((t) => ({ value: t, label: t }))}
          />
        </Field>
        <div className="cs-two">
          <Field name={tr("Vehicle registration (optional)")}>
            <input name="registration" maxLength={40} />
          </Field>
          <Field name={tr("Estimated loss in EUR (optional)")}>
            <input
              type="number"
              min="0"
              max="1000000"
              step="0.01"
              name="estimated_amount_eur"
            />
          </Field>
        </div>
        <Field name={tr("What happened?")}>
          <textarea name="description" required maxLength={1500} rows={4} />
        </Field>
        <SupportingFiles />
      </ActionForm>
    </Panel>
  );
}

function CustomerLetter({ href }: { href: string }) {
  const { t: tr } = useI18n();
  const [body, setBody] = useState("");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(href, { cache: "no-store", signal: controller.signal });
        if (!response.ok || !response.headers.get("content-type")?.startsWith("text/plain"))
          throw new Error("Letter unavailable");
        const text = await response.text();
        if (!controller.signal.aborted) setBody(text);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [href, attempt]);

  return (
    <Panel title={tr("Decision letter")} side={
      <a className="cs-link" href={href} download><Download size={16} />{" "}{tr("Download letter")}</a>
    }>
      {body ? <div className="cs-letter-text">{body}</div> : failed ? (
        <p role="alert">{tr("The letter could not be loaded.")}{" "}
          <button type="button" className="cs-link" onClick={() => {
            setFailed(false);
            setAttempt(n => n + 1);
          }}>{tr("Try again")}</button>
        </p>
      ) : <p role="status">{tr("Loading your letter…")}</p>}
    </Panel>
  );
}

export function CaseDesk({
  id,
  d,
  back,
  reload,
}: {
  id: string;
  d: Dashboard;
  back: () => void;
  reload: () => void;
}) {
  const { t: tr, locale } = useI18n();
  const [c, set] = useState<Detail | null>(null),
    [error, setError] = useState(""),
    [tick, bump] = useState(0),
    [tab, setTab] = useState("Overview"),
    [ask, setAsk] = useState<{ answer: string; citations: string[] } | null>(
      null,
    ),
    [action, setAction] = useState("request_evidence");
  const front = d.user.role === "customer",
    root = "/claims/" + encodeURIComponent(id);
  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    async function read() {
      try {
        const v = await api<Detail>(root);
        if (live) {
          set(v);
          setError("");
          if (["running", "queued", "received"].includes(v.status))
            timer = setTimeout(read, 2500);
        }
      } catch (e) {
        if (live) setError((e as Error).message);
      }
    }
    void read();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [root, tick]);
  const refresh = () => {
    bump((v) => v + 1);
    reload();
  };
  if (error)
    return (
      <div role="alert">
        {tr(error)} <button onClick={back}>{tr("Back to claims")}</button>
      </div>
    );
  if (!c) return <p role="status">{tr("Loading claim…")}</p>;
  const files = c.attachments || [],
    ev = c.evidence || [],
    base = "/portal-api" + root,
    letterAvailable = c.id === id && !!c.version && !["queued", "running", "failed"].includes(c.status);
  return (
    <div className="cs-stack">
      <button className="cs-link" onClick={back}>
        <ArrowLeft size={15} />{" "}{tr("Claims")}</button>
      <div className="cs-detailhead">
        <div>
          <small className="cs-mono">{c.id}</small>
          <h1>{tr(c.title)}</h1>
        </div>
        <Status value={c.status} />
      </div>
      {!front && (
        <nav className="cs-tabs" aria-label={tr("Claim views")}>
          {["Overview", "Evidence", "Graph", "Review", "Assistant"].map((t) => (
            <button
              key={t}
              aria-current={t === tab ? "page" : undefined}
              onClick={() => setTab(t)}
            >
              {tr(t)}
            </button>
          ))}
        </nav>
      )}
      {/* re-keyed per tab so each tab loads in with the same staggered entrance */}
      <div key={tab} className="cs-tab-body" ref={stagger}>
        {tab === "Overview" && (
          <>
            <Panel title={tr(front ? "Claim progress" : "Case summary")}>
              <dl className="cs-kv">
                <div>
                  <dt>{tr("Current status")}</dt>
                  <dd>
                    <Status value={c.status} />
                  </dd>
                </div>
                <div>
                  <dt>{tr("Submitted")}</dt>
                  <dd>{dateLabel(c.created, locale)}</dd>
                </div>
                {c.amount != null && (
                  <div>
                    <dt>{tr("Eligible compensation")}</dt>
                    <dd>{eur(c.amount, locale)}</dd>
                  </div>
                )}
                {!front && c.decision && (
                  <>
                    <div>
                      <dt>{tr("AI recommendation")}</dt>
                      <dd>{tr(words(c.decision.decision))}</dd>
                    </div>
                    <div>
                      <dt>{tr("Fraud risk indicator")}</dt>
                      <dd>
                        {tr(c.risk_band)} · {tr(c.decision.fraud_score ?? "Unassessed")}
                      </dd>
                    </div>
                  </>
                )}
              </dl>
              {!front && c.decision && <p>{c.decision.explanation.split(/(?<=\.)\s+/).map(sentence => tr(sentence)).join(" ")}</p>}
              {!front &&
                c.signals?.map((s) => (
                  <p key={s.signal_id}>
                    {s.description} <small>{s.evidence_ids.join(", ")}</small>
                  </p>
                ))}
              {!front && letterAvailable && (
                  <div className="cs-actions">
                    <a className="cs-link" href={base + "/letter?language=" + locale} download>
                      <Download size={16} />{" "}{tr("Decision letter")}</a>
                    <a className="cs-link" href={base + "/report"} download>
                      <Download size={16} />{" "}{tr("Investigation report")}</a>
                  </div>
                )}
            </Panel>
            {front && letterAvailable && (
              <CustomerLetter key={JSON.stringify([id, c.version, c.status, locale])} href={base + "/letter?language=" + locale} />
            )}
            {c.status === "missing" && (
              <Panel title={tr("Requested documents")}>
                <p>
                  {tr(c.requested.map(field => tr(words(field))).join(", ") ||
                    "Additional supporting documents requested.")}
                </p>
                {front && (
                  <ActionForm
                    label={tr("Send documents")}
                    success={tr("Documents sent")}
                    successDetail={tr("Your claim is being processed again with the new files.")}
                    after={refresh}
                    run={(f) => {
                      if (!f.has("files"))
                        throw new Error("Choose a file or take a photo first.");
                      f.set("expected_version", String(c.version));
                      return api(root + "/documents", "POST", f);
                    }}
                  >
                    <SupportingFiles required />
                  </ActionForm>
                )}
              </Panel>
            )}
            {!front &&
              c.version &&
              !["queued", "running"].includes(c.status) &&
              !!c.failed_extractions?.length && (
                <Panel title={tr("Failed extractions")}>
                  <p>{tr("These files were received but could not be read, so the decision was made without them. Retrying reads the stored files again; no new upload is needed.")}</p>
                  <ul>
                    {c.failed_extractions.map((a) => (
                      <li key={a.asset_id}>
                        {a.filename ?? a.asset_id} ·{" "}
                        {a.errors.map(code => tr(words(code))).join(", ")}
                      </li>
                    ))}
                  </ul>
                  <ActionForm
                    label={tr("Retry failed extraction")}
                    success={tr("Retry started")}
                    successDetail={tr("The stored files are being read again.")}
                    after={refresh}
                    run={() =>
                      api(root + "/retry-extraction", "POST", {
                        expected_version: c.version,
                      })
                    }
                  >
                    {null}
                  </ActionForm>
                </Panel>
              )}
            {d.user.role === "admin" && (
              <Panel title={tr("Claim assignment")}>
                <ActionForm
                  label={tr("Save assignment")}
                  success={tr("Assignment saved")}
                  after={refresh}
                  run={(f) =>
                    api(root + "/assignment", "PUT", {
                      customer: f.get("customer") || null,
                      investigator: f.get("investigator") || null,
                    })
                  }
                >
                  <div className="cs-two">
                    {(["customer", "investigator"] as const).map((role) => (
                      <Field key={role} name={tr(role)}>
                        <SelectField
                          name={role}
                          defaultValue={
                            d.claims.find((x) => x.id === id)?.[role] || ""
                          }
                          options={[
                            { value: "", label: "Unassigned" },
                            ...(d.accounts ?? [])
                              .filter((a) => a.active && a.role === role)
                              .map((a) => ({
                                value: a.username,
                                label: a.username,
                              })),
                          ]}
                        />
                      </Field>
                    ))}
                  </div>
                </ActionForm>
              </Panel>
            )}
          </>
        )}
        {tab === "Evidence" && (
          <>
            <Panel title={tr("Original attachments")}>
              {files.length === 0 && <Empty>{tr("No attachments available.")}</Empty>}
              {files.map((a) => {
                const url = base + "/assets/" + encodeURIComponent(a.id);
                const masks = ev.flatMap((e) => {
                  const value = e.attributes?.value;
                  if (
                    e.attributes?.asset_id !== a.id ||
                    e.attributes?.field !== "vehicle_damage" ||
                    !value ||
                    typeof value !== "object" ||
                    Array.isArray(value) ||
                    typeof value.mask_ref !== "string"
                  )
                    return [];
                  const matches = files.filter(
                    (f) =>
                      f.id !== a.id &&
                      f.type.startsWith("image/") &&
                      (f.id === value.mask_ref || f.name === value.mask_ref),
                  );
                  return matches.length === 1 ? [matches[0]] : [];
                });
                const regions = ev
                  .filter((e) => e.attributes?.asset_id === a.id)
                  .map((e) =>
                    readDamage(
                      String(e.attributes?.field),
                      e.attributes?.value,
                    ),
                  )
                  .filter((v) => v !== null);
                return (
                  <div className="cs-asset" key={a.id}>
                    <a href={url} target="_blank" rel="noreferrer">
                      <FileText size={16} />
                      {a.name}
                    </a>
                    {a.type.startsWith("image/") && (
                      <figure className="cs-photo">
                        <Image
                          unoptimized
                          width={600}
                          height={400}
                          src={url}
                          alt={a.name}
                        />
                        {regions.map((r, i) => (
                          <span
                            key={i}
                            title={tr(r.label)}
                            style={{
                              left: r.bbox[0] * 100 + "%",
                              top: r.bbox[1] * 100 + "%",
                              width: (r.bbox[2] - r.bbox[0]) * 100 + "%",
                              height: (r.bbox[3] - r.bbox[1]) * 100 + "%",
                            }}
                          />
                        ))}
                      </figure>
                    )}
                    {masks.map((m) => (
                      <a
                        key={m.id}
                        href={base + "/assets/" + encodeURIComponent(m.id)}
                        target="_blank"
                        rel="noreferrer"
                      >{tr("View segmentation mask ·")}{" "}{m.name}
                      </a>
                    ))}
                    {regions.length > 0 && !masks.length && (
                      <small>{tr("Detected regions shown. No segmentation mask supplied.")}</small>
                    )}
                    {a.type.startsWith("audio/") && (
                      <audio controls src={url} />
                    )}
                  </div>
                );
              })}
            </Panel>
            <Panel title={tr("Extracted observations and policy clauses")}>
              <div className="cs-evidence">
                {ev
                  .filter((e) => e.attributes?.field !== "processing_receipt")
                  .map((e) => (
                    <EvidenceCard key={e.evidence_id} evidence={e} />
                  ))}
              </div>
            </Panel>
          </>
        )}
        {tab === "Graph" && (
          <Panel title={tr("Evidence relationships")}>
            {c.graph ? (
              <EvidenceGraph graph={c.graph} />
            ) : (
              <Empty>{tr("The graph becomes available after assessment.")}</Empty>
            )}
          </Panel>
        )}
        {tab === "Review" && (
          <Panel title={tr("Investigator decision")}>
            {c.version ? (
              <ActionForm
                label={tr("Record review")}
                success={tr("Review recorded")}
                successDetail={tr("A new decision version was published.")}
                after={refresh}
                run={(f) =>
                  api(root + "/review", "POST", {
                    expected_version: c.version,
                    action: f.get("action"),
                    justification: f.get("justification"),
                    citations: f.getAll("citations"),
                    requested_fields:
                      action === "request_evidence" ? f.getAll("fields") : [],
                  })
                }
              >
                <Field name={tr("Action")}>
                  <SelectField
                    name="action"
                    value={action}
                    onValueChange={setAction}
                    options={[
                      "request_evidence",
                      "approve",
                      "decline",
                      "escalate",
                    ].map((v) => ({ value: v, label: words(v) }))}
                  />
                </Field>
                {action === "request_evidence" && (
                  <Field name={tr("Document required")}>
                    <SelectField
                      name="fields"
                      options={[
                        "repair_amount_eur",
                        "vehicle_damage",
                        "policy_clause",
                        "incident_description",
                        "incident_date",
                        "policy_id",
                      ].map((v) => ({ value: v, label: words(v) }))}
                    />
                  </Field>
                )}
                <fieldset>
                  <legend>{tr("Supporting evidence")}</legend>
                  {ev.map((e) => (
                    <label className="cs-check" key={e.evidence_id}>
                      <input
                        type="checkbox"
                        name="citations"
                        value={e.evidence_id}
                      />
                      {e.claim}
                    </label>
                  ))}
                </fieldset>
                <Field name={tr("Justification")}>
                  <textarea name="justification" rows={3} required />
                </Field>
              </ActionForm>
            ) : (
              <Empty>{tr("The claim is awaiting an automated recommendation.")}</Empty>
            )}
          </Panel>
        )}
        {tab === "Assistant" && (
          <Panel title={tr("Claim investigation assistant")}>
            {c.version ? (
              <>
                <ActionForm
                  label={tr("Ask assistant")}
                  success={false}
                  run={async (f) =>
                    setAsk(
                      await api(root + "/chat", "POST", {
                        question: f.get("question"),
                        language: locale,
                      }),
                    )
                  }
                >
                  <Field name={tr("Question about this claim")}>
                    <textarea
                      required
                      name="question"
                      rows={2}
                      placeholder={tr("Which policy clauses apply?")}
                    />
                  </Field>
                </ActionForm>
                {ask && (
                  <div className="cs-answer">
                    <p>{ask.answer}</p>
                    <small>{ask.citations.join(" · ")}</small>
                  </div>
                )}
              </>
            ) : (
              <Empty>{tr("Validated evidence is needed before asking a question.")}</Empty>
            )}
          </Panel>
        )}
      </div>
    </div>
  );
}
