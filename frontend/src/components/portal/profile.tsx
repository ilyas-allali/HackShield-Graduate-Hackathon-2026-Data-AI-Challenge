"use client";
import { useI18n } from "@/i18n/client";
import { useEffect, useState } from "react";
import {
  AtSign,
  BadgeCheck,
  Clock3,
  Files,
  FileText,
  KeyRound,
  LogOut,
  ShieldCheck,
  UserRound,
  UserRoundCheck,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import {
  ActionForm,
  Field,
  Panel,
  api,
  dateLabel,
  roles,
  words,
  type Dashboard,
  type User,
} from "./shared";

type Profile = User & {
  session_expires: string | null;
  password_change: boolean;
};

const ROLE_NAME = {
  admin: "Administrator",
  investigator: "Investigator",
  customer: "Customer",
} as const;

const ROLE_NOTE = {
  admin: "Manages accounts, assignments and every claim in the workspace.",
  investigator:
    "Reviews assigned claims and the evidence behind each decision, and looks after their customers.",
  customer: "Submits claims and evidence, and follows each decision.",
} as const;

const OPEN = new Set(["queued", "running", "investigation", "missing", "failed"]);

function timeLabel(v: string | null, locale: string) {
  if (!v) return "Not available";
  return new Date(v).toLocaleString(locale, {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Row({
  icon: Icon,
  name,
  children,
}: {
  icon: LucideIcon;
  name: string;
  children: React.ReactNode;
}) {
  const { t: tr } = useI18n();
  return (
    <div className="cs-profile-row">
      <span className="cs-profile-row-icon">
        <Icon size={16} />
      </span>
      <span className="cs-profile-row-name">{tr(name)}</span>
      <span className="cs-profile-row-value">{children}</span>
    </div>
  );
}

export function ProfileView({
  d,
  signOut,
}: {
  d: Dashboard;
  signOut: () => void;
}) {
  const { t: tr, locale } = useI18n();
  const user = d.user;
  // Starts from the dashboard's copy; the profile call adds the session end
  // and whether this account may change its own password.
  const [info, setInfo] = useState<Profile | null>(null);
  useEffect(() => {
    let live = true;
    api<Profile>("/me/profile")
      .then((p) => live && setInfo(p))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const open = d.claims.filter((c) => OPEN.has(c.status)).length;
  const customers = (d.accounts || []).filter((a) => a.role === "customer").length;
  const mine = (d.audit || []).filter((a) => a.actor === user.username).slice(0, 5);
  const stats: [LucideIcon, number, string][] = [
    [Files, d.claims.length, user.role === "customer" ? "Your claims" : "Claims in view"],
    [Clock3, open, "Still open"],
    [BadgeCheck, d.claims.length - open, "Decided"],
  ];
  if (user.role !== "customer")
    stats.push([UsersRound, customers, user.role === "admin" ? "Customers" : "Your customers"]);

  return (
    <div className="cs-profile-page">
      <section className="cs-profile-hero">
        <span className="cs-profile-avatar" aria-hidden>
          {user.username.slice(0, 2).toUpperCase()}
        </span>
        <div className="cs-profile-id">
          <span className="cs-overline">
            <i /> {tr(roles[user.role])}{" "}{tr("workspace")}</span>
          <h2>{user.username}</h2>
          <p>
            <AtSign size={15} /> {user.email}
          </p>
          <div className="cs-profile-tags">
            <span className="cs-profile-tag">
              <ShieldCheck size={14} /> {ROLE_NAME[user.role]}
            </span>
            <span className={"cs-profile-tag " + (user.active ? "is-on" : "is-off")}>
              <i /> {tr(user.active ? "Active" : "Inactive")}
            </span>
          </div>
        </div>
        <button className="cs-profile-signout" onClick={signOut}>
          <LogOut size={16} />{" "}{tr("Sign out")}</button>
      </section>

      <div className="cs-profile-stats">
        {stats.map(([Icon, value, name]) => (
          <div className="cs-profile-stat" key={name}>
            <Icon size={18} />
            <strong>{value}</strong>
            <span>{tr(name)}</span>
          </div>
        ))}
      </div>

      <div className="cs-split">
        <Panel title={tr("Account details")}>
          <Row icon={UserRound} name="Username">
            {user.username}
          </Row>
          <Row icon={AtSign} name="Email">
            {user.email}
          </Row>
          <Row icon={ShieldCheck} name="Role">
            <b>{ROLE_NAME[user.role]}</b>
            <small>{ROLE_NOTE[user.role]}</small>
          </Row>
          {user.role === "customer" && (
            <Row icon={UserRoundCheck} name="Your investigator">
              {tr(user.manager || "Not assigned yet")}
            </Row>
          )}
          {user.role === "customer" && (
            <Row icon={FileText} name="Your policies">
              {tr(user.policies?.length ? user.policies.join(", ") : "None linked yet")}
              <small>{tr("You can file claims on these policy numbers only.")}</small>
            </Row>
          )}
          <Row icon={Clock3} name="Session ends">
            {tr(info ? timeLabel(info.session_expires, locale) : "…")}
            <small>{tr("Sessions last 8 hours, then you sign in again.")}</small>
          </Row>
          {mine.length > 0 && (
            <div className="cs-profile-activity">
              <h4>{tr("Your recent activity")}</h4>
              {mine.map((a, i) => (
                <div key={i}>
                  <span>{tr(words(a.action))}</span>
                  <small>
                    {a.subject} · {dateLabel(a.at, locale)}
                  </small>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel title={tr("Security")}>
          <p className="cs-profile-note">
            <KeyRound size={16} />{tr("Changing your password signs out your other browsers. This one stays signed in.")}</p>
          {info && !info.password_change ? (
            <p className="cs-profile-locked">{tr("This is a shared demo account: its password stays the one the sign-in page fills in, so other judges can still use it.")}</p>
          ) : (
            <ActionForm
              label={tr("Change password")}
              success={tr("Password changed")}
              successDetail={tr("Other browsers were signed out.")}
              run={(form) => {
                const next = String(form.get("new_password") || "");
                if (next !== form.get("confirm"))
                  return Promise.reject(new Error("The new passwords do not match."));
                return api("/me/password", "POST", {
                  current_password: form.get("current_password"),
                  new_password: next,
                });
              }}
            >
              <Field name={tr("Current password")}>
                <input
                  name="current_password"
                  type="password"
                  autoComplete="current-password"
                  required
                />
              </Field>
              <Field name={tr("New password (12 characters or more)")}>
                <input
                  name="new_password"
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  required
                />
              </Field>
              <Field name={tr("Repeat the new password")}>
                <input
                  name="confirm"
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  required
                />
              </Field>
            </ActionForm>
          )}
        </Panel>
      </div>
    </div>
  );
}
