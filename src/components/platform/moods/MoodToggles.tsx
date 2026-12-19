"use client";

import { Check } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";
import { setBranchMoodAction } from "@/lib/platform/actions/moods";
import type { Mood } from "@/lib/restaurants/moods";

interface MoodTogglesProps {
  branchId: string;
  branchName: string;
  /** Moods whose own tag is set on this branch. */
  active: readonly Mood[];
  options: readonly { mood: Mood; label: string }[];
  errorText: string;
}

/** One tap per mood, saved at once; the chip flips back if saving fails. */
export function MoodToggles({ branchId, branchName, active, options, errorText }: MoodTogglesProps) {
  const [saved, setSaved] = useState<readonly Mood[]>(active);
  const [shown, setShown] = useOptimistic(saved, (current: readonly Mood[], change: { mood: Mood; on: boolean }) =>
    change.on ? [...current, change.mood] : current.filter((m) => m !== change.mood),
  );
  const [error, setError] = useState(false);
  const [, startTransition] = useTransition();

  const toggle = (mood: Mood) => {
    const on = !shown.includes(mood);
    setError(false);
    startTransition(async () => {
      setShown({ mood, on });
      const res = await setBranchMoodAction({ branchId, mood, on });
      if (res.ok) setSaved((current) => (on ? [...current.filter((m) => m !== mood), mood] : current.filter((m) => m !== mood)));
      else setError(true);
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-wrap gap-1.5" aria-label={branchName}>
        {options.map(({ mood, label }) => {
          const on = shown.includes(mood);
          return (
            <li key={mood}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => toggle(mood)}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-colors duration-150 active:scale-[0.97] ${
                  on ? "bg-coal text-white hover:bg-coal-deep" : "bg-tile text-ink-2 hover:bg-tile-strong"
                }`}
              >
                {on && <Check aria-hidden size={15} strokeWidth={3} />}
                {label}
              </button>
            </li>
          );
        })}
      </ul>
      <p role="status" aria-live="polite" className={error ? "text-sm text-alert" : "sr-only"}>
        {error ? errorText : ""}
      </p>
    </div>
  );
}
