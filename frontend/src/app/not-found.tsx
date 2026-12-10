import Link from "next/link";
import { LanguageSwitch } from "@/i18n/client";
import { getI18n } from "@/i18n/server";

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <main className="mx-auto max-w-xl space-y-6 px-6 py-12">
      <LanguageSwitch />
      <h1 className="text-3xl font-semibold">{t("Page not found")}</h1>
      <Link className="underline" href="/">{t("Return to dashboard")}</Link>
    </main>
  );
}
