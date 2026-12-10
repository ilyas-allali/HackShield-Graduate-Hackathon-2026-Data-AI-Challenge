"use client";
import { useI18n } from "@/i18n/client";

// Styled replacement for <select>. It still submits through forms: base-ui renders a hidden
// input with `name`, so FormData and server actions see the same value as before.
import { Select } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: ReactNode;
}

interface Props {
  options: SelectOption[];
  name?: string;
  id?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  size?: "md" | "sm";
  className?: string;
  "aria-label"?: string;
}

export function SelectField({
  options,
  name,
  id,
  value,
  defaultValue,
  onValueChange,
  required,
  disabled,
  placeholder = "Select…",
  size = "md",
  className,
  "aria-label": ariaLabel,
}: Props) {
  const { t: tr } = useI18n();
  return (
    <Select.Root
      items={options}
      name={name}
      value={value}
      defaultValue={
        value === undefined
          ? (defaultValue ?? options[0]?.value ?? null)
          : undefined
      }
      onValueChange={(v) => onValueChange?.((v as string | null) ?? "")}
      required={required}
      disabled={disabled}
    >
      <Select.Trigger
        id={id}
        aria-label={tr(ariaLabel)}
        className={cn("ui-select", size === "sm" && "ui-select-sm", className)}
      >
        {/* Render the label ourselves: an option whose value is "" (e.g. "Unassigned") would
            otherwise show the placeholder. */}
        <Select.Value className="ui-select-value">
          {(v: string | null) => {
            const hit = options.find((o) => o.value === (v ?? ""));
            return hit ? (
              tr(hit.label)
            ) : (
              <span className="ui-placeholder">{tr(placeholder)}</span>
            );
          }}
        </Select.Value>
        <Select.Icon className="ui-select-icon">
          <ChevronDown size={16} aria-hidden />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner
          className="ui-pop-positioner"
          sideOffset={6}
          alignItemWithTrigger={false}
        >
          <Select.Popup className="ui-pop ui-select-popup">
            <Select.List className="ui-select-list">
              {options.map((o) => (
                <Select.Item
                  key={o.value}
                  value={o.value}
                  className="ui-option"
                >
                  <Select.ItemText className="ui-option-text">
                    {tr(o.label)}
                  </Select.ItemText>
                  <Select.ItemIndicator className="ui-option-check">
                    <Check size={15} aria-hidden />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}
