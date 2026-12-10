"use client";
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
      <Panel title={admin ? "Account directory" : "Assigned customers"}>
        {rows.length > 0 && (
          <div className="cs-searchbar">
            <SearchField
              aria-label="Search accounts"
              placeholder="Search by name, email or role"
              value={q}
              onValueChange={setQ}
              shortcut
            />
            {q && (
              <span className="cs-search-count" aria-live="polite">
                {shown.length} of {rows.length}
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
            <em>{a.active ? roles[a.role] : "Inactive"}</em>
          </button>
        ))}
        {rows.length > 0 && !shown.length && (
          <Empty>No account matches “{q}”.</Empty>
        )}
        {!rows.length && (
          <Empty>
            Customers you create or receive by assignment appear here.
          </Empty>
        )}
      </Panel>
      <div className="cs-stack">
        <Panel title="Create account">
          <ActionForm
            run={(f) => api("/accounts", "POST", Object.fromEntries(f))}
            label="Create account"
            success="Account created"
            successDetail="The person can now sign in with the initial password."
            after={reload}
          >
            <Field name="Username">
              <input
                name="username"
                required
                pattern="[a-z0-9][a-z0-9_\-]{1,47}"
                autoComplete="off"
              />
            </Field>
            <Field name="Email address">
              <input name="email" type="email" required />
            </Field>
            <Field name="Initial password">
              <input
                name="password"
                type="password"
                minLength={12}
                required
                autoComplete="new-password"
                placeholder="At least 12 characters"
              />
            </Field>
            <Field name="Role">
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
          <Panel title={selected.username}>
            {admin ? (
              <ActionForm
                key={selected.username}
                label="Save account"
                success="Account updated"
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
                <Field name="Role">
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
                <Field name="Customer’s investigator">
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
                <Field name="Reset password">
                  <input
                    name="password"
                    type="password"
                    minLength={12}
                    placeholder="Leave blank to keep password"
                    autoComplete="new-password"
                  />
                </Field>
                <label>
                  <input
                    type="checkbox"
                    name="active"
                    defaultChecked={selected.active}
                  />{" "}
                  Active account
                </label>
              </ActionForm>
            ) : (
              <p>
                {selected.email} ·{" "}
                {
                  d.claims.filter((c) => c.customer === selected.username)
                    .length
                }{" "}
                assigned claims
              </p>
            )}
            {selected.role === "customer" &&
              (admin || selected.manager === d.user.username) && (
                <div className="cs-policies">
                  <h4>Policies held</h4>
                  <p className="cs-policies-note">
                    A customer can only file claims on these policy numbers.
                    Separate several with commas.
                  </p>
                  <ActionForm
                    key={selected.username + "-policies"}
                    label="Save policies"
                    success="Policies updated"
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
                    <Field name="Policy numbers">
                      <input
                        name="policies"
                        defaultValue={(selected.policies || []).join(", ")}
                        placeholder="POL-SYN-AUTO-001, POL-SYN-AUTO-002"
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
