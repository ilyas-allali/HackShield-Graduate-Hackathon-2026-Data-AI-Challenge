"use client";
import { useI18n } from "@/i18n/client";

import { Printer } from "lucide-react";

import { Button } from "@/components/ui/button";

export function PrintButton() {
  const { t: tr } = useI18n();
  return (
    <Button type="button" onClick={() => window.print()} className="print:hidden">
      <Printer className="size-4" aria-hidden />{" "}{tr("Print or save as PDF")}</Button>
  );
}
