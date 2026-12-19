import { describe, expect, it } from "vitest";
import {
  bookingLimitText,
  cancelTooLateText,
  draftSummaryText,
  staffOutcomeText,
  tableCleanedOutcomeText,
  statusLabel,
  t,
  upcomingListText,
  welcomeText,
} from "./texts";

const view = {
  restaurantName: "Bahor <script>",
  branchName: "Chilonzor & Co",
  startsAt: "2027-01-15T14:00:00.000Z", // 19:00 Tashkent
  partySize: 3,
  guestName: '<b>Eve</b> "x"',
  occasion: "Birthday",
};

describe("bot texts", () => {
  it("escapes every dynamic value in the draft summary", () => {
    const text = draftSummaryText("ru", view);
    expect(text).toContain("Bahor &lt;script&gt; (Chilonzor &amp; Co)");
    expect(text).toContain("&lt;b&gt;Eve&lt;/b&gt; &quot;x&quot;");
    expect(text).not.toContain("<script>");
    expect(text).toContain("15 января, 19:00 · 3 гостя");
  });

  it("localises the summary in Uzbek", () => {
    expect(draftSummaryText("uz", view)).toContain("15-yanvar, 19:00 · 3 kishi");
  });

  it("escapes the original staff message and the actor", () => {
    const text = staffOutcomeText("uz", "Guest <x> & co", "confirmed", "<@evil>");
    expect(text).toBe("Guest &lt;x&gt; &amp; co\n\n<b>Tasdiqlandi</b> — &lt;@evil&gt;");
  });

  it("escapes the original table-cleaning message and the actor", () => {
    expect(tableCleanedOutcomeText("uz", "Stol <T3>", "<@evil>")).toBe("Stol &lt;T3&gt;\n\n<b>Stol toza</b> — &lt;@evil&gt;");
    expect(tableCleanedOutcomeText("ru", undefined, "Ali")).toBe("<b>Стол чист</b> — Ali");
  });

  it("escapes the site link and lists upcoming bookings", () => {
    expect(welcomeText("ru", 'https://x.uz/"><b>')).toContain('href="https://x.uz/&quot;&gt;&lt;b&gt;"');
    expect(welcomeText("uz", undefined)).not.toContain("href");
    expect(upcomingListText("ru", [])).toBe(t("ru", "myEmpty"));
    const list = upcomingListText("uz", [{ ...view, status: "requested" }]);
    expect(list).toContain(statusLabel("uz", "requested"));
    expect(list).not.toContain("<script>");
  });

  it("has every key in both locales", () => {
    for (const key of ["welcome", "linkExpired", "askContact", "slotTaken", "error"] as const) {
      expect(t("uz", key)).toBeTruthy();
      expect(t("ru", key)).toBeTruthy();
    }
    expect(cancelTooLateText("ru", "+998712000000")).toMatch(/\+998712000000$/);
  });
});

describe("bookingLimitText", () => {
  it("uses the shared limit constant", async () => {
    const { MAX_ACTIVE_FUTURE_BOOKINGS_PER_BRANCH } = await import("@/lib/bookings/limits");
    for (const locale of ["uz", "ru"] as const) {
      const text = bookingLimitText(locale);
      expect(text).toContain(String(MAX_ACTIVE_FUTURE_BOOKINGS_PER_BRANCH));
      expect(text).not.toContain("{max}");
    }
  });
});
