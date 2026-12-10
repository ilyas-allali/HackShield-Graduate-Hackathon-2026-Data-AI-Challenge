import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { getI18n } from "@/i18n/server";
import { LanguageProvider } from "@/i18n/client";
export async function generateMetadata(): Promise<Metadata> {
 const { t } = await getI18n();
 return {
  title: t("ClaimShield · Motor claims"),
  description: t("Motor insurance claims and investigation workspace."),
};
}
/* Runs before the first paint so a saved (or system) dark preference
   never flashes the light theme. Keep the key in sync with ThemeToggle. */
const themeScript = `(function(){try{var t=localStorage.getItem("cs-theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}})()`;
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { locale } = await getI18n();
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <LanguageProvider initial={locale}><Toaster>{children}</Toaster></LanguageProvider>
      </body>
    </html>
  );
}
