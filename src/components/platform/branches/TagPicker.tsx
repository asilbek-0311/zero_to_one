"use client";

import { cx } from "@/components/admin/ui/styles";

interface Option {
  value: string;
  label: string;
}

interface Props {
  label: string;
  options: Option[];
  value: string[];
  onChange: (value: string[]) => void;
}

/** Multi-select as toggle chips (checkboxes underneath, so it stays keyboard and screen-reader friendly). */
export function TagPicker({ label, options, value, onChange }: Props) {
  const toggle = (v: string, on: boolean) => onChange(on ? [...value, v] : value.filter((x) => x !== v));
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => {
          const on = value.includes(o.value);
          return (
            <label
              key={o.value}
              className={cx(
                "inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-violet",
                on ? "bg-plum text-white" : "bg-tile text-ink hover:bg-tile-strong",
              )}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={on}
                onChange={(e) => toggle(o.value, e.target.checked)}
              />
              {o.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
