import { describe, expect, it } from "vitest";
import { NotFoundError } from "@honingbee/core";
import { createPlatformAdminAuthorizer } from "../src/index";

describe("createPlatformAdminAuthorizer", () => {
  const authorizer = createPlatformAdminAuthorizer(["user_123", "Admin@Example.com"]);

  it("accepts configured user IDs and verified email addresses case-insensitively", async () => {
    expect(authorizer.isPlatformAdmin({ userId: "user_123" })).toBe(true);
    expect(
      authorizer.isPlatformAdmin({
        userId: "other",
        email: "admin@example.com",
        emailVerified: true,
      }),
    ).toBe(true);
    expect(
      authorizer.isPlatformAdmin({
        userId: "other",
        email: "ADMIN@example.com",
        emailVerified: true,
      }),
    ).toBe(true);
    await expect(authorizer.assertPlatformAdmin({ userId: "user_123" })).resolves.toBeUndefined();
  });

  it("rejects unverified email matches and hides the admin surface with a generic 404", async () => {
    expect(
      authorizer.isPlatformAdmin({
        userId: "other",
        email: "admin@example.com",
        emailVerified: false,
      }),
    ).toBe(false);
    expect(
      authorizer.isPlatformAdmin({ userId: "other", email: "other@example.com" }),
    ).toBe(false);
    await expect(
      authorizer.assertPlatformAdmin({
        userId: "other",
        email: "admin@example.com",
        emailVerified: false,
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      authorizer.assertPlatformAdmin({ userId: "other", email: "other@example.com" }),
    ).rejects.toMatchObject({ statusCode: 404, code: "not_found" });
  });
});
