"use client";
import { useI18n } from "@/i18n/client";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  CarFront,
  CheckCheck,
  ChevronRight,
  ClipboardList,
  Clock3,
  Eye,
  EyeOff,
  FilePlus2,
  FileSearch,
  FileText,
  LifeBuoy,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  UserRound,
  Files,
  Fingerprint,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  RefreshCw,
  UsersRound,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { LanguageSwitch } from "@/i18n/client";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { stagger } from "@/components/ui/stagger";
import { Button } from "@/components/ui/button";
import { Accounts } from "./accounts";
import { ProfileView } from "./profile";
import { CaseDesk, Claims, SubmitClaim, type DemoPolicy } from "./cases";
import {
  ApiError,
  api,
  Brand,
  dateLabel,
  Empty,
  Field,
  Jump,
  Panel,
  roles,
  Status,
  words,
  type Dashboard,
  type Role,
  type User,
} from "./shared";
import { SelectField } from "@/components/ui/select-field";
import { notify } from "@/components/ui/toaster";

const SIDEBAR_KEY = "cs-sidebar-collapsed";

const nav: Record<Role, [string, LucideIcon][]> = {
  admin: [
    ["Overview", LayoutDashboard],
    ["Claims", Files],
    ["Accounts", UsersRound],
    ["Analytics", BarChart3],
    ["Evaluation", FlaskConical],
    ["Audit log", Fingerprint],
  ],
  investigator: [
    ["Overview", LayoutDashboard],
    ["Claims", Files],
    ["Customers", UsersRound],
    ["Analytics", BarChart3],
  ],
  customer: [
    ["Overview", LayoutDashboard],
    ["Claims", Files],
    ["New claim", FilePlus2],
  ],
};
const pct = (n: number | null) => (n == null ? "—" : Math.round(n * 100) + "%");
function PageSkeleton({ detail }: { detail: boolean }) {
  return (
    <div className="cs-skeleton" aria-hidden>
      {detail ? (
        <>
          <i className="sk-line sk-short" />
          <i className="sk-title" />
          <i className="sk-tabs" />
          <i className="sk-block sk-tall" />
        </>
      ) : (
        <>
          <i className="sk-line sk-short" />
          <i className="sk-title" />
          <div className="sk-row">
            <i className="sk-block" />
            <i className="sk-block" />
            <i className="sk-block" />
            <i className="sk-block" />
          </div>
          <i className="sk-block sk-tall" />
        </>
      )}
    </div>
  );
}
type DemoAccount = { role: string; username: string; password: string };
function Login({ done, demos }: { done: () => void; demos: DemoAccount[] }) {
  const { t: tr } = useI18n();
  const [role, setRole] = useState(demos[0]?.role || "");
  const [identifier, setIdentifier] = useState(demos[0]?.username || "");
  const [password, setPassword] = useState(demos[0]?.password || "");
  const [show, setShow] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const user = await api<User>(
        "/login",
        "POST",
        Object.fromEntries(new FormData(e.currentTarget)),
      );
      notify.success(
        "Signed in",
        user?.username ? `Welcome back, ${user.username}.` : undefined,
      );
      done();
    } catch (err) {
      const message =
        err instanceof ApiError && err.status === 401
          ? "The username or password is incorrect."
          : (err as Error).message;
      setError(message);
      notify.error("Sign-in failed", message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="cs-login">
      <section className="cs-login-art">
        <Brand />
        <div className="cs-login-caption">
          <span className="cs-overline">
            <i />{" "}{tr("Motor insurance")}</span>
          <h1>{tr("Your claims,")}{" "}<br />{tr("in one place.")}</h1>
          <p>{tr("Submit evidence, track a claim and find your decision.")}</p>
          <ul className="cs-login-points">
            <li>
              <FileSearch size={16} />{tr("Every finding linked to its source")}</li>
            <li>
              <ShieldCheck size={16} />{tr("Fraud signals flagged for human review")}</li>
            <li>
              <FileText size={16} />{tr("Decision letter and report on demand")}</li>
          </ul>
        </div>
      </section>
      <section className="cs-login-form">
        <div className="cs-login-controls"><LanguageSwitch /><ThemeToggle /></div>
        <div className="cs-login-card">
          <span className="cs-overline">{tr("Account access")}</span>
          <h2>{tr("Welcome back.")}</h2>
          <p>{tr("Sign in to your ClaimShield workspace.")}</p>
          <form className="cs-form" onSubmit={submit}>
            {demos.length > 0 && (
              <Field name={tr("Hackathon demo access")}>
                <SelectField
                  value={role}
                  onValueChange={(next) => {
                    const account = demos.find((d) => d.role === next);
                    setRole(next);
                    setIdentifier(account?.username || "");
                    setPassword(account?.password || "");
                    setError("");
                  }}
                  options={[
                    ...demos.map((d) => ({
                      value: d.role,
                      label:
                        d.role === "admin"
                          ? "Administrator"
                          : d.role === "investigator"
                            ? "Investigator"
                            : "Customer",
                    })),
                    { value: "", label: "My own account" },
                  ]}
                />
              </Field>
            )}
            <Field name={tr("Username or email")}>
              <span className="cs-input-icon">
                <UserRound size={17} aria-hidden />
                <input
                  name="identifier"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  autoComplete="username"
                  required
                  autoFocus
                  placeholder={tr("Enter your username or email")}
                />
              </span>
            </Field>
            <Field name={tr("Password")}>
              <span className="cs-pass cs-input-icon">
                <LockKeyhole size={17} aria-hidden />
                <input
                  name="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  type={show ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  placeholder={tr("Enter your password")}
                />
                <button
                  type="button"
                  aria-label={tr(show ? "Hide password" : "Show password")}
                  onClick={() => setShow((v) => !v)}
                >
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            </Field>
            {error && (
              <p role="alert" className="cs-error">
                {tr(error)}
              </p>
            )}
            <Button
              className="cs-primary cs-login-submit"
              type="submit"
              disabled={busy}
              aria-busy={busy}
            >
              {tr(busy ? "Signing in…" : "Sign in")}
              {busy ? (
                <LoaderCircle size={17} className="cs-spin" />
              ) : (
                <ArrowRight size={17} className="cs-login-arrow" />
              )}
            </Button>
          </form>
          <div className="cs-login-help">
            <LifeBuoy size={15} aria-hidden />{tr("Need access? Contact your investigator or administrator.")}</div>
        </div>
      </section>
    </main>
  );
}
function Stat({
  name,
  value,
  icon: Icon,
  tone,
}: {
  name: string;
  value: string | number;
  icon: LucideIcon;
  tone: string;
}) {
  const { t: tr } = useI18n();
  return (
    <div className="cs-stat">
      <span className={"cs-ico " + tone}>
        <Icon size={18} />
      </span>
      <strong>{value}</strong>
      <small>{tr(name)}</small>
    </div>
  );
}
function Stats({ d }: { d: Dashboard }) {
  const m = d.analytics;
  return (
    <div className="cs-stats">
      <Stat
        name={
          d.user.role === "investigator" ? "Assigned claims" : "Total claims"
        }
        value={d.claims.length}
        icon={Files}
        tone="blue"
      />
      <Stat
        name={m ? "Open reviews" : "Documents needed"}
        value={
          m
            ? Object.values(m.review_workload).reduce((a, b) => a + b, 0)
            : d.claims.filter((c) => c.status === "missing").length
        }
        icon={ClipboardList}
        tone="amber"
      />
      <Stat
        name={m ? "Auto-processing rate" : "Approved claims"}
        value={
          m
            ? pct(m.route_rates.automatic)
            : d.claims.filter((c) => c.status === "covered").length
        }
        icon={CheckCheck}
        tone="green"
      />
      <Stat
        name={m ? "Mean processing time" : "In progress"}
        value={
          m
            ? m.average_processing_ms == null
              ? "—"
              : (m.average_processing_ms / 1000).toFixed(1) + " s"
            : d.claims.filter((c) =>
                ["queued", "running", "investigation"].includes(c.status),
              ).length
        }
        icon={Clock3}
        tone="purple"
      />
    </div>
  );
}
function Analytics({ d }: { d: Dashboard }) {
  const { t: tr, locale } = useI18n();
  const m = d.analytics!;
  const series = Object.entries(m.daily_first_completions).sort().slice(-14);
  const peak = Math.max(1, ...series.map((v) => v[1]));
  const usages = Object.entries(m.model_usage).flatMap(([agent, models]) =>
    Object.entries(models).flatMap(([model, ops]) =>
      Object.entries(ops).map(([op, u]) => ({ agent, model, op, ...u })),
    ),
  );
  return (
    <div className="cs-stack">
      <Stats d={d} />
      <div className="cs-split">
        <Panel title={tr("Daily claim completions")}>
          {series.length ? (
            <div className="cs-bars">
              {series.map(([day, n]) => (
                <div key={day}>
                  <b>{n}</b>
                  <i style={{ height: (100 * n) / peak + "px" }} />
                  <small>{day.slice(5)}</small>
                </div>
              ))}
            </div>
          ) : (
            <Empty>{tr("Completed claims will populate this chart.")}</Empty>
          )}
        </Panel>
        <Panel title={tr("Review workload")}>
          {Object.entries(m.review_workload).length ? (
            Object.entries(m.review_workload).map(([k, n]) => (
              <div className="cs-row" key={k}>
                {tr(words(k))}{" "}{tr("priority")}{" "}<strong>{n}</strong>
              </div>
            ))
          ) : (
            <Empty>{tr("No outstanding reviews.")}</Empty>
          )}
          {d.user.role === "admin" &&
            d.accounts
              ?.filter((a) => a.role === "investigator")
              .map((a) => (
                <div className="cs-row" key={a.username}>
                  {a.username}
                  <strong>
                    {
                      d.claims.filter((c) => c.investigator === a.username)
                        .length
                    }{" "}{tr("assigned")}</strong>
                </div>
              ))}
        </Panel>
      </div>
      <Panel title={tr("Decision distribution")}>
        {Object.entries(m.decision_distribution).map(([k, n]) => (
          <div className="cs-row" key={k}>
            {tr(words(k))}
            <b>{n}</b>
          </div>
        ))}
        {!m.processed_claims && <Empty>{tr("Awaiting the first decision.")}</Empty>}
      </Panel>
      <Panel
        title={tr("Model usage")}
        side={
          <Link className="cs-link" href="/analytics">{tr("Detailed analytics ↗")}</Link>
        }
      >
        <div className="cs-row">
          <span>
            <Wallet size={15} />{" "}{tr("Estimated processing cost")}</span>
          <strong>
            {tr(m.estimated_processing_usd == null
              ? "Unknown"
              : new Intl.NumberFormat(locale, {
                  style: "currency",
                  currency: "USD",
                  maximumFractionDigits: 6,
                }).format(Number(m.estimated_processing_usd)))}
          </strong>
        </div>
        <div className="cs-row">{tr("p95 processing latency")}<strong>
            {tr(m.p95_processing_ms == null
              ? "—"
              : (m.p95_processing_ms / 1000).toFixed(2) + " s")}
          </strong>
        </div>
        {usages.length > 0 && (
          <div className="cs-tablewrap">
            <table>
              <thead>
                <tr>
                  {[
                    "Agent / model",
                    "Operation",
                    "Calls",
                    "Input tokens¹",
                    "Output tokens¹",
                    "Failures",
                  ].map((h) => (
                    <th key={h}>{tr(h)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {usages.map((u) => (
                  <tr key={u.agent + u.model + u.op}>
                    <td>
                      {u.model}
                      <small>{u.agent}</small>
                    </td>
                    <td>{u.op}</td>
                    <td>{u.invocations}</td>
                    <td>{u.input_tokens_reported}</td>
                    <td>{u.output_tokens_reported}</td>
                    <td>{u.failures}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <small>{tr("¹ Totals reported by the provider.")}</small>
          </div>
        )}
      </Panel>
    </div>
  );
}
type Evaluation = {
  mode: string;
  cases: number;
  abstained: number;
  f1: number;
  precision: number;
  recall: number;
  p95: number;
  accuracy: number;
};
function EvaluationView() {
  const { t: tr } = useI18n();
  const [rows, set] = useState<Evaluation[] | null>(null),
    [error, fail] = useState("");
  useEffect(() => {
    api<Evaluation[]>("/evaluation")
      .then(set)
      .catch((e) => fail(e.message));
  }, []);
  return (
    <Panel title={tr("Provider availability study")}>
      <p>{tr("Recorded Phase 6 synthetic benchmark. Both runs use the same held-out scenarios.")}</p>
      {rows?.length ? (
        <div className="cs-tablewrap">
          <table>
            <thead>
              <tr>
                {[
                  "Provider mode",
                  "Cases",
                  "Abstentions",
                  "Precision",
                  "Recall",
                  "F1",
                  "Decision accuracy",
                ].map((x) => (
                  <th key={x}>{tr(x)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.mode}>
                  <td>
                    {tr(r.mode === "provider"
                      ? "Gemini enabled"
                      : "Offline fallback")}
                  </td>
                  <td>{r.cases}</td>
                  <td>{r.abstained}</td>
                  <td>{pct(r.precision)}</td>
                  <td>{pct(r.recall)}</td>
                  <td>{r.f1.toFixed(3)}</td>
                  <td>{pct(r.accuracy)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>
          {tr(error || (!rows ? "Loading results…" : "No benchmark published."))}
        </Empty>
      )}
    </Panel>
  );
}
function Overview({ d, go }: { d: Dashboard; go: (s: string) => void }) {
  const { t: tr } = useI18n();
  const role = d.user.role,
    action =
      role === "customer"
        ? "New claim"
        : role === "admin"
          ? "Accounts"
          : "Claims";
  const recent = [...d.claims]
    .sort((a, b) => (b.created || "").localeCompare(a.created || ""))
    .slice(0, 5);
  return (
    <div className="cs-stack">
      <div className="cs-hero">
        <div>
          <span className="cs-overline">
            <i />{" "}{tr("Motor insurance")}</span>
          <h2>
            {tr(role === "customer"
              ? "Your motor claims"
              : role === "admin"
                ? "Operations overview"
                : "Investigation desk")}
          </h2>
          <p>
            {tr(role === "customer"
              ? "Report an incident and follow its progress."
              : role === "admin"
                ? "Manage access, assignments and claim performance."
                : "Review assigned claims and the evidence behind each decision.")}
          </p>
          <button onClick={() => go(action)}>
            {tr(role === "admin"
              ? "Manage accounts"
              : role === "investigator"
                ? "Open claim register"
                : "Submit a claim")}
            <ArrowUpRight size={15} />
          </button>
        </div>
      </div>
      <Stats d={d} />
      <div className="cs-split">
        <Panel
          title={tr("Recent claims")}
          side={<Jump onClick={() => go("Claims")}>{tr("View all")}</Jump>}
        >
          {recent.length ? (
            recent.map((c) => (
              <button
                className="cs-person"
                key={c.id}
                onClick={() => go("case/" + c.id)}
              >
                <span className="cs-ico blue">
                  <CarFront size={17} />
                </span>
                <span>
                  <strong>{tr(c.title)}</strong>
                  <small>{c.id}</small>
                </span>
                <Status value={c.status} />
              </button>
            ))
          ) : (
            <Empty>{tr("Your claim register is empty.")}</Empty>
          )}
        </Panel>
        <Panel title={tr(role === "admin" ? "Management tools" : "Quick access")}>
          {role === "admin" && (
            <Link className="cs-tool" href="/intake">
              <FilePlus2 size={18} />
              <strong>{tr("New claim intake")}</strong>
              <ChevronRight size={16} />
            </Link>
          )}
          {role !== "customer" && (
            <Link className="cs-tool" href="/review-queue">
              <ClipboardList size={18} />
              <strong>{tr("Review queue")}</strong>
              <ChevronRight size={16} />
            </Link>
          )}
          {nav[role].slice(1, 4).map(([name, Icon]) => (
            <button key={name} className="cs-tool" onClick={() => go(name)}>
              <Icon size={18} />
              <strong>{tr(name)}</strong>
              <ChevronRight size={16} />
            </button>
          ))}
        </Panel>
      </div>
    </div>
  );
}
function subscribeToView(notify: () => void) {
  window.addEventListener("hashchange", notify);
  window.addEventListener("popstate", notify);
  return () => {
    window.removeEventListener("hashchange", notify);
    window.removeEventListener("popstate", notify);
  };
}
function currentView() {
  try {
    return decodeURIComponent(window.location.hash.slice(1)) || "Overview";
  } catch {
    return "Overview";
  }
}
export function Workspace({
  demos = [],
  demoPolicies = [],
}: {
  demos?: DemoAccount[];
  demoPolicies?: DemoPolicy[];
}) {
  const { t: tr, locale } = useI18n();
  const view = useSyncExternalStore(
    subscribeToView,
    currentView,
    () => "Overview",
  );
  const [d, set] = useState<Dashboard | null>(null),
    [loading, load] = useState(true),
    [error, fail] = useState(""),
    [drawer, setDrawer] = useState(false),
    // A per-browser preference. The server only renders the loading screen, which has no
    // sidebar, so reading it on the first client render cannot cause a hydration mismatch.
    [refreshing, setRefreshing] = useState(false),
    [collapsed, setCollapsed] = useState(
      () =>
        typeof window !== "undefined" &&
        localStorage.getItem(SIDEBAR_KEY) === "1",
    );
  function toggleSidebar() {
    localStorage.setItem(SIDEBAR_KEY, collapsed ? "0" : "1");
    setCollapsed(!collapsed);
  }
  const signedIn = useRef(false);
  useEffect(() => {
    signedIn.current = d !== null;
  }, [d]);
  function refresh() {
    return api<Dashboard>("/dashboard")
      .then(
        (value) => {
          set(value);
          fail("");
          return true;
        },
        (e: Error) => {
          if (e instanceof ApiError && e.status === 401) {
            set(null);
            fail("");
          } else fail(e.message);
          return false;
        },
      )
      .finally(() => load(false));
  }
  useEffect(() => {
    void refresh();
    const expired = () => {
      // Only a session that was open can expire; a first visit is simply signed out.
      if (signedIn.current)
        notify.error("Session expired", "Sign in again to continue.");
      set(null);
    };
    window.addEventListener("portal-expired", expired);
    return () => window.removeEventListener("portal-expired", expired);
  }, []);
  const go = (s: string) => {
    window.history.pushState(null, "", "#" + encodeURIComponent(s));
    window.dispatchEvent(new Event("hashchange"));
    setDrawer(false);
  };
  if (loading)
    return (
      <main className="cs-loading">
        <Brand />
        <p role="status">{tr("Opening workspace…")}</p>
      </main>
    );
  if (!d && error)
    return (
      <main className="cs-loading">
        <Brand />
        <p role="alert">{tr(error)}</p>
        <button onClick={refresh}>{tr("Retry connection")}</button>
      </main>
    );
  if (!d)
    return (
      <Login
        demos={demos}
        done={() => {
          go("Overview");
          void refresh();
        }}
      />
    );
  const role = d.user.role,
    links = nav[role],
    active = view.startsWith("case/")
      ? "Claims"
      : view === "Profile" || links.some((v) => v[0] === view)
        ? view
        : "Overview";
  async function signOut() {
    try {
      await api("/logout", "POST");
      set(null);
      go("Overview");
      notify.success("Signed out", "See you soon.");
    } catch (e) {
      fail((e as Error).message);
      notify.error("Sign-out failed", (e as Error).message);
    }
  }
  return (
    <div className={"cs-app" + (collapsed ? " cs-collapsed" : "")}>
      <a
        className="cs-skip"
        href="#workspace-main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("workspace-main")?.focus();
        }}
      >{tr("Skip to content")}</a>
      {drawer && (
        <button
          className="cs-scrim"
          aria-label={tr("Close navigation")}
          onClick={() => setDrawer(false)}
        />
      )}
      <aside
        id="workspace-sidebar"
        className={"cs-sidebar " + (drawer ? "cs-open" : "")}
      >
        <div className="cs-sidebar-head">
          <Brand />
          <button
            className="cs-collapse"
            onClick={toggleSidebar}
            aria-controls="workspace-sidebar"
            aria-expanded={!collapsed}
            aria-label={tr(collapsed ? "Expand sidebar" : "Collapse sidebar")}
            data-tip={collapsed ? "Expand sidebar" : undefined}
          >
            <PanelLeftClose size={18} className="cs-toggle-icon" />
          </button>
        </div>
        <button
          className="cs-close"
          onClick={() => setDrawer(false)}
          aria-label={tr("Close menu")}
        >
          <X />
        </button>
        <div className="cs-worklabel">
          <span className="cs-overline">{tr("Workspace")}</span>
          <b>{tr(`${roles[role]} portal`)}</b>
        </div>
        <nav aria-label={tr("Workspace")}>
          {links.map(([name, Icon]) => (
            <button
              key={name}
              className={name === active ? "selected" : ""}
              aria-current={name === active ? "page" : undefined}
              onClick={() => go(name)}
              data-tip={tr(name)}
            >
              <Icon size={18} />
              <span className="cs-nav-label">{tr(name)}</span>
            </button>
          ))}
        </nav>
        <div className="cs-profile">
          <button
            className={
              "cs-profile-link" + (view === "Profile" ? " selected" : "")
            }
            onClick={() => {
              go("Profile");
              setDrawer(false);
            }}
            aria-current={view === "Profile" ? "page" : undefined}
            aria-label={tr("Open your profile")}
            data-tip={tr("Profile")}
          >
            <span className="cs-avatar">
              {d.user.username.slice(0, 2).toUpperCase()}
            </span>
            <span className="cs-profile-name">
              <b>{d.user.username}</b>
              <small>{tr(role === "admin" ? "Administrator" : role)}</small>
            </span>
          </button>
          <button
            className="cs-signout"
            aria-label={tr("Sign out")}
            data-tip={tr("Sign out")}
            onClick={signOut}
          >
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      <div className="cs-content">
        <header className="cs-top">
          <button
            className="cs-mobile"
            onClick={() => setDrawer(true)}
            aria-label={tr("Open menu")}
          >
            <Menu />
          </button>
          <span>
            <button
              className="cs-crumb-toggle"
              onClick={toggleSidebar}
              aria-controls="workspace-sidebar"
              aria-expanded={!collapsed}
              aria-label={tr(collapsed ? "Expand sidebar" : "Collapse sidebar")}
              title={tr(collapsed ? "Expand sidebar" : "Collapse sidebar")}
            >
              <PanelLeftClose size={16} className="cs-toggle-icon" />
            </button>
            {tr(roles[role])}
            <ChevronRight size={13} />
            <b>{tr(active)}</b>
          </span>
          <span>
            <CalendarDays size={15} />
            {dateLabel(new Date().toISOString(), locale)}
            <LanguageSwitch />
            <ThemeToggle />
          </span>
        </header>
        {/* Re-keyed on every view change: the bar runs and a skeleton shows
            briefly, then the new page rises in. CSS only, no extra state. */}
        <div key={"bar-" + view} className="cs-progress" aria-hidden />
        <main tabIndex={-1} id="workspace-main" className="cs-main">
          {error && (
            <p role="alert" className="cs-error">
              {tr(error)}
            </p>
          )}
          <div key={view} className="cs-view" ref={stagger}>
            <PageSkeleton detail={view.startsWith("case/")} />
            <div className="cs-view-body">
              {!view.startsWith("case/") && (
                <div className="cs-pagehead">
                  <div>
                    <small className="cs-overline">{tr("ClaimShield /")}{" "}{tr(roles[role])}
                    </small>
                    <h1>{tr(active === "Overview" ? "Dashboard" : active)}</h1>
                  </div>
                  <button
                    className="cs-refresh"
                    disabled={refreshing}
                    aria-busy={refreshing}
                    onClick={async () => {
                      setRefreshing(true);
                      // Keep the spinner up for a moment even when the answer is instant,
                      // so the click visibly did something.
                      const [ok] = await Promise.all([
                        refresh(),
                        new Promise((r) => setTimeout(r, 700)),
                      ]);
                      setRefreshing(false);
                      if (ok)
                        notify.success(
                          "Up to date",
                          "The latest data is shown.",
                        );
                      else
                        notify.error(
                          "Refresh failed",
                          "Try again in a moment.",
                        );
                    }}
                  >
                    <RefreshCw size={15} className="cs-refresh-icon" />
                    {tr(refreshing ? "Refreshing…" : "Refresh")}
                  </button>
                </div>
              )}
              {view.startsWith("case/") ? (
                <CaseDesk
                  key={view}
                  id={view.slice(5)}
                  d={d}
                  back={() => go("Claims")}
                  reload={refresh}
                />
              ) : active === "Overview" ? (
                <Overview d={d} go={go} />
              ) : active === "Claims" ? (
                <Claims rows={d.claims} open={(id) => go("case/" + id)} />
              ) : active === "New claim" ? (
                <SubmitClaim
                  demoPolicies={demoPolicies}
                  policies={d.user.policies}
                  onDone={(id) => {
                    void refresh();
                    go("case/" + id);
                  }}
                />
              ) : active === "Profile" ? (
            <ProfileView d={d} signOut={signOut} />
          ) : active === "Analytics" ? (
                <Analytics d={d} />
              ) : active === "Evaluation" ? (
                <EvaluationView />
              ) : active === "Audit log" ? (
                <Panel title={tr("Recent account and claim activity")}>
                  {d.audit?.map((r, i) => (
                    <div className="cs-row" key={i}>
                      <span>
                        <Activity size={15} />
                        {tr(words(r.action))}
                        <small>
                          {r.actor} · {r.subject}
                        </small>
                      </span>
                      <time>{new Date(r.at).toLocaleString(locale)}</time>
                    </div>
                  ))}
                </Panel>
              ) : (
                <Accounts d={d} reload={refresh} />
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
