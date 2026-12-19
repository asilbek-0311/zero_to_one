"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";
import { INPUT, LABEL, cx } from "@/components/admin/ui/styles";
import { isValidSlug, SLUG_MAX } from "@/lib/platform/slug";

interface Props {
  value: string;
  onChange: (value: string) => void;
  /** Shown when the slug was edited by hand: go back to following the name. */
  onReset?: () => void;
  prefix?: string;
}

/** Slug input with live validation and the public URL it will produce. */
export function SlugField({ value, onChange, onReset, prefix }: Props) {
  const t = useTranslations("Platform.slug");
  const hintId = useId();
  const valid = value === "" || isValidSlug(value);

  return (
    <div className="flex flex-col gap-1.5">
      <label className={LABEL}>
        <span className="flex items-center justify-between">
          {t("label")}
          {onReset && (
            <button type="button" onClick={onReset} className="text-xs font-semibold text-green-800 hover:underline">
              {t("fromName")}
            </button>
          )}
        </span>
        <span
          className={cx(
            "flex items-center overflow-hidden rounded-md border bg-surface focus-within:border-green-800",
            valid ? "border-hairline" : "border-alert",
          )}
        >
          {prefix && <span className="shrink-0 bg-cream px-2.5 py-2.5 font-mono text-xs text-muted">{prefix}</span>}
          <input
            className={cx(INPUT, "min-w-0 rounded-none border-0 font-mono text-sm")}
            value={value}
            onChange={(e) => onChange(e.target.value.toLowerCase())}
            maxLength={SLUG_MAX}
            spellCheck={false}
            autoComplete="off"
            aria-invalid={!valid}
            aria-describedby={hintId}
            required
          />
        </span>
      </label>
      <p id={hintId} className={cx("text-xs", valid ? "text-muted" : "font-medium text-alert")}>
        {valid ? t("hint") : t("invalid")}
      </p>
    </div>
  );
}
