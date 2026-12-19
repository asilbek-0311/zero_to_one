import { WEEKDAYS, type OpeningHours, type OpeningInterval, type Weekday } from "./hours";

const DAY: Record<string, Weekday> = { Mo: "mon", Tu: "tue", We: "wed", Th: "thu", Fr: "fri", Sa: "sat", Su: "sun" };
const NAME = "(?:Mo|Tu|We|Th|Fr|Sa|Su)";
const DAYS = `${NAME}(?:-${NAME})?(?:,${NAME}(?:-${NAME})?)*`;
const TIME = "\\d{1,2}:\\d{2}-\\d{1,2}:\\d{2}";
const RULE = new RegExp(`^(?:(${DAYS}),?)?(${TIME}(?:,${TIME})*|off|closed)(?:[;,]|(?=${NAME})|$)`, "i");

function daysOf(spec: string | undefined): Weekday[] {
  if (!spec) return [...WEEKDAYS];
  return spec.split(",").flatMap((part) => {
    const [from, to = from] = part.split("-").map((d) => WEEKDAYS.indexOf(DAY[d]));
    // "Sa-Mo" wraps around the week.
    return Array.from({ length: ((to - from + 7) % 7) + 1 }, (_, i) => WEEKDAYS[(from + i) % 7]);
  });
}

function interval(text: string): OpeningInterval | null {
  const [open, close] = text.split("-").map((t) => t.padStart(5, "0").replace("24:00", "00:00"));
  const valid = /^([01]\d|2[0-3]):[0-5]\d$/;
  return valid.test(open) && valid.test(close) ? { open, close } : null;
}

/**
 * Opening hours the way OpenStreetMap writes them ("Mo-Th,Su 11:00-23:00;
 * Fr-Sa 11:00-02:00") as our weekly hours. Null when any part is not
 * understood: no hours are better than wrong ones.
 */
export function parseOsmHours(raw: string | null | undefined): OpeningHours | null {
  // Common slips: "Sat" and "St" for "Sa", spaces around signs, long dashes.
  let rest = (raw ?? "").trim().replace(/[–—]/g, "-").replace(/\bSa?t\b/g, "Sa").replace(/\bSun\b/g, "Su").replace(/\s+/g, "");
  if (!rest) return null;
  if (rest === "24/7") return Object.fromEntries(WEEKDAYS.map((day) => [day, [{ open: "00:00", close: "00:00" }]]));

  const hours: OpeningHours = Object.fromEntries(WEEKDAYS.map((day) => [day, []]));
  while (rest) {
    const rule = RULE.exec(rest);
    if (!rule) return null;
    const intervals = /^\d/.test(rule[2]) ? rule[2].split(",").map(interval) : [];
    if (intervals.some((i) => i === null)) return null;
    // A later rule replaces an earlier one for the same day.
    for (const day of daysOf(rule[1])) hours[day] = intervals as OpeningInterval[];
    rest = rest.slice(rule[0].length);
  }
  return Object.values(hours).some((day) => day.length > 0) ? hours : null;
}
