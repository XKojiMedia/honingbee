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
      limits: { decoys: 3, notificationChannels: 1, activityRetentionDays: 7 },
    });
    apiMock.listHoneytokens.mockReset().mockResolvedValue([]);
    apiMock.listCredentials.mockReset().mockResolvedValue([]);
    apiMock.listEvents.mockReset().mockResolvedValue([]);
    apiMock.getChecklist.mockReset().mockResolvedValue({ canManage: true, sections: [] });
  });

  it("switches between honeytokens and detection events for the active organization", async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Acme Inc" })).toBeTruthy();
    expect(await screen.findByText(/Signed in as owner@example.com/)).toBeTruthy();
    expect(screen.getByTestId("organization-switcher")).toBeTruthy();
    await waitFor(() => expect(apiMock.listHoneytokens).toHaveBeenCalledWith("org-1"));

    await user.click(screen.getByRole("tab", { name: "Activity" }));
    await waitFor(() => expect(apiMock.listEvents).toHaveBeenCalledWith("org-1"));
    expect(await screen.findByText("No activity yet.")).toBeTruthy();
  });
});
