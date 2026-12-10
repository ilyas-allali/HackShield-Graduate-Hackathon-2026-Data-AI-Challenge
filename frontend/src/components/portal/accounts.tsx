"use client";
import { useI18n } from "@/i18n/client";
import { useState } from "react";
import {
  ActionForm,
  Field,
  Panel,
  Empty,
  api,
  roles,
  type Dashboard,
  type User,
} from "./shared";
import { SearchField } from "@/components/ui/search-field";
import { SelectField } from "@/components/ui/select-field";
export function Accounts({ d, reload }: { d: Dashboard; reload: () => void }) {
  const { t: tr } = useI18n();
  const admin = d.user.role === "admin",
    rows = d.accounts || [];
  const [selected, set] = useState<User | null>(null);
  const [q, setQ] = useState("");
  const shown = rows.filter((a) =>
    (a.username + " " + (a.email || "") + " " + a.role)
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  return (
    <div className="cs-split">
      <Panel title={tr(admin ? "Account directory" : "Assigned customers")}>
        {rows.length > 0 && (
          <div className="cs-searchbar">
            <SearchField
              aria-label={tr("Search accounts")}
              placeholder={tr("Search by name, email or role")}
              value={q}
              onValueChange={setQ}
              shortcut
            />
            {q && (
              <span className="cs-search-count" aria-live="polite">
                {shown.length}{" "}{tr("of")}{" "}{rows.length}
              </span>
            )}
          </div>
        )}
        {shown.map((a) => (
          <button className="cs-person" key={a.username} onClick={() => set(a)}>
            <span className="cs-avatar">
              {a.username.slice(0, 2).toUpperCase()}
            </span>
            <span>
              <strong>{a.username}</strong>
              <small>{a.email}</small>
            </span>
            <em>{tr(a.active ? roles[a.role] : "Inactive")}</em>
          </button>
        ))}
        {rows.length > 0 && !shown.length && (
          <Empty>{tr("No account matches “")}{q}”.</Empty>
        )}
        {!rows.length && (
          <Empty>{tr("Customers you create or receive by assignment appear here.")}</Empty>
        )}
      </Panel>
      <div className="cs-stack">
        <Panel title={tr("Create account")}>
          <ActionForm
            run={(f) => api("/accounts", "POST", Object.fromEntries(f))}
            label={tr("Create account")}
            success={tr("Account created")}
            successDetail={tr("The person can now sign in with the initial password.")}
            after={reload}
          >
            <Field name={tr("Username")}>
              <input
                name="username"
                required
                pattern="[a-z0-9][a-z0-9_\-]{1,47}"
                autoComplete="off"
              />
            </Field>
            <Field name={tr("Email address")}>
              <input name="email" type="email" required />
            </Field>
            <Field name={tr("Initial password")}>
              <input
                name="password"
                type="password"
                minLength={12}
                required
                autoComplete="new-password"
                placeholder={tr("At least 12 characters")}
              />
            </Field>
            <Field name={tr("Role")}>
              <SelectField
                name="role"
                options={[
                  { value: "customer", label: "Customer" },
                  ...(admin
                    ? [
                        { value: "investigator", label: "Investigator" },
                        { value: "admin", label: "Administrator" },
                      ]
                    : []),
                ]}
              />
            </Field>
          </ActionForm>
        </Panel>
        {selected && (
          <Panel title={tr(selected.username)}>
            {admin ? (
              <ActionForm
                key={selected.username}
                label={tr("Save account")}
                success={tr("Account updated")}
                after={() => {
                  set(null);
                  reload();
                }}
                run={(f) =>
                  api("/accounts/" + selected.username, "PATCH", {
                    active: f.get("active") === "on",
                    role: f.get("role"),
                    ...(f.get("role") === "customer"
                      ? { manager: f.get("manager") || null }
                      : {}),
                    ...(f.get("password")
                      ? { password: f.get("password") }
                      : {}),
                  })
                }
              >
                <Field name={tr("Role")}>
                  <SelectField
                    key={selected.username + "-role"}
                    name="role"
                    defaultValue={selected.role}
                    options={["customer", "investigator", "admin"].map((r) => ({
                      value: r,
                      label: r,
                    }))}
                  />
                </Field>
                <Field name={tr("Customer’s investigator")}>
                  <SelectField
                    key={selected.username + "-manager"}
                    name="manager"
                    defaultValue={selected.manager || ""}
                    options={[
                      { value: "", label: "Unassigned" },
                      ...rows
                        .filter((a) => a.active && a.role === "investigator")
                        .map((a) => ({ value: a.username, label: a.username })),
                    ]}
                  />
                </Field>
                <Field name={tr("Reset password")}>
                  <input
                    name="password"
                    type="password"
                    minLength={12}
                    placeholder={tr("Leave blank to keep password")}
                    autoComplete="new-password"
                  />
                </Field>
                <label>
                  <input
                    type="checkbox"
                    name="active"
                    defaultChecked={selected.active}
                  />{" "}{tr("Active account")}</label>
              </ActionForm>
            ) : (
              <p>
                {selected.email} ·{" "}
                {
                  d.claims.filter((c) => c.customer === selected.username)
                    .length
                }{" "}{tr("assigned claims")}</p>
            )}
            {selected.role === "customer" &&
              (admin || selected.manager === d.user.username) && (
                <div className="cs-policies">
                  <h4>{tr("Policies held")}</h4>
                  <p className="cs-policies-note">{tr("A customer can only file claims on these policy numbers. Separate several with commas.")}</p>
                  <ActionForm
                    key={selected.username + "-policies"}
                    label={tr("Save policies")}
                    success={tr("Policies updated")}
                    after={() => {
                      set(null);
                      reload();
                    }}
                    run={(f) =>
                      api(`/accounts/${selected.username}/policies`, "PUT", {
                        policies: String(f.get("policies") || "")
                          .split(",")
                          .map((p) => p.trim())
                          .filter(Boolean),
                      })
                    }
                  >
                    <Field name={tr("Policy numbers")}>
                      <input
                        name="policies"
                        defaultValue={(selected.policies || []).join(", ")}
                        placeholder={tr("POL-SYN-AUTO-001, POL-SYN-AUTO-002")}
                        spellCheck={false}
                      />
                    </Field>
                  </ActionForm>
                </div>
              )}
          </Panel>
        )}
      </div>
    </div>
  );
}
