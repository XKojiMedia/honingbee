import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildAcceptInvitationUrl,
  buildInvitationEmail,
  createResendInvitationEmailSender,
} from "../src";

const resend = { apiKey: "re_test_invite_key", from: "Honingbee <alerts@honingbee.test>" };
const expiresAt = new Date("2027-01-03T12:30:00.000Z");

describe("invitation emails", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("builds a bilingual invitation with an encoded accept link and safe text", () => {
    expect(buildAcceptInvitationUrl("https://honingbee.com/", "inv/123")).toBe(
      "https://honingbee.com/auth/accept-invitation?invitationId=inv%2F123",
    );
    for (const bad of [
      "javascript:alert(1)",
      "http://honingbee.com",
      "https://user:pass@honingbee.com",
      "https://honingbee.com/path",
      "https://honingbee.com?x=1",
      "https://honingbee.com#frag",
    ]) {
      expect(() => buildAcceptInvitationUrl(bad, "inv-1")).toThrow();
    }
    expect(buildAcceptInvitationUrl("http://localhost:4173", "inv-1")).toBe(
      "http://localhost:4173/auth/accept-invitation?invitationId=inv-1",
    );
    const content = buildInvitationEmail({
      organizationName: "Acme\u202E <b>Labs</b>",
      invitationId: "inv/123",
      role: "admin",
      inviterName: "Owner\u0000 Name",
      inviterEmail: "owner@example.com",
      expiresAt,
      webOrigin: "https://honingbee.com",
    });
    expect(content.subject).toContain("Acme <b>Labs</b>");
    expect(content.subject).not.toContain("\u202E");
    expect(content.text).toContain("als beheerder");
    expect(content.text).toContain("as admin");
    expect(content.text).toContain("Owner Name");
    expect(content.text).not.toContain("\u0000");
    expect(content.text).toContain(
      "https://honingbee.com/auth/accept-invitation?invitationId=inv%2F123",
    );
    expect(content.text).toContain("2027-01-03 12:30 UTC");
  });

  it("sends invitations through Resend and reports failures without throwing when onError is set", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 200 }));
    const onError = vi.fn();
    const sender = createResendInvitationEmailSender({
      resend,
      webOrigin: "https://honingbee.com",
      onError,
    });
    await sender({
      id: "inv-123",
      role: "member",
      email: "new@example.com",
      organization: { name: "Acme Labs" },
      invitation: { id: "inv-123", expiresAt },
      inviter: { user: { name: "Owner", email: "owner@example.com" } },
    });
    expect(onError).not.toHaveBeenCalled();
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
      to: ["new@example.com"],
    });
    expect(body.subject).toContain("Acme Labs");
    expect(body.text).toContain(
      "https://honingbee.com/auth/accept-invitation?invitationId=inv-123",
    );

    fetchMock.mockResolvedValue(new Response(null, { status: 422 }));
    await expect(
      sender({
        id: "inv-456",
        role: "member",
        email: "new@example.com",
        organization: { name: "Acme Labs" },
        invitation: { id: "inv-456", expiresAt },
        inviter: { user: { name: null, email: "owner@example.com" } },
      }),
    ).resolves.toBeUndefined();
    expect(onError).toHaveBeenCalledTimes(1);
  });
});
