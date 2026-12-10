"use client";
import { useI18n } from "@/i18n/client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, ClipboardList, LayoutDashboard } from "lucide-react";

export function StaffNavigation() {
  const { t: tr } = useI18n();
  const path = usePathname();
  return (
    <nav aria-label={tr("Staff navigation")} className="staff-nav">
      {[
        { href: "/", label: "Dashboard", Icon: LayoutDashboard },
        { href: "/review-queue", label: "Review queue", Icon: ClipboardList },
        { href: "/analytics", label: "Operations analytics", Icon: BarChart3 },
      ].map(({ href, label, Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={
            path === href ||
            (href === "/review-queue" && path.startsWith("/claims/"))
              ? "page"
              : undefined
          }
        >
          <Icon size={16} />
          {tr(label)}
        </Link>
      ))}
    </nav>
  );
}
