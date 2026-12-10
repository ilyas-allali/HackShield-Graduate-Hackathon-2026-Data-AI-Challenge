"use client";
import { useI18n } from "@/i18n/client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { X } from "lucide-react";

import { submitIntake, type IntakeState } from "@/app/intake/actions";
import { VoiceRecorder } from "@/components/intake/voice-recorder";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ACCEPT_ATTRIBUTE, ACCEPTED_MEDIA, INCIDENT_TYPES, checkFiles, formatBytes, mediaOf } from "@/lib/intake";
import { DateField } from "@/components/ui/date-field";
import { SelectField } from "@/components/ui/select-field";

const INITIAL: IntakeState = { status: "idle", message: "" };
const SOURCE_LABEL = { pdf: "Document", image: "Photo", audio: "Recording" } as const;

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  const { t: tr } = useI18n();
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-sm font-medium">
        {tr(label)}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {tr(error)}
        </p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{tr(hint)}</p>
      )}
    </div>
  );
}

export function IntakeForm({ readOnly, today }: { readOnly: boolean; today: string }) {
  const { t: tr } = useI18n();
  const [state, formAction, pending] = useActionState(submitIntake, INITIAL);
  const [files, setFiles] = useState<File[]>([]);
  const [recording, setRecording] = useState<File | null>(null);
  const disabled = readOnly || pending;
  const all = recording ? [...files, recording] : files;
  const fileErrors = checkFiles(all);
  const err = state.fieldErrors ?? {};

  function addFiles(list: FileList | null) {
    if (!list) return;
    const added = [...list].filter((f) => !files.some((g) => g.name === f.name && g.size === f.size));
    setFiles([...files, ...added]);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        // Files are held in state (so they can be listed and removed) and appended here.
        const data = new FormData(e.currentTarget);
        data.delete("files");
        for (const file of all) data.append("files", file, file.name);
        startTransition(() => formAction(data));
      }}
      className="grid gap-6 lg:grid-cols-[1fr_360px]"
    >
      <Card>
        <CardHeader>
          <CardTitle>{tr("Incident")}</CardTitle>
          <CardDescription>{tr("What the policyholder declares. The description is kept in its original language.")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field id="policy_id" label={tr("Policy number")} error={err.policy_id}>
            <Input id="policy_id" name="policy_id" required placeholder={tr("POL-SYN-AUTO-001")} disabled={disabled} aria-invalid={!!err.policy_id} />
          </Field>
          <Field id="incident_date" label={tr("Incident date")} error={err.incident_date}>
            <DateField id="incident_date" name="incident_date" required max={today} disabled={disabled} aria-invalid={!!err.incident_date} />
          </Field>
          <Field id="incident_type" label={tr("Incident type")} error={err.incident_type}>
            <SelectField
              id="incident_type"
              name="incident_type"
              required
              defaultValue="collision"
              disabled={disabled}
              options={INCIDENT_TYPES.map((t) => ({ value: t.value, label: t.label }))}
            />
          </Field>
          <Field id="estimated_amount_eur" label={tr("Estimated amount (EUR)")} hint={tr("Optional. The repair estimate is checked against it.")} error={err.estimated_amount_eur}>
            <Input id="estimated_amount_eur" name="estimated_amount_eur" type="number" min={0} step="0.01" disabled={disabled} />
          </Field>
          <div className="sm:col-span-2">
            <Field id="incident_description" label={tr("Description")} error={err.incident_description}>
              <textarea
                id="incident_description"
                name="incident_description"
                required
                maxLength={1500}
                rows={4}
                dir="auto"
                disabled={disabled}
                placeholder={tr("Lateral impact while parking.")}
                className="w-full rounded-md border bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              />
            </Field>
          </div>
          <Field id="incident_location" label={tr("Location")} hint={tr("Optional.")} error={err.incident_location}>
            <Input id="incident_location" name="incident_location" maxLength={200} dir="auto" disabled={disabled} />
          </Field>
          <Field id="claim_id" label={tr("Claim ID")} hint={tr("Optional. Generated when left empty.")} error={err.claim_id}>
            <Input id="claim_id" name="claim_id" pattern="[A-Za-z0-9_-]{1,128}" disabled={disabled} />
          </Field>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>{tr("Evidence")}</CardTitle>
            <CardDescription>{tr("Photos (JPEG, PNG, WebP), a repair estimate (PDF or text) and recordings. 8 MB per file.")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input
              type="file"
              name="files"
              multiple
              accept={ACCEPT_ATTRIBUTE}
              disabled={disabled}
              onChange={(e) => {
                addFiles(e.currentTarget.files);
                e.currentTarget.value = "";
              }}
              aria-label={tr("Add files")}
            />
            {files.length > 0 && (
              <ul className="space-y-1 text-sm">
                {files.map((f) => (
                  <li key={`${f.name}-${f.size}`} className="flex items-center justify-between gap-2 rounded border px-2 py-1">
                    <span className="min-w-0 truncate">
                      <span className="text-xs text-muted-foreground">{tr(SOURCE_LABEL[ACCEPTED_MEDIA[mediaOf(f)]] ?? "Unsupported")} · </span>
                      {f.name}
                    </span>
                    <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                      {formatBytes(f.size)}
                      <button
                        type="button"
                        onClick={() => setFiles(files.filter((g) => g !== f))}
                        className="rounded p-0.5 hover:bg-muted"
                        aria-label={tr("Remove {0}", String(f.name))}
                        disabled={disabled}
                      >
                        <X className="size-3.5" />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <VoiceRecorder onChange={setRecording} disabled={disabled} />
            {fileErrors.length > 0 && (
              <ul className="space-y-0.5 text-xs text-destructive" role="alert">
                {fileErrors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {readOnly && (
          <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">{tr("Mock mode is read-only. Connect a backend to submit claims.")}</p>
        )}
        {state.status === "error" && (
          <div role="alert" className="space-y-1 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            <p>{tr(state.message)}</p>
            {state.claimId && (
              <Link className="underline" href={`/claims/${encodeURIComponent(state.claimId)}`}>{tr("Open claim")}{" "}{state.claimId}
              </Link>
            )}
          </div>
        )}
        <Button type="submit" className="w-full" disabled={disabled || fileErrors.length > 0}>
          {tr(pending ? "Submitting and starting processing…" : "Submit claim")}
        </Button>
        <p className="text-xs text-muted-foreground">{tr("Synthetic data only. Files are validated again by the backend and treated as untrusted content.")}</p>
      </div>
    </form>
  );
}
