import { describe, expect, it } from "vitest";
import { ForbiddenError } from "@honingbee/core";
import { createPlatformAdminAuthorizer } from "../src/index";

describe("createPlatformAdminAuthorizer", () => {
  const authorizer = createPlatformAdminAuthorizer(["user_123", "Admin@Example.com"]);

  it("accepts configured user IDs and verified email addresses case-insensitively", async () => {
    await expect(authorizer.assertPlatformAdmin({ userId: "user_123" })).resolves.toBeUndefined();
    await expect(
      authorizer.assertPlatformAdmin({
        userId: "other",
        email: "admin@example.com",
        emailVerified: true,
      }),
    ).resolves.toBeUndefined();
    await expect(
      authorizer.assertPlatformAdmin({
        userId: "other",
        email: "ADMIN@example.com",
        emailVerified: true,
      }),
    ).resolves.toBeUndefined();
  });

  it("rejects unverified email matches and users not matching an ID or email", async () => {
    await expect(
      authorizer.assertPlatformAdmin({
        userId: "other",
        email: "admin@example.com",
        emailVerified: false,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      authorizer.assertPlatformAdmin({ userId: "other", email: "other@example.com" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
