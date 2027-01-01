// @vitest-environment jsdom
import "./setup-ui";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { InvestigationsPanel } from "../src/components/InvestigationsPanel";

const apiMock = vi.hoisted(() => ({
  getPlan: vi.fn(),
  listInvestigations: vi.fn(),
  getInvestigation: vi.fn(),
  updateInvestigation: vi.fn(),
}));

vi.mock("../src/api", () => ({ api: apiMock }));

const listItem = {
  id: "inv-1",
  organization_id: "org-1",
  credential_id: "cred-1",
  honeytoken_name: "Docs token",
  title: "Decoy key used: Docs token",
  description: null,
  status: "open" as const,
  severity: "high" as const,
  confidence: "medium" as const,
  classification: null,
  event_count: 2,
  last_event_at: "2026-12-27T01:00:00.000Z",
  opened_at: "2026-12-27T00:30:00.000Z",
  resolved_at: null,
  created_at: "2026-12-27T00:30:00.000Z",
  updated_at: "2026-12-27T01:00:00.000Z",
};

const detail = {
  ...listItem,
  canManage: true,
  events_truncated: false,
  events: [
    {
      id: "evt-1",
      occurred_at: "2026-12-27T00:30:00.000Z",
      received_at: "2026-12-27T00:31:00.000Z",
      service: "iam.amazonaws.com",
      operation: "ListUsers",
      outcome: "failure",
      source_ip: "203.0.113.10",
      region: "us-east-1",
      error_code: "AccessDenied",
      credential_id: "cred-1",
      honeytoken_name: "Docs token",
      relationship: "triggered",
    },
    {
      id: "evt-2",
      occurred_at: "2026-12-27T01:00:00.000Z",
      received_at: "2026-12-27T01:01:00.000Z",
      service: "s3.amazonaws.com",
      operation: "ListBuckets",
      outcome: "failure",
      source_ip: "198.51.100.7",
      region: "eu-west-1",
      error_code: "AccessDenied",
      credential_id: "cred-1",
      honeytoken_name: "Docs token",
      relationship: "related",
    },
  ],
};

describe("InvestigationsPanel", () => {
  beforeEach(() => {
    apiMock.getPlan.mockReset().mockResolvedValue({
      planCode: "essential",
      planName: "Essential",
      status: "active",
      source: "admin",
      limits: { decoys: 10, notificationChannels: 3, activityRetentionDays: 90 },
      features: { activityExport: true, emailAlerts: true, investigations: true },
      usage: { decoys: 0, notificationChannels: 0 },
      currentPeriodEnd: null,
      updatedAt: null,
    });
    apiMock.listInvestigations.mockReset().mockResolvedValue([listItem]);
    apiMock.getInvestigation.mockReset().mockResolvedValue(detail);
    apiMock.updateInvestigation.mockReset().mockImplementation(async (_org, _id, patch) => ({
      ...detail,
      ...patch,
    }));
  });

  it("lists investigations, shows the event timeline and updates status/classification/notes", async () => {
    const user = userEvent.setup();
    render(<InvestigationsPanel organizationId="org-1" />);

    expect(await screen.findByRole("heading", { name: "Investigations" })).toBeTruthy();
    expect(await screen.findByText(/2 events/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /Decoy key used: Docs token/ }));
    expect(await screen.findByText("Linked events")).toBeTruthy();
    expect(screen.getByText("ListUsers · iam.amazonaws.com")).toBeTruthy();
    expect(screen.getByText("ListBuckets · s3.amazonaws.com")).toBeTruthy();

    await user.click(screen.getByRole("combobox", { name: "Status" }));
    await user.click(await screen.findByRole("option", { name: "Resolved" }));
    await waitFor(() =>
      expect(apiMock.updateInvestigation).toHaveBeenCalledWith("org-1", "inv-1", {
        status: "resolved",
      }),
    );
    expect(await screen.findByText("Investigation updated.")).toBeTruthy();

    await user.click(screen.getByRole("combobox", { name: "Classification" }));
    await user.click(await screen.findByRole("option", { name: "Test" }));
    await waitFor(() =>
      expect(apiMock.updateInvestigation).toHaveBeenCalledWith("org-1", "inv-1", {
        classification: "test",
      }),
    );

    await user.type(screen.getByLabelText("Notes"), "Checked repo and rotated key");
    await user.click(screen.getByRole("button", { name: "Save notes" }));
    await waitFor(() =>
      expect(apiMock.updateInvestigation).toHaveBeenCalledWith("org-1", "inv-1", {
        description: "Checked repo and rotated key",
      }),
    );
  });

  it("shows a note when the linked-event timeline is truncated", async () => {
    apiMock.getInvestigation.mockResolvedValue({
      ...detail,
      event_count: 5000,
      events_truncated: true,
    });
    const user = userEvent.setup();
    render(<InvestigationsPanel organizationId="org-1" />);
    await screen.findByRole("heading", { name: "Investigations" });
    await user.click(
      await screen.findByRole("button", { name: /Decoy key used: Docs token/ }),
    );
    expect(
      await screen.findByText("Showing the latest 2 of 5000 events."),
    ).toBeTruthy();
  });

  it("filters the list by status", async () => {
    const user = userEvent.setup();
    render(<InvestigationsPanel organizationId="org-1" />);
    await screen.findByRole("heading", { name: "Investigations" });
    await user.click(screen.getByRole("combobox", { name: "Status filter" }));
    await user.click(await screen.findByRole("option", { name: "Open" }));
    await waitFor(() =>
      expect(apiMock.listInvestigations).toHaveBeenLastCalledWith("org-1", "open"),
    );
  });

  it("shows an upgrade gate on the Free plan without loading cases", async () => {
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
    render(<InvestigationsPanel organizationId="org-1" />);

    expect(
      await screen.findByText("Investigations are part of Essential"),
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "View plans" }).getAttribute("href"),
    ).toBe("/dashboard/plan");
    expect(apiMock.listInvestigations).not.toHaveBeenCalled();
  });

  it("shows read-only controls for members", async () => {
    apiMock.getInvestigation.mockResolvedValue({ ...detail, canManage: false });
    render(<InvestigationsPanel organizationId="org-1" />);
    await screen.findByRole("heading", { name: "Investigations" });
    expect(
      await screen.findByText(
        "Only organization owners and admins can update investigations.",
      ),
    ).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Status" })).toHaveProperty(
      "disabled",
      true,
    );
    expect(screen.getByLabelText("Notes")).toHaveProperty("disabled", true);
    expect(screen.queryByRole("button", { name: "Save notes" })).toBeNull();
    expect(screen.getByText("Linked events")).toBeTruthy();
  });
});
