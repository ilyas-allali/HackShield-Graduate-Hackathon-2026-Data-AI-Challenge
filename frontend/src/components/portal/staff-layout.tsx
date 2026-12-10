import { getI18n } from "@/i18n/server";
import { Brand } from "./shared";
import { StaffNavigation } from "./staff-navigation";
import { LanguageSwitch } from "@/i18n/client";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import "@/app/portal.css";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
export default async function StaffWorkspace({
  children,
  adminOnly = false,
}: {
  children: React.ReactNode;
  adminOnly?: boolean;
}) {
  const { t: tr } = await getI18n();
  const token = (await cookies()).get("claimshield_session");
  if (!token) redirect("/");
  const result = await fetch(
    (process.env.BACKEND_URL || "http://127.0.0.1:8000") + "/portal-api/me",
    {
      headers: {
        Cookie: "claimshield_session=" + encodeURIComponent(token.value),
      },
      cache: "no-store",
    },
  );
  if (!result.ok) redirect("/");
  const account = await result.json();
  if (!["admin", "investigator"].includes(account.role) || (adminOnly && account.role !== "admin")) redirect("/");
  return (
    <div className="staff-shell">
      <header className="staff-banner">
        <div>
          <Link href="/" aria-label={tr("ClaimShield dashboard")}>
            <Brand />
          </Link>
          <span className="staff-tools">
            <LanguageSwitch />
            <ThemeToggle className="ui-theme-on-dark" />
            <span className="staff-identity">
              {account.username}
              <small>
                {tr(account.role === "admin" ? "Administrator" : "Investigator")}
              </small>
            </span>
          </span>
        </div>
      </header>
      <StaffNavigation />
      <main className="staff-body">{children}</main>
    </div>
  );
}
