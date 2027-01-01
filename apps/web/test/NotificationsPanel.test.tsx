// @vitest-environment jsdom
import "./setup-ui";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationsPanel } from "../src/components/NotificationsPanel";

const apiMock = vi.hoisted(() => ({
  listNotificationProviders: vi.fn(),
  getNotificationAccess: vi.fn(),
  listNotificationChannels: vi.fn(),
  listNotificationDeliveries: vi.fn(),
  createNotificationChannel: vi.fn(),
  updateNotificationChannel: vi.fn(),
  deleteNotificationChannel: vi.fn(),
  testNotificationChannel: vi.fn(),
  getPlan: vi.fn(),
}));

vi.mock("../src/api", () => ({ api: apiMock }));

const channel = {
  id: "channel-1",
  organization_id: "org-1",
  name: "Slack alerts",
  provider_code: "slack",
  destination: "Slack webhook",
  enabled: true,
  created_at: "2026-12-26T10:00:00.000Z",
  updated_at: "2026-12-26T10:00:00.000Z",
};

describe("NotificationsPanel", () => {
  beforeEach(() => {
    Object.values(apiMock).forEach((fn) => fn.mockReset());
    apiMock.getPlan.mockResolvedValue({
      planCode: "essential",
      planName: "Essential",
      status: "active",
      source: "admin",
      limits: { decoys: 10, notificationChannels: 3, activityRetentionDays: 90 },
      features: { activityExport: true, emailAlerts: true, investigations: true },
      usage: { decoys: 0, notificationChannels: 1 },
      currentPeriodEnd: null,
      updatedAt: null,
    });
    apiMock.getNotificationAccess.mockResolvedValue({ canManage: true });
    apiMock.listNotificationProviders.mockResolvedValue([
      {
        providerCode: "slack",
        displayName: "Slack",
        helpText: "Incoming webhook from your Slack app settings.",
      },
      {
        providerCode: "discord",
        displayName: "Discord",
        helpText: "Incoming webhook from your Discord channel settings.",
      },
    ]);
    apiMock.listNotificationChannels.mockResolvedValue([channel]);
    apiMock.listNotificationDeliveries.mockResolvedValue([
      {
        id: "delivery-1",
        event_id: "event-1",
        notification_channel_id: "channel-1",
        channel_name: "Slack alerts",
        channel: "slack",
        destination: "Slack webhook",
        status: "sent",
        attempts: 1,
        last_error: null,
        next_attempt_at: "2026-12-26T10:00:00.000Z",
        last_attempt_at: "2026-12-26T10:00:00.000Z",
        sent_at: "2026-12-26T10:00:00.000Z",
        created_at: "2026-12-26T10:00:00.000Z",
        updated_at: "2026-12-26T10:00:00.000Z",
      },
    ]);
    apiMock.createNotificationChannel.mockResolvedValue({
      ...channel,
      id: "channel-2",
      name: "New alerts",
    });
    apiMock.testNotificationChannel.mockResolvedValue({ ok: true });
    apiMock.updateNotificationChannel.mockResolvedValue({ ...channel, enabled: false });
    apiMock.deleteNotificationChannel.mockResolvedValue(undefined);
  });

  it("lists channels/deliveries and allows creating, testing, and deleting a channel", async () => {
    const user = userEvent.setup();
    render(<NotificationsPanel organizationId="org-1" />);
    expect((await screen.findAllByText("Slack alerts")).length).toBeGreaterThan(0);
    expect(screen.getByText("Recent deliveries")).toBeTruthy();

    await user.type(screen.getByLabelText("Channel name"), "New alerts");
    await user.type(
      screen.getByLabelText("Webhook URL"),
      "https://hooks.slack.com/services/T000/B000/XXXX",
    );
    await user.click(screen.getByRole("button", { name: "Add channel" }));
    await waitFor(() =>
      expect(apiMock.createNotificationChannel).toHaveBeenCalledWith("org-1", {
        name: "New alerts",
        providerCode: "slack",
        webhookUrl: "https://hooks.slack.com/services/T000/B000/XXXX",
      }),
    );

    await user.click(screen.getByRole("button", { name: "Send test" }));
    await waitFor(() =>
      expect(apiMock.testNotificationChannel).toHaveBeenCalledWith("org-1", "channel-1"),
    );
    expect(await screen.findByText("Test notification sent to Slack alerts.")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Delete this notification channel?")).toBeTruthy();
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete channel" }),
    );
    await waitFor(() =>
      expect(apiMock.deleteNotificationChannel).toHaveBeenCalledWith("org-1", "channel-1"),
    );
  });

  it("creates email notification channels with an email address", async () => {
    const user = userEvent.setup();
    apiMock.listNotificationProviders.mockResolvedValue([
      {
        providerCode: "slack",
        displayName: "Slack",
        helpText: "Incoming webhook from your Slack app settings.",
      },
      {
        providerCode: "email",
        displayName: "Email",
        helpText: "Send alerts to an email address. Delivery is powered by Resend.",
      },
    ]);
    render(<NotificationsPanel organizationId="org-1" />);
    expect((await screen.findAllByText("Slack alerts")).length).toBeGreaterThan(0);

    await user.type(screen.getByLabelText("Channel name"), "Security email");
    await user.click(screen.getByRole("combobox", { name: "Provider" }));
    await user.click(await screen.findByRole("option", { name: "Email" }));
    expect(screen.getByLabelText("Email address")).toBeTruthy();
    expect(screen.queryByLabelText("Webhook URL")).toBeNull();
    await user.type(screen.getByLabelText("Email address"), "security@example.com");
    await user.click(screen.getByRole("button", { name: "Add channel" }));
    await waitFor(() =>
      expect(apiMock.createNotificationChannel).toHaveBeenCalledWith("org-1", {
        name: "Security email",
        providerCode: "email",
        email: "security@example.com",
      }),
    );
  });

  it("shows email as a disabled Essential option on the Free plan", async () => {
    const user = userEvent.setup();
    apiMock.getPlan.mockResolvedValue({
      planCode: "free",
      planName: "Free",
      status: "active",
      source: "default",
      limits: { decoys: 3, notificationChannels: 1, activityRetentionDays: 7 },
      features: { activityExport: false, emailAlerts: false, investigations: false },
      usage: { decoys: 0, notificationChannels: 0 },
      currentPeriodEnd: null,
      updatedAt: null,
    });
    apiMock.listNotificationProviders.mockResolvedValue([
      {
        providerCode: "slack",
        displayName: "Slack",
        helpText: "Incoming webhook from your Slack app settings.",
      },
      {
        providerCode: "email",
        displayName: "Email",
        helpText: "Send alerts to an email address. Delivery is powered by Resend.",
      },
    ]);
    apiMock.listNotificationChannels.mockResolvedValue([]);
    render(<NotificationsPanel organizationId="org-1" />);

    const upgradeLink = await screen.findByRole("link", {
      name: "Email alerts are available on the Essential plan.",
    });
    expect(upgradeLink.getAttribute("href")).toBe("/dashboard/plan");
    await user.click(screen.getByRole("combobox", { name: "Provider" }));
    expect(await screen.findByRole("option", { name: "Slack" })).toBeTruthy();
    const emailOption = screen.getByRole("option", { name: /Email/ });
    expect(emailOption.textContent).toContain("Essential");
    expect(emailOption.getAttribute("aria-disabled")).toBe("true");
  });

  it("marks a downgraded email channel and blocks testing or re-enabling on Free", async () => {
    apiMock.getPlan.mockResolvedValue({
      planCode: "free",
      planName: "Free",
      status: "canceled",
      source: "billing",
      limits: { decoys: 3, notificationChannels: 1, activityRetentionDays: 7 },
      features: { activityExport: false, emailAlerts: false, investigations: false },
      usage: { decoys: 0, notificationChannels: 1 },
      currentPeriodEnd: null,
      updatedAt: null,
    });
    apiMock.listNotificationChannels.mockResolvedValue([
      {
        ...channel,
        provider_code: "email",
        destination: "security@example.com",
        enabled: false,
      },
    ]);
    render(<NotificationsPanel organizationId="org-1" />);

    expect(
      (await screen.findByRole("link", {
        name: "Email alerts require the Essential plan.",
      })).getAttribute("href"),
    ).toBe("/dashboard/plan");
    expect(screen.getByRole("button", { name: "Send test" })).toHaveProperty(
      "disabled",
      true,
    );
    expect(screen.getByRole("button", { name: "Enable" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("hides channel management controls for read-only members", async () => {
    apiMock.getNotificationAccess.mockResolvedValue({ canManage: false });
    render(<NotificationsPanel organizationId="org-1" />);
    expect((await screen.findAllByText("Slack alerts")).length).toBeGreaterThan(0);
    expect(screen.queryByLabelText("Channel name")).toBeNull();
    expect(screen.queryByRole("button", { name: "Send test" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  });

  it("keeps notifications usable and disables email if the plan endpoint fails", async () => {
    const user = userEvent.setup();
    apiMock.getPlan.mockRejectedValue(new Error("plan unavailable"));
    apiMock.listNotificationProviders.mockResolvedValue([
      {
        providerCode: "slack",
        displayName: "Slack",
        helpText: "Incoming webhook from your Slack app settings.",
      },
      {
        providerCode: "email",
        displayName: "Email",
        helpText: "Send alerts to an email address. Delivery is powered by Resend.",
      },
    ]);
    render(<NotificationsPanel organizationId="org-1" />);
    expect((await screen.findAllByText("Slack alerts")).length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Channel name")).toBeTruthy();
    await user.click(screen.getByRole("combobox", { name: "Provider" }));
    expect(await screen.findByRole("option", { name: "Slack" })).toBeTruthy();
    const emailOption = screen.getByRole("option", { name: /Email/ });
    expect(emailOption.getAttribute("aria-disabled")).toBe("true");
  });

  it("shows the plan channel limit instead of the add form when reached", async () => {
    apiMock.getPlan.mockResolvedValue({
      planCode: "free",
      planName: "Free",
      status: "active",
      source: "default",
      limits: { decoys: 3, notificationChannels: 1, activityRetentionDays: 7 },
      features: { activityExport: false, emailAlerts: false, investigations: false },
      usage: { decoys: 0, notificationChannels: 1 },
      currentPeriodEnd: null,
      updatedAt: null,
    });
    render(<NotificationsPanel organizationId="org-1" />);
    expect(
      await screen.findByText(
        "Your Free plan includes up to 1 notification channel(s). Remove one or upgrade to add another.",
      ),
    ).toBeTruthy();
    expect(screen.queryByLabelText("Channel name")).toBeNull();
    expect(screen.getByText("1 / 1")).toBeTruthy();
  });
});
