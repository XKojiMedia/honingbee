// @vitest-environment jsdom
import "./setup-ui";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../src/App";

const { apiMock, setActiveOrganization } = vi.hoisted(() => ({
  apiMock: {
    getMe: vi.fn(),
    getPlan: vi.fn(),
    listHoneytokens: vi.fn(),
    listCredentials: vi.fn(),
    listEvents: vi.fn(),
    getChecklist: vi.fn(),
  },
  setActiveOrganization: vi.fn(),
}));

vi.mock("../src/api", () => ({
  API_BASE_URL: "http://localhost:3000",
  api: apiMock,
}));

vi.mock("@better-auth-ui/react", () => ({
  useSession: () => ({
    data: {
      user: { id: "user-1", name: "Owner", email: "owner@example.com" },
      session: { id: "session-1", activeOrganizationId: "org-1" },
    },
  }),
}));

vi.mock("@better-auth-ui/react/plugins/organization", () => ({
  useListOrganizations: () => ({
    data: [{ id: "org-1", name: "Acme Inc", slug: "acme-inc" }],
    isPending: false,
  }),
  useActiveOrganization: () => ({
    data: { id: "org-1", name: "Acme Inc", slug: "acme-inc" },
  }),
  useSetActiveOrganization: () => ({
    mutate: setActiveOrganization,
  }),
}));

vi.mock("../src/components/auth/organization/organization-switcher", () => ({
  OrganizationSwitcher: () => <div data-testid="organization-switcher">Acme Inc</div>,
}));

vi.mock("../src/components/auth/user/user-button", () => ({
  UserButton: () => <button type="button">Account menu</button>,
}));

vi.mock("../src/components/auth/organization/create-organization-dialog", () => ({
  CreateOrganizationDialog: () => null,
}));

vi.mock("../src/components/auth/auth", () => ({ Auth: () => null }));
vi.mock("../src/components/auth/settings/settings", () => ({ Settings: () => null }));
vi.mock("../src/components/auth/organization/organization", () => ({ Organization: () => null }));

describe("workspace app shell", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/dashboard");
    setActiveOrganization.mockReset();
    apiMock.getMe.mockReset().mockResolvedValue({ isPlatformAdmin: false });
    apiMock.getPlan.mockReset().mockResolvedValue({
      planCode: "free",
      planName: "Free",
      status: "active",
      source: "default",
      limits: { decoys: 3, notificationChannels: 1, activityRetentionDays: 7 },
      features: { activityExport: false, emailAlerts: false, investigations: false },
      pricing: { currency: "eur", monthlyAmountCents: 3900, yearlyAmountCents: 39000 },
      usage: { decoys: 0, notificationChannels: 0 },
      currentPeriodEnd: null,
      updatedAt: null,
      billingAvailable: false,
      canManageBilling: true,
    });
    apiMock.listHoneytokens.mockReset().mockResolvedValue([]);
    apiMock.listCredentials.mockReset().mockResolvedValue([]);
    apiMock.listEvents.mockReset().mockResolvedValue([]);
    apiMock.getChecklist.mockReset().mockResolvedValue({
      canManage: true,
      sections: [],
      profile: null,
      suggested_focus: [],
    });
  });

  it("switches between honeytokens and detection events and reflects the tab in the URL", async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Acme Inc" })).toBeTruthy();
    expect(await screen.findByText(/Signed in as owner@example.com/)).toBeTruthy();
    expect(screen.getByTestId("organization-switcher")).toBeTruthy();
    await waitFor(() => expect(apiMock.listHoneytokens).toHaveBeenCalledWith("org-1"));

    await user.click(screen.getByRole("tab", { name: "Activity" }));
    await waitFor(() =>
      expect(apiMock.listEvents).toHaveBeenCalledWith("org-1", { limit: 50 }),
    );
    expect(await screen.findByText("No activity yet.")).toBeTruthy();
    expect(window.location.pathname).toBe("/dashboard/activity");

    await user.click(screen.getByRole("tab", { name: "Decoys" }));
    await waitFor(() => expect(window.location.pathname).toBe("/dashboard"));
  });

  it("opens a workspace tab directly from its URL", async () => {
    window.history.replaceState({}, "", "/dashboard/checklist");
    render(<App />);

    await waitFor(() => expect(apiMock.getChecklist).toHaveBeenCalledWith("org-1"));
    expect(window.location.pathname).toBe("/dashboard/checklist");
  });

  it("links the Essential investigations badge to the plans page on Free", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("heading", { name: "Acme Inc" });
    const upgradeLink = await screen.findByRole("link", { name: /Investigations/ });
    expect(upgradeLink.textContent).toContain("Essential");
    expect(upgradeLink.getAttribute("href")).toBe("/dashboard/plan");
    await user.click(upgradeLink);
    await waitFor(() => expect(window.location.pathname).toBe("/dashboard/plan"));
    expect(
      await screen.findByRole("heading", { name: "Plan and billing" }),
    ).toBeTruthy();
  });

  it("shows the upgrade gate when opening an investigations URL on Free", async () => {
    window.history.replaceState({}, "", "/dashboard/investigations");
    render(<App />);
    expect(
      await screen.findByText("Investigations are part of Essential"),
    ).toBeTruthy();
  });

  it("shows not found for an unknown workspace URL", async () => {
    window.history.replaceState({}, "", "/dashboard/unknown");
    render(<App />);

    expect(await screen.findByText("Page not found")).toBeTruthy();
  });
});
