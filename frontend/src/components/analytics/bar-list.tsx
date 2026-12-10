import { getI18n } from "@/i18n/server";
import { type Bar } from "@/lib/analytics";

// Horizontal bars for one series: a single hue, every bar labelled with its name and
// value, so the reading never depends on colour. The list itself is the table view.
export async function BarList({
  bars,
  unit,
  format,
  share = "max",
  mono = false,
}: {
  bars: Bar[];
  unit?: string; // singular noun, pluralized per value
  format?: (value: number) => string;
  share?: "max" | "value"; // "value" for rates already on 0..1
  mono?: boolean;
}) {
  const { t: tr, locale } = await getI18n();
  if (bars.length === 0) return <p className="text-sm text-muted-foreground">{tr("No data.")}</p>;
  return (
    <ul className="space-y-3">
      {bars.map((bar) => {
        const width = Math.max(0, Math.min(1, share === "value" ? bar.value : bar.share));
        const number = bar.value.toLocaleString(locale);
        const text = unit ? `${number} ${tr(bar.value === 1 ? unit : unit + "s")}` : format?.(bar.value) ?? number;
        return (
          <li key={bar.key} title={tr("{0}: {1}", tr(bar.label), text)} className="space-y-1">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className={mono ? "font-mono" : undefined}>{tr(bar.label)}</span>
              <span className="tabular-nums text-muted-foreground">{tr(text)}</span>
            </div>
            <div className="h-2 rounded-full bg-muted" aria-hidden>
              <div className="h-2 rounded-full bg-primary" style={{ width: `${width * 100}%`, minWidth: width > 0 ? 4 : 0 }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
