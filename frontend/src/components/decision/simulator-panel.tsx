"use client";
import { useI18n } from "@/i18n/client";

import { useState, useTransition } from "react";
import { FlaskConical } from "lucide-react";

import { runSimulation } from "@/app/claims/[id]/simulate-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { INCIDENT_TYPES } from "@/lib/intake";
import { formatEur } from "@/lib/review";
import {
  CORRECTABLE,
  FIELD_LABELS,
  compareCalculations,
  simulatorError,
  verificationOptions,
  type Correctable,
  type ScenarioInput,
} from "@/lib/simulator";
import type { CounterfactualResult, CoverageAssessment, Evidence, JsonValue } from "@/lib/types";
import { DateField } from "@/components/ui/date-field";
import { SelectField } from "@/components/ui/select-field";

const EMPTY: ScenarioInput = {
  incident_date: "",
  incident_type: "",
  repair_amount_eur: "",
  deductible_eur: "",
  evidence_complete: "",
  verify: {},
};

const DECISION_LABELS: Record<string, string> = { covered: "Covered", not_covered: "Not covered", undetermined: "Undetermined" };

function Outcome({ title, a }: { title: string; a: CoverageAssessment }) {
  const { t: tr } = useI18n();
  return (
    <div className="space-y-2 rounded-md border p-3">
      <p className="text-xs text-muted-foreground">{tr(title)}</p>
      <p className="font-semibold">
        {tr(DECISION_LABELS[a.decision] ?? a.decision)}
        {a.route && <span className="font-normal text-muted-foreground"> · {a.route.replace(/_/g, " ")}</span>}
      </p>
      <p className="text-sm text-muted-foreground">{a.reason}</p>
      {a.applicable_clauses.length > 0 && <p className="text-xs">{tr("Clauses:")}{" "}{a.applicable_clauses.join(", ")}</p>}
      {a.missing.length > 0 && <p className="text-xs">{tr("Missing:")}{" "}{a.missing.join(", ").replace(/_/g, " ")}</p>}
    </div>
  );
}

const show = (v: JsonValue) => (typeof v === "string" || typeof v === "number" || typeof v === "boolean" ? String(v) : JSON.stringify(v));

function Result({ r }: { r: CounterfactualResult }) {
  const { t: tr, locale } = useI18n();
  const rows = compareCalculations(r.baseline.calculation, r.hypothetical_coverage.calculation);
  const verified = new Set(Object.keys(r.verified_inputs));
  const b = r.blocking_conditions;
  const blockers = [
    ...b.missing.map((m) => `Missing: ${m.replace(/_/g, " ")}`),
    ...b.unreliable_assets.map((a) => `Unreliable asset: ${a}`),
    ...b.contradictions.map((c) => `Contradiction: ${c}`),
    ...(b.risk_band && b.risk_band !== "low" ? [`Risk band: ${b.risk_band}`] : []),
  ];
  return (
    <div className="space-y-4">
      <p role="note" className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{tr("Hypothetical result for decision v")}{r.version}{tr(". It does not change the claim and does not authorize settlement.")}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Outcome title={tr("Recorded coverage")} a={r.baseline} />
        <Outcome title={tr("With these inputs")} a={r.hypothetical_coverage} />
      </div>
      {rows.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{tr("Amount")}</TableHead>
              <TableHead className="text-right">{tr("Recorded")}</TableHead>
              <TableHead className="text-right">{tr("Hypothetical")}</TableHead>
              <TableHead className="text-right">{tr("Change")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.key}>
                <TableCell>{row.label}</TableCell>
                <TableCell className="text-right tabular-nums">{formatEur(row.baseline, locale)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatEur(row.hypothetical, locale)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {tr(row.delta === null || row.delta === 0 ? "—" : `${row.delta > 0 ? "+" : "−"}${formatEur(Math.abs(row.delta), locale)}`)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <div className="space-y-1 text-sm">
        <p className="font-semibold">{tr("Inputs")}</p>
        <ul className="space-y-1">
          {Object.entries(r.assumptions).map(([k, v]) => (
            <li key={k} className="flex flex-wrap items-center gap-2">
              <Badge variant={verified.has(k) ? "outline" : "secondary"}>{tr(verified.has(k) ? "Verified" : "Assumption")}</Badge>
              {tr(FIELD_LABELS[k as Correctable] ?? k)}: <span className="font-mono">{show(v)}</span>
              {verified.has(k) && <span className="break-all font-mono text-xs text-muted-foreground">{r.verified_inputs[k].join(", ")}</span>}
            </li>
          ))}
        </ul>
      </div>
      <div className="space-y-1 text-sm">
        <p className="font-semibold">{tr("Still blocking automatic settlement")}</p>
        {blockers.length === 0 ? (
          <p className="text-muted-foreground">{tr("Nothing recorded.")}</p>
        ) : (
          <ul className="list-disc pl-5">{blockers.map((x) => <li key={x}>{x}</li>)}</ul>
        )}
        {r.signal_support.length > 0 && (
          <p className="text-xs text-muted-foreground">{tr("Risk indicators stay in place:")}{" "}{r.signal_support.map((s) => s.type.replace(/_/g, " ")).join(", ")}{tr(". They call for review; they are not proof of fraud.")}</p>
        )}
      </div>
    </div>
  );
}

export function SimulatorPanel({
  claimId,
  evidences,
  recorded,
  readOnly,
}: {
  claimId: string;
  evidences: Evidence[];
  recorded: CounterfactualResult | null;
  readOnly: boolean;
}) {
  const { t: tr } = useI18n();
  const [input, setInput] = useState<ScenarioInput>(EMPTY);
  const [result, setResult] = useState<CounterfactualResult | null>(recorded);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (patch: Partial<ScenarioInput>) => setInput((i) => ({ ...i, ...patch }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FlaskConical className="size-5" aria-hidden />{" "}{tr("Coverage simulator")}</CardTitle>
        <CardDescription>{tr("What would coverage be with different facts? Leave a field empty to keep the recorded value. Link a field to evidence that states the new value to mark it verified; otherwise it is evaluated as an assumption.")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (readOnly) return;
            setError(null);
            start(async () => {
              const res = await runSimulation(claimId, input);
              if (res.ok) setResult(res.result);
              else setError(simulatorError(res.reason));
            });
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {CORRECTABLE.map((field) => {
              const options = verificationOptions(evidences, field);
              return (
                <div key={field} className="space-y-1">
                  <label htmlFor={`sim-${field}`} className="text-sm font-medium">
                    {tr(FIELD_LABELS[field])}
                  </label>
                  {field === "incident_type" ? (
                    <SelectField
                      id="sim-incident_type"
                      value={input.incident_type}
                      onValueChange={(v) => set({ incident_type: v })}
                      disabled={readOnly || pending}
                      options={[
                        { value: "", label: "As recorded" },
                        ...INCIDENT_TYPES.map((t) => ({ value: t.value, label: t.label })),
                      ]}
                    />
                  ) : field === "incident_date" ? (
                    <DateField
                      id={`sim-${field}`}
                      value={input[field]}
                      onValueChange={(v) => set({ [field]: v } as Partial<ScenarioInput>)}
                      disabled={readOnly || pending}
                      placeholder={tr("As recorded")}
                    />
                  ) : (
                  <Input
                    id={`sim-${field}`}
                    type={field.endsWith("_eur") ? "number" : "text"}
                    min={field.endsWith("_eur") ? 0 : undefined}
                    step={field.endsWith("_eur") ? "0.01" : undefined}
                    value={input[field]}
                    onChange={(e) => set({ [field]: e.target.value } as Partial<ScenarioInput>)}
                    disabled={readOnly || pending}
                  />
                  )}
                  {options.length > 0 && (
                    <SelectField
                      aria-label={tr("Evidence verifying {0}", String(FIELD_LABELS[field]))}
                      value={input.verify[field] ?? ""}
                      onValueChange={(v) => set({ verify: { ...input.verify, [field]: v || undefined } })}
                      disabled={readOnly || pending}
                      size="sm"
                      options={[
                        { value: "", label: "Assumption (no verifying evidence)" },
                        ...options.map((o) => ({
                          value: o.evidence_id,
                          label: `${o.source_type}: ${o.claim.slice(0, 70)}`,
                        })),
                      ]}
                    />
                  )}
                </div>
              );
            })}
            <div className="space-y-1">
              <label htmlFor="sim-complete" className="text-sm font-medium">
                {FIELD_LABELS.evidence_complete}
              </label>
              <SelectField
                id="sim-complete"
                value={input.evidence_complete}
                onValueChange={(v) => set({ evidence_complete: v as ScenarioInput["evidence_complete"] })}
                disabled={readOnly || pending}
                options={[
                  { value: "", label: "As recorded" },
                  { value: "true", label: "Assume complete" },
                  { value: "false", label: "Assume incomplete" },
                ]}
              />
            </div>
          </div>
          {error && (
            <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              {tr(error)}
            </p>
          )}
          {readOnly && <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">{tr(simulatorError("read_only"))}</p>}
          <div className="flex gap-2">
            <Button type="submit" disabled={readOnly || pending}>
              {tr(pending ? "Simulating…" : "Simulate")}
            </Button>
            <Button type="button" variant="ghost" onClick={() => { setInput(EMPTY); setError(null); }} disabled={readOnly || pending}>{tr("Reset")}</Button>
          </div>
        </form>
        {result && <Result r={result} />}
      </CardContent>
    </Card>
  );
}
