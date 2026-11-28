import { describe, expect, it } from "vitest";
import { can, roles } from "@/auth/permissions";

describe("association roles", () => {
  it("defines the expected role ladder", () => {
    expect(roles).toEqual(["viewer", "board_member", "treasurer", "admin"]);
  });

  it("allows treasurers and admins to perform treasurer actions", () => {
    expect(can("treasurer", "treasurer")).toBe(true);
    expect(can("admin", "treasurer")).toBe(true);
  });

  it("denies viewers and board members treasurer actions", () => {
    expect(can("viewer", "treasurer")).toBe(false);
    expect(can("board_member", "treasurer")).toBe(false);
  });
});
