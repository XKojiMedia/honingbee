import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createResendInvitationEmailSender,
  createDefaultNotificationProviderRegistry,
} from "@honingbee/core";
import {
  createOrganizationViaHttp,
  createTestContext,
  inviteMemberViaHttp,
  resetTestData,
  signUpViaHttp,
  type TestContext,
} from "./helpers";

describe("invitation email delivery", () => {
  let ctx: TestContext;
  const errors: Array<{ id: string; error: unknown }> = [];

  beforeAll(async () => {
    ctx = await createTestContext({
      webOrigins: ["https://honingbee.com"],
      notificationProviderRegistry: createDefaultNotificationProviderRegistry(),
      sendInvitationEmail: createResendInvitationEmailSender({
        resend: { apiKey: "re_test_invite_key", from: "Honingbee <alerts@honingbee.test>" },
        webOrigin: "https://honingbee.com",
        onError: (error, data) => errors.push({ id: data.id, error }),
      }),
    });
  });

  beforeEach(async () => {
    await resetTestData(ctx.db);
    errors.length = 0;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await ctx.close();
  });

  it("emails a Resend invitation link when an owner invites a member", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 200 }));
    const owner = await signUpViaHttp(ctx.app, {
      name: "Owner",
      email: "invite-owner@example.com",
    });
    const organization = await createOrganizationViaHttp(ctx.app, owner.cookie, "Invite Org");
    const invitation = await inviteMemberViaHttp(
      ctx.app,
      owner.cookie,
      organization.id,
      "invitee@example.com",
      "member",
    );

    expect(errors).toEqual([]);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.resend.com/emails",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ authorization: "Bearer re_test_invite_key" }),
      }),
    );
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body).toMatchObject({
      from: "Honingbee <alerts@honingbee.test>",
      to: ["invitee@example.com"],
    });
    expect(body.subject).toContain("Invite Org");
    expect(body.text).toContain(
      `https://honingbee.com/auth/accept-invitation?invitationId=${invitation.id}`,
    );
    expect(body.text).toContain("Owner");
    expect(body.text).toContain("Honingbee");
  });

  it("keeps the invitation when Resend fails and does not leak details", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 422 }));
    const owner = await signUpViaHttp(ctx.app, {
      name: "Failure Owner",
      email: "invite-failure-owner@example.com",
    });
    const organization = await createOrganizationViaHttp(
      ctx.app,
      owner.cookie,
      "Failure Org",
    );
    const invitation = await inviteMemberViaHttp(
      ctx.app,
      owner.cookie,
      organization.id,
      "failure-invitee@example.com",
      "member",
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(errors).toHaveLength(1);
    expect(errors[0]?.id).toBe(invitation.id);
    const stored = await ctx.db
      .selectFrom("invitation")
      .select(["status"])
      .where("id", "=", invitation.id)
      .executeTakeFirstOrThrow();
    expect(stored.status).toBe("pending");
    const response = await ctx.app.inject({
      method: "POST",
      url: "/api/auth/organization/invite-member",
      headers: { cookie: owner.cookie, origin: "http://localhost:3000" },
      payload: {
        organizationId: organization.id,
        email: "second-invitee@example.com",
        role: "member",
      },
    });
    expect(response.statusCode).toBe(200);
    expect(response.body).not.toContain("re_test_invite_key");
  });
});
