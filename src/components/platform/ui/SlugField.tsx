"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";
import { INPUT, INVALID, LABEL, cx } from "@/components/admin/ui/styles";
import { isValidSlug, SLUG_MAX } from "@/lib/platform/slug";

interface Props {
  value: string;
  onChange: (value: string) => void;
  /** Shown when the slug was edited by hand: go back to following the name. */
  onReset?: () => void;
  prefix?: string;
  /** White field, for forms that sit on a pale block. */
  white?: boolean;
}

/** Slug input with live validation and the public URL it will produce. */
export function SlugField({ value, onChange, onReset, prefix, white = false }: Props) {
  const t = useTranslations("Platform.slug");
  const hintId = useId();
  const valid = value === "" || isValidSlug(value);

  return (
    <div className="flex flex-col gap-1.5">
      <label className={LABEL}>
        <span className="flex items-center justify-between">
          {t("label")}
          {onReset && (
            <button type="button" onClick={onReset} className="text-sm font-semibold text-violet hover:underline">
              {t("fromName")}
            </button>
          )}
        </span>
        <span
          className={cx(
            "flex items-center overflow-hidden rounded-md focus-within:shadow-[inset_0_0_0_2px_var(--color-plum)]",
            white ? "bg-surface" : "bg-tile",
            !valid && INVALID,
          )}
        >
          {prefix && <span className="shrink-0 py-2.5 pl-4 text-[15px] text-muted">{prefix}</span>}
          <input
            className={cx(INPUT, cx("min-w-0 rounded-none bg-transparent! shadow-none!", prefix && "pl-1!"))}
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
      <p id={hintId} className={cx("text-sm", valid ? "text-muted" : "font-medium text-alert")}>
        {valid ? t("hint") : t("invalid")}
      </p>
    </div>
  );
}
