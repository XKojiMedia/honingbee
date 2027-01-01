import {
  sendResendEmail,
  type ResendEmailConfig,
} from "./notifications/providers";
import { stripControlCharacters, truncateText } from "./text-formatting";

export interface InvitationEmailRequest {
  id: string;
  role: string;
  email: string;
  organization: { name: string };
  invitation: { id: string; expiresAt: Date | string };
  inviter: { user: { name?: string | null; email?: string | null } };
}

export interface InvitationEmailContent {
  subject: string;
  text: string;
  acceptUrl: string;
}

export interface BuildInvitationEmailInput {
  organizationName: string;
  invitationId: string;
  role: string;
  inviterName?: string | null;
  inviterEmail?: string | null;
  expiresAt: Date;
  webOrigin: string;
}

const ROLE_LABELS: Record<string, { en: string; nl: string }> = {
  owner: { en: "owner", nl: "eigenaar" },
  admin: { en: "admin", nl: "beheerder" },
  member: { en: "member", nl: "lid" },
};

function safeText(value: string | null | undefined, maxLength = 200): string {
  return truncateText(
    stripControlCharacters(value ?? "")
      .replace(/\s+/g, " ")
      .trim(),
    maxLength,
  );
}

export function buildAcceptInvitationUrl(webOrigin: string, invitationId: string): string {
  const raw = webOrigin.trim();
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("Invalid web origin for invitation link");
  }
  const isLoopback = ["localhost", "127.0.0.1", "::1"].includes(parsed.hostname);
  if (
    (parsed.protocol !== "https:" &&
      !(parsed.protocol === "http:" && isLoopback)) ||
    parsed.username !== "" ||
    parsed.password !== "" ||
    parsed.search !== "" ||
    parsed.hash !== "" ||
    (parsed.pathname !== "/" && parsed.pathname !== "")
  ) {
    throw new Error("Invalid web origin for invitation link");
  }
  return `${parsed.origin}/auth/accept-invitation?invitationId=${encodeURIComponent(invitationId)}`;
}

export function buildInvitationEmail(input: BuildInvitationEmailInput): InvitationEmailContent {
  const organizationName = safeText(input.organizationName, 120) || "Honingbee";
  const inviterName =
    safeText(input.inviterName, 120) || safeText(input.inviterEmail, 120) || "A Honingbee user";
  const inviterNameNl = inviterName === "A Honingbee user" ? "Een Honingbee-gebruiker" : inviterName;
  const roleKey = safeText(input.role, 60).toLowerCase();
  const role = ROLE_LABELS[roleKey] ?? { en: roleKey || "member", nl: roleKey || "lid" };
  const acceptUrl = buildAcceptInvitationUrl(input.webOrigin, input.invitationId);
  const expires = `${input.expiresAt.toISOString().slice(0, 16).replace("T", " ")} UTC`;

  return {
    subject: `Je bent uitgenodigd voor ${organizationName} op Honingbee`,
    acceptUrl,
    text: [
      "Hallo,",
      "",
      `${inviterNameNl} heeft je uitgenodigd om lid te worden van ${organizationName} op Honingbee als ${role.nl}.`,
      "",
      `Accepteer de uitnodiging:\n${acceptUrl}`,
      "",
      `Deze uitnodiging verloopt op ${expires}.`,
      "Honingbee is een beveiligingsplatform voor Nederlandse mkb-bedrijven. Meld je aan met Google om de uitnodiging te accepteren. Heb je deze uitnodiging niet verwacht? Dan kun je deze e-mail negeren.",
      "",
      "---",
      "",
      "Hello,",
      "",
      `${inviterName} invited you to join ${organizationName} on Honingbee as ${role.en}.`,
      "",
      `Accept the invitation:\n${acceptUrl}`,
      "",
      `This invitation expires on ${expires}.`,
      "Honingbee is a security platform for Dutch SMEs. Sign in with Google to accept the invitation. If you were not expecting this invitation, you can ignore this email.",
    ].join("\n"),
  };
}

export function createResendInvitationEmailSender(options: {
  resend: ResendEmailConfig;
  webOrigin: string;
  onError?: (error: unknown, data: InvitationEmailRequest) => void;
}): (data: InvitationEmailRequest) => Promise<void> {
  return async (data) => {
    try {
      const expiresAt =
        data.invitation.expiresAt instanceof Date
          ? data.invitation.expiresAt
          : new Date(data.invitation.expiresAt);
      if (Number.isNaN(expiresAt.getTime())) {
        throw new Error("Invalid invitation expiry");
      }
      const content = buildInvitationEmail({
        organizationName: data.organization.name,
        invitationId: data.id,
        role: data.role,
        inviterName: data.inviter.user.name,
        inviterEmail: data.inviter.user.email,
        expiresAt,
        webOrigin: options.webOrigin,
      });
      await sendResendEmail(options.resend, {
        to: data.email,
        subject: content.subject,
        text: content.text,
      });
    } catch (error) {
      if (options.onError) {
        options.onError(error, data);
        return;
      }
      throw error;
    }
  };
}
