"use client";
import { useI18n } from "@/i18n/client";

// Styled replacement for <input list=…><datalist>: free text with a filtered suggestion list.
import { Autocomplete } from "@base-ui/react/autocomplete";

export interface Suggestion {
  value: string;
  label?: string;
}

interface Props {
  suggestions: Suggestion[];
  name: string;
  required?: boolean;
  placeholder?: string;
  maxLength?: number;
}

export function SuggestInput({
  suggestions,
  name,
  required,
  placeholder,
  maxLength,
}: Props) {
  const { t: tr } = useI18n();
  return (
    <Autocomplete.Root
      items={suggestions}
      itemToStringValue={(s: Suggestion) => s.value}
      openOnInputClick
    >
      <Autocomplete.Input
        name={name}
        required={required}
        placeholder={tr(placeholder)}
        maxLength={maxLength}
        autoComplete="off"
      />
      <Autocomplete.Portal>
        <Autocomplete.Positioner className="ui-pop-positioner" sideOffset={6}>
          <Autocomplete.Popup className="ui-pop ui-select-popup">
            <Autocomplete.Empty>
              <div className="ui-option-empty">{tr("No matching demo policy. You can still type your own.")}</div>
            </Autocomplete.Empty>
            <Autocomplete.List className="ui-select-list">
              {(s: Suggestion) => (
                <Autocomplete.Item
                  key={s.value}
                  value={s}
                  className="ui-option"
                >
                  <span className="ui-option-text">
                    <strong>{s.value}</strong>
                    {s.label && <small>{s.label}</small>}
                  </span>
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  );
}
