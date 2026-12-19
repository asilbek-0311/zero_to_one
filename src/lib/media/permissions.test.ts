import { describe, expect, it } from "vitest";
import { canEditBranchImage, type MediaActor } from "./permissions";
import { IMAGE_KINDS } from "./rules";

const platform: MediaActor = { isPlatformAdmin: true, role: null, can: null };
const owner: MediaActor = { isPlatformAdmin: false, role: "owner", can: { manage: true, editFloor: true } };
const manager: MediaActor = { isPlatformAdmin: false, role: "manager", can: { manage: true, editFloor: true } };
const host: MediaActor = { isPlatformAdmin: false, role: "host", can: { manage: false, editFloor: false } };
const outsider: MediaActor = { isPlatformAdmin: false, role: null, can: null };

describe("canEditBranchImage", () => {
  it.each(IMAGE_KINDS)("platform admins may edit %s on any branch", (kind) => {
    expect(canEditBranchImage(platform, kind)).toBe(true);
  });

  it.each(IMAGE_KINDS)("owners may edit %s", (kind) => {
    expect(canEditBranchImage(owner, kind)).toBe(true);
  });

  it("managers may edit cover, photos and menu but not the brand logo", () => {
    expect(canEditBranchImage(manager, "cover")).toBe(true);
    expect(canEditBranchImage(manager, "photo")).toBe(true);
    expect(canEditBranchImage(manager, "menu")).toBe(true);
    expect(canEditBranchImage(manager, "logo")).toBe(false);
  });

  it("a manager with only editFloor still counts", () => {
    expect(canEditBranchImage({ ...manager, can: { manage: false, editFloor: true } }, "photo")).toBe(true);
  });

  it.each(IMAGE_KINDS)("hosts and outsiders may not edit %s", (kind) => {
    expect(canEditBranchImage(host, kind)).toBe(false);
    expect(canEditBranchImage(outsider, kind)).toBe(false);
  });

  it("a role without capabilities is denied", () => {
    expect(canEditBranchImage({ isPlatformAdmin: false, role: "manager", can: null }, "photo")).toBe(false);
  });
});
