"use client";
import { useI18n } from "@/i18n/client";
import { useState, type FormEvent, type ReactNode } from "react";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type {
  Evidence,
  InvestigationGraph,
  FraudSignalDetail,
} from "@/lib/types";
import { notify } from "@/components/ui/toaster";
import { UNREACHABLE, apiErrorMessage } from "@/lib/api-errors";

export type Role = "admin" | "investigator" | "customer";
export type User = {
  username: string;
  email: string;
  role: Role;
  active: boolean;
  manager: string | null;
  /** Customers only: policy numbers recorded as theirs. */
  policies?: string[];
};
export type Claim = {
  id: string;
  title: string;
  status: string;
  version: number | null;
  amount: string | number | null;
  requested: string[];
  created: string | null;
  customer?: string | null;
  investigator?: string | null;
};
export type Detail = Claim & {
  attachments?: { id: string; name: string; type: string }[];
  failed_extractions?: { asset_id: string; filename: string | null; errors: string[] }[];
  evidence?: Evidence[];
  graph?: InvestigationGraph;
  risk_band?: string;
  signals?: FraudSignalDetail[];
  decision?: {
    decision: string;
    route: string;
    explanation: string;
    citations: string[];
    fraud_score: number | null;
  };
};
export type Usage = {
  invocations: number;
  retries: number;
  failures: number;
  input_tokens_reported: number;
  output_tokens_reported: number;
};
export type Metrics = {
  processed_claims: number;
  route_rates: Record<string, number | null>;
  decision_distribution: Record<string, number>;
  review_workload: Record<string, number>;
  daily_first_completions: Record<string, number>;
  model_usage: Record<string, Record<string, Record<string, Usage>>>;
  average_processing_ms: number | null;
  p95_processing_ms: number | null;
  estimated_processing_usd: string | null;
};
export type Dashboard = {
  user: User;
  claims: Claim[];
  accounts?: User[];
  analytics?: Metrics;
  audit?: { actor: string; subject: string; action: string; at: string }[];
};
export const roles = {
  admin: "Management",
  investigator: "Investigation",
  customer: "Customer",
};
export const words = (s: string) => s.replaceAll("_", " ");
export const states: Record<string, string> = {
  covered: "Approved",
  not_covered: "Coverage excluded",
  missing: "Documents needed",
  investigation: "Under review",
  failed: "Processing interrupted",
  queued: "Submitted",
  running: "Processing",
  received: "Received",
  completed: "Processed",
};
export function Status({ value }: { value: string }) {
  const { t: tr } = useI18n();
  return (
    <span className={"cs-status s-" + value}>
      <i />
      {tr(states[value] || words(value))}
    </span>
  );
}
export function Brand() {
  const { t: tr } = useI18n();
  return (
    <span className="cs-brand">
      <Image src="/portal/axa.svg" alt={tr("AXA")} width={40} height={40} unoptimized />
      <span className="cs-brand-name">ClaimShield</span>
    </span>
  );
}
export function Panel({
  title,
  side,
  children,
}: {
  title: string;
  side?: ReactNode;
  children: ReactNode;
}) {
  const { t: tr } = useI18n();
  return (
    <section className="cs-panel">
      <div className="cs-panel-heading">
        <h2>{tr(title)}</h2>
        {side}
      </div>
      {children}
    </section>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <p className="cs-empty">{children}</p>;
}
export function Jump({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button className="cs-link" onClick={onClick}>
      {children}
      <ArrowUpRight size={15} />
    </button>
  );
}
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  method = "GET",
  body?: FormData | object,
): Promise<T> {
  const form = body instanceof FormData;
  let response: Response;
  try {
    response = await fetch("/portal-api" + path, {
      method,
      cache: "no-store",
      headers: {
        "x-portal-request": "1",
        ...(!form && body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? (form ? body : JSON.stringify(body)) : undefined,
    });
  } catch {
    // The browser could not reach the portal at all (offline, server restarting).
    throw new ApiError(0, UNREACHABLE);
  }
  if (!response.ok) {
    const e = await response.json().catch(() => null);
    if (response.status === 401 && path !== "/login")
      window.dispatchEvent(new Event("portal-expired"));
    throw new ApiError(response.status, apiErrorMessage(response.status, e));
  }
  return response.json();
}
export function ActionForm({
  run,
  label,
  children,
  after,
  success,
  successDetail,
}: {
  run: (form: FormData) => Promise<unknown>;
  label: string;
  children: ReactNode;
  after?: () => void;
  /** Title of the green notification; `false` when the result is shown in place instead. */
  success?: string | false;
  successDetail?: string;
}) {
  const { t: tr } = useI18n();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const target = e.currentTarget;
    setBusy(true);
    setError("");
    try {
      await run(new FormData(target));
      target.reset();
      if (success !== false) notify.success(success ?? "Saved", successDetail);
      after?.();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Request failed";
      setError(message);
      notify.error(tr("{0} failed", label), message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="cs-form" onSubmit={submit}>
      {children}
      <div className="cs-actions">
        <Button type="submit" disabled={busy} className="cs-primary">
          {tr(busy ? "Working…" : label)}
        </Button>
      </div>
      {error && (
        <p role="alert" className="cs-error">
          {tr(error)}
        </p>
      )}
    </form>
  );
}
export function Field({
  name,
  children,
}: {
  name: string;
  children: ReactNode;
}) {
  const { t: tr } = useI18n();
  return (
    <label className="cs-field">
      <span>{tr(name)}</span>
      {children}
    </label>
  );
}
export const eur = (n: string | number, locale: string) =>
  new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(
    Number(n),
  );
export const dateLabel = (v: string | null, locale: string) =>
  v
    ? new Date(v).toLocaleDateString(locale, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";
