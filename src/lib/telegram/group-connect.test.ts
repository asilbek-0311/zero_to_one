import { describe, expect, it } from "vitest";
import { generateToken } from "@/lib/auth/tokens";
import { groupConnectDeepLink } from "./group-connect";

describe("groupConnectDeepLink", () => {
  it("builds a Telegram startgroup URL and strips any leading @", () => {
    const token = generateToken();
    expect(groupConnectDeepLink("@joyband_uz_bot", token)).toBe(
      `https://t.me/joyband_uz_bot?startgroup=grp_${token}`,
    );
    expect(groupConnectDeepLink("joyband_uz_bot", token)).toBe(
      `https://t.me/joyband_uz_bot?startgroup=grp_${token}`,
    );
  });
});
