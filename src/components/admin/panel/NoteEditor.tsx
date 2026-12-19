"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { BUTTON, INPUT, LABEL, cx } from "../ui/styles";

interface Props {
  initial: string;
  busy: boolean;
  onSave: (note: string) => void;
}

/** Host note on the booking. Saves only when changed. */
export function NoteEditor({ initial, busy, onSave }: Props) {
  const t = useTranslations("Admin.booking");
  const [note, setNote] = useState(initial);
  const dirty = note.trim() !== initial.trim();

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (dirty) onSave(note);
      }}
    >
      <label className={LABEL}>
        {t("note")}
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={1000}
          rows={3}
          placeholder={t("notePlaceholder")}
          className={cx(INPUT, "min-h-20 resize-y py-2 text-sm")}
        />
      </label>
      {dirty && (
        <button type="submit" disabled={busy} className={cx(BUTTON.outline, "self-end")}>
          {t("saveNote")}
        </button>
      )}
    </form>
  );
}
