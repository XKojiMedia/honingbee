// @vitest-environment jsdom
import "./setup-ui";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OrganizationsPlansPanel } from "../src/components/OrganizationsPlansPanel";

const apiMock = vi.hoisted(() => ({
  listAdminOrganizations: vi.fn(),
  updateOrganizationPlan: vi.fn(),
}));

vi.mock("../src/api", () => ({ api: apiMock }));

const organization = {
  organizationId: "org-1",
  organizationName: "Acme BV",
  organizationSlug: "acme-bv",
  organizationCreatedAt: "2027-01-01T09:00:00.000Z",
  planCode: "free" as const,
  planName: "Free",
  status: "active",
  source: "default",
  limits: { decoys: 3, notificationChannels: 1, activityRetentionDays: 7 },
  usage: { decoys: 1, notificationChannels: 1 },
  currentPeriodEnd: null,
  updatedAt: null,
};

describe("OrganizationsPlansPanel", () => {
  beforeEach(() => {
    apiMock.listAdminOrganizations.mockReset().mockResolvedValue([organization]);
    apiMock.updateOrganizationPlan.mockReset().mockResolvedValue({
      ...organization,
      planCode: "essential",
      planName: "Essential",
      source: "admin",
      limits: { decoys: 10, notificationChannels: 3, activityRetentionDays: 90 },
    });
  });

  it("lists organizations and assigns a plan", async () => {
    const user = userEvent.setup();
    render(<OrganizationsPlansPanel />);

    expect(await screen.findByText("Acme BV")).toBeTruthy();
    expect(
      screen.getByText("Limits: 3 decoys · 1 channels · 7-day activity history"),
    ).toBeTruthy();
    expect(screen.getByText("In use: 1 decoys · 1 channels")).toBeTruthy();

    await user.click(screen.getByRole("combobox", { name: "Plan" }));
    await user.click(await screen.findByRole("option", { name: "Essential" }));
    await user.click(screen.getByRole("button", { name: "Save plan" }));
    await waitFor(() =>
      expect(apiMock.updateOrganizationPlan).toHaveBeenCalledWith("org-1", "essential"),
    );
    expect(await screen.findByText("Plan updated.")).toBeTruthy();
    expect(
      screen.getByText("Limits: 10 decoys · 3 channels · 90-day activity history"),
    ).toBeTruthy();
  });
});
