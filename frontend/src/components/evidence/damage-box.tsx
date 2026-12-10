"use client";
import { useI18n } from "@/i18n/client";
import type { DamageView } from "@/lib/evidence";

// Schematic of where the detector placed the damage in the photo frame.
// The photo itself is not shown: raw attachments stay behind the backend.
export function DamageBox({ damage }: { damage: DamageView }) {
  const { t: tr } = useI18n();
  const [x0, y0, x1, y1] = damage.bbox;
  const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
  return (
    <figure className="space-y-1">
      <div
        className="relative aspect-[4/3] w-48 overflow-hidden rounded border bg-muted/50"
        role="img"
        aria-label={tr("Damage region {0} at x {1}–{2}, y {3}–{4} of the photo", String(damage.label), String(pct(x0)), String(pct(x1)), String(pct(y0)), String(pct(y1)))}
      >
        <div
          className="absolute rounded-sm border-2 border-red-500 bg-red-500/15"
          style={{ left: pct(x0), top: pct(y0), width: pct(x1 - x0), height: pct(y1 - y0) }}
        />
      </div>
      <figcaption className="text-xs text-muted-foreground">{tr("Region in the photo frame ·")}{" "}{damage.label}</figcaption>
    </figure>
  );
}
