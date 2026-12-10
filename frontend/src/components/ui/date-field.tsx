"use client";
import { useI18n } from "@/i18n/client";

// Styled replacement for <input type="date">. The value is an ISO date (YYYY-MM-DD) like the
// native input, submitted under `name`. A transparent input carries `required` so the browser
// still blocks an empty submission.
import { Popover } from "@base-ui/react/popover";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { cn } from "@/lib/utils";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const iso = (d: Date) => d.toISOString().slice(0, 10);
const parse = (s?: string) =>
  s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(s + "T00:00:00Z") : null;
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
const localToday = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
};
/** Today in the user's time zone as YYYY-MM-DD, e.g. for `max` on an incident date. */
export const localISODate = () => iso(localToday());

interface Props {
  name?: string;
  id?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  min?: string;
  max?: string;
  placeholder?: string;
  className?: string;
  "aria-invalid"?: boolean;
}

export function DateField({
  name,
  id,
  value,
  defaultValue = "",
  onValueChange,
  required,
  disabled,
  min,
  max,
  placeholder = "Select a date",
  className,
  "aria-invalid": invalid,
}: Props) {
  const { t: tr, locale } = useI18n();
  const MONTH = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const LONG = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  const [own, setOwn] = useState(defaultValue);
  const current = value ?? own;
  const selected = parse(current);
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState<Date>(selected ?? localToday());
  const grid = useRef<HTMLDivElement>(null);
  const shadow = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const form = shadow.current?.form;
    const reset = () => setOwn(defaultValue);
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, [defaultValue]);
  const lo = parse(min),
    hi = parse(max);
  const blocked = (d: Date) =>
    (lo !== null && d < lo) || (hi !== null && d > hi);

  function choose(next: string) {
    if (value === undefined) setOwn(next);
    onValueChange?.(next);
    setOpen(false);
  }

  function move(d: Date) {
    setFocus(d);
    requestAnimationFrame(() =>
      grid.current
        ?.querySelector<HTMLButtonElement>(`[data-day="${iso(d)}"]`)
        ?.focus(),
    );
  }

  function onKey(e: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[
      e.key
    ];
    if (step) {
      e.preventDefault();
      move(addDays(focus, step));
    } else if (e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      const d = new Date(focus);
      d.setUTCMonth(d.getUTCMonth() + (e.key === "PageUp" ? -1 : 1));
      move(d);
    }
  }

  // Six weeks starting on the Monday on or before the 1st of the focused month.
  const first = new Date(
    Date.UTC(focus.getUTCFullYear(), focus.getUTCMonth(), 1),
  );
  const start = addDays(first, -((first.getUTCDay() + 6) % 7));
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const today = iso(localToday());
  const shiftMonth = (n: number) => {
    const d = new Date(first);
    d.setUTCMonth(d.getUTCMonth() + n);
    setFocus(d);
  };

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        if (next)
          setFocus(selected ?? (hi && hi < localToday() ? hi : localToday()));
        setOpen(next);
      }}
    >
      <span className="ui-date-wrap">
        <Popover.Trigger
          id={id}
          disabled={disabled}
          aria-invalid={invalid || undefined}
          className={cn("ui-select ui-date", className)}
          aria-label={tr(selected ? `Date, ${LONG.format(selected)}` : placeholder)}
        >
          <span
            className={cn("ui-select-value", !selected && "ui-placeholder")}
          >
            {tr(selected ? LONG.format(selected) : placeholder)}
          </span>
          <CalendarDays className="ui-select-icon" size={16} aria-hidden />
        </Popover.Trigger>
        <input
          ref={shadow}
          className="ui-shadow-input"
          tabIndex={-1}
          aria-hidden
          name={name}
          value={current}
          required={required}
          disabled={disabled}
          onChange={() => {}}
          onFocus={() => setOpen(true)}
        />
      </span>
      <Popover.Portal>
        <Popover.Positioner
          className="ui-pop-positioner"
          sideOffset={6}
          align="start"
        >
          <Popover.Popup
            className="ui-pop ui-calendar"
            initialFocus={() =>
              grid.current?.querySelector<HTMLButtonElement>(
                '[tabindex="0"]',
              ) ?? null
            }
          >
            <div className="ui-cal-head">
              <button
                type="button"
                className="ui-cal-nav"
                aria-label={tr("Previous month")}
                onClick={() => shiftMonth(-1)}
              >
                <ChevronLeft size={16} aria-hidden />
              </button>
              <Popover.Title className="ui-cal-title">
                {MONTH.format(first)}
              </Popover.Title>
              <button
                type="button"
                className="ui-cal-nav"
                aria-label={tr("Next month")}
                onClick={() => shiftMonth(1)}
              >
                <ChevronRight size={16} aria-hidden />
              </button>
            </div>
            <div
              className="ui-cal-grid"
              role="grid"
              ref={grid}
              onKeyDown={onKey}
            >
              {WEEKDAYS.map((w) => (
                <span key={w} className="ui-cal-weekday" role="columnheader">
                  {tr(w)}
                </span>
              ))}
              {days.map((d) => {
                const key = iso(d);
                const outside = d.getUTCMonth() !== first.getUTCMonth();
                return (
                  <button
                    key={key}
                    type="button"
                    role="gridcell"
                    data-day={key}
                    tabIndex={key === iso(focus) ? 0 : -1}
                    disabled={blocked(d)}
                    aria-selected={key === current}
                    aria-label={tr(LONG.format(d))}
                    className={cn(
                      "ui-cal-day",
                      outside && "ui-cal-outside",
                      key === today && "ui-cal-today",
                      key === current && "ui-cal-selected",
                    )}
                    onClick={() => choose(key)}
                  >
                    {d.getUTCDate()}
                  </button>
                );
              })}
            </div>
            <div className="ui-cal-foot">
              {!required && current ? (
                <button
                  type="button"
                  className="ui-cal-link"
                  onClick={() => choose("")}
                >{tr("Clear")}</button>
              ) : (
                <span />
              )}
              <button
                type="button"
                className="ui-cal-link"
                disabled={blocked(localToday())}
                onClick={() => choose(today)}
              >{tr("Today")}</button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
