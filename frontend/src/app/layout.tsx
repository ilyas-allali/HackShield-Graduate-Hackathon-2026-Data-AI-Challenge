import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
export const metadata: Metadata = {
  title: "ClaimShield · Motor claims",
  description: "Motor insurance claims and investigation workspace.",
};
/* Runs before the first paint so a saved (or system) dark preference
   never flashes the light theme. Keep the key in sync with ThemeToggle. */
const themeScript = `(function(){try{var t=localStorage.getItem("cs-theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}})()`;
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <Toaster>{children}</Toaster>
      </body>
    </html>
  );
}
