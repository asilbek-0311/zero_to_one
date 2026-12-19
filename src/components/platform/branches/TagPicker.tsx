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
                "inline-flex min-h-9 cursor-pointer items-center rounded-full border px-3 text-sm font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-green-800",
                on ? "border-green-800 bg-green-800 text-white" : "border-hairline bg-surface text-ink hover:border-hairline-strong",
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
