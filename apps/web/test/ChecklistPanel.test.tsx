// @vitest-environment jsdom
import "./setup-ui";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ChecklistPanel } from "../src/components/ChecklistPanel";

const apiMock = vi.hoisted(() => ({
  getChecklist: vi.fn(),
  updateChecklistItem: vi.fn(),
  updateChecklistProfile: vi.fn(),
}));

vi.mock("../src/api", () => ({ api: apiMock }));

function checklist(canManage = true) {
  return {
    canManage,
    profile: null,
    suggested_focus: [] as Array<{ item_id: string; reason_codes: string[] }>,
    sections: [
      {
        id: "accounts",
        items: [
          {
            item_id: "accounts-mfa",
            status: "todo" as const,
            note: null,
            updated_at: null,
            references: ["NCSC basisprincipe 4", "Cbw maatregel 8", "CIS 6.3, 6.4, 6.5"],
          },
        ],
      },
    ],
  };
}

describe("ChecklistPanel", () => {
  beforeEach(() => {
    apiMock.getChecklist.mockReset().mockResolvedValue(checklist());
    apiMock.updateChecklistItem.mockReset();
    apiMock.updateChecklistProfile.mockReset();
  });

  it("renders items, updates status, and saves a note", async () => {
    const user = userEvent.setup();
    render(<ChecklistPanel organizationId="org-1" />);

    expect(await screen.findByRole("heading", { name: "Security checklist" })).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Accounts and sign-in", level: 3 }),
    ).toBeTruthy();
    expect(screen.getByText("0 of 1 handled")).toBeTruthy();
    expect(screen.getByText("Self-assessed")).toBeTruthy();
    expect(
      screen.getByText(/NCSC basisprincipe 4 · Cbw maatregel 8 · CIS 6\.3, 6\.4, 6\.5/),
    ).toBeTruthy();
    expect(screen.getByText("Sources and scope")).toBeTruthy();

    apiMock.updateChecklistItem.mockResolvedValueOnce({
      item_id: "accounts-mfa",
      status: "done",
      note: null,
      updated_at: "2027-01-01T10:00:00.000Z",
      references: ["NCSC basisprincipe 4", "Cbw maatregel 8", "CIS 6.3, 6.4, 6.5"],
    });
    await user.click(
      screen.getByRole("combobox", {
        name: "Status: Turn on MFA for email and admin accounts",
      }),
    );
    await user.click(await screen.findByRole("option", { name: "Done" }));
    await waitFor(() =>
      expect(apiMock.updateChecklistItem).toHaveBeenCalledWith("org-1", "accounts-mfa", {
        status: "done",
      }),
    );
    expect(await screen.findByText("1 of 1 handled")).toBeTruthy();

    apiMock.updateChecklistItem.mockResolvedValueOnce({
      item_id: "accounts-mfa",
      status: "done",
      note: "Enabled with authenticator app",
      updated_at: "2027-01-01T10:05:00.000Z",
      references: ["NCSC basisprincipe 4", "Cbw maatregel 8", "CIS 6.3, 6.4, 6.5"],
    });
    await user.type(
      screen.getByLabelText("Note or evidence for Turn on MFA for email and admin accounts"),
      "Enabled with authenticator app",
    );
    await user.click(
      screen.getByRole("button", {
        name: "Save note for Turn on MFA for email and admin accounts",
      }),
    );
    await waitFor(() =>
      expect(apiMock.updateChecklistItem).toHaveBeenLastCalledWith("org-1", "accounts-mfa", {
        note: "Enabled with authenticator app",
      }),
    );
  });

  it("saves the optional organization profile in a dialog and highlights focus items", async () => {
    const user = userEvent.setup();
    const initial = checklist();
    initial.suggested_focus = [
      {
        item_id: "accounts-mfa",
        reason_codes: ["concern_stolen_credentials"],
      },
    ];
    apiMock.getChecklist.mockResolvedValue(initial);
    apiMock.updateChecklistProfile.mockResolvedValue({
      ...initial,
      profile: {
        sector: null,
        employee_band: null,
        tools: ["microsoft_365"],
        it_support: "none",
        concerns: [],
        cbw_status: null,
        crown_jewels: null,
        updated_at: "2027-01-01T10:00:00.000Z",
      },
      suggested_focus: [
        {
          item_id: "accounts-mfa",
          reason_codes: ["uses_microsoft_365", "concern_stolen_credentials"],
        },
      ],
    });

    render(<ChecklistPanel organizationId="org-1" />);
    expect(
      await screen.findByText(/Stolen credentials are a concern for you/),
    ).toBeTruthy();
    expect(screen.getByText("Suggested focus")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Organization profile" }));
    expect(
      await screen.findByText("Tell us about your organization (optional)"),
    ).toBeTruthy();
    await user.click(screen.getByRole("checkbox", { name: "Microsoft 365" }));
    expect(screen.getByRole("checkbox", { name: "AI coding agents" })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "GitHub or CI/CD workflows" })).toBeTruthy();
    await user.click(screen.getByRole("combobox", { name: "IT support" }));
    await user.click(await screen.findByRole("option", { name: "No IT support" }));
    await user.click(screen.getByRole("button", { name: "Save profile" }));
    await waitFor(() =>
      expect(apiMock.updateChecklistProfile).toHaveBeenCalledWith("org-1", {
        sector: null,
        employeeBand: null,
        tools: ["microsoft_365"],
        itSupport: "none",
        concerns: [],
        cbwStatus: null,
        crownJewels: null,
      }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(
      await screen.findByText(
        /You use Microsoft 365 · Stolen credentials are a concern for you/,
      ),
    ).toBeTruthy();
  });

  it("filters the checklist to suggested focus items and back", async () => {
    const user = userEvent.setup();
    const initial = checklist();
    initial.suggested_focus = [
      { item_id: "accounts-mfa", reason_codes: ["concern_stolen_credentials"] },
    ];
    initial.sections.push({
      id: "credentials",
      items: [
        {
          item_id: "cloud-keys",
          status: "todo" as const,
          note: null,
          updated_at: null,
          references: ["NCSC basisprincipe 4"],
        },
      ],
    });
    apiMock.getChecklist.mockResolvedValue(initial);
    render(<ChecklistPanel organizationId="org-1" />);

    expect(
      await screen.findByRole("heading", {
        name: "Turn on MFA for email and admin accounts",
        level: 4,
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", {
        name: "Remove unused API keys and app passwords",
        level: 4,
      }),
    ).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Show focus only (1)" }));
    expect(
      screen.getByRole("heading", {
        name: "Turn on MFA for email and admin accounts",
        level: 4,
      }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("heading", {
        name: "Remove unused API keys and app passwords",
        level: 4,
      }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: /Credentials and API keys/ }),
    ).toBeNull();

    await user.click(screen.getByRole("button", { name: "Show all items" }));
    expect(
      screen.getByRole("heading", {
        name: "Remove unused API keys and app passwords",
        level: 4,
      }),
    ).toBeTruthy();
  });

  it("copies an AI prompt with the current checklist context", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    render(<ChecklistPanel organizationId="org-1" />);

    expect(await screen.findByRole("heading", { name: "Security checklist" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Copy AI prompt" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const copied = writeText.mock.calls[0]?.[0] as string;
    expect(copied).toContain("Turn on MFA for email and admin accounts");
    expect(copied).toContain("https://honingbee.com/guides/security-checklist.md");
    expect(await screen.findByText("Copied")).toBeTruthy();
  });

  it("shows read-only controls to members", async () => {
    apiMock.getChecklist.mockResolvedValue(checklist(false));
    render(<ChecklistPanel organizationId="org-1" />);

    expect(
      await screen.findByText("You have read-only access to this checklist."),
    ).toBeTruthy();
    expect(
      screen.getByRole("combobox", {
        name: "Status: Turn on MFA for email and admin accounts",
      }),
    ).toHaveProperty("disabled", true);
    expect(
      screen.getByLabelText("Note or evidence for Turn on MFA for email and admin accounts"),
    ).toHaveProperty("disabled", true);
    await userEvent.setup().click(screen.getByRole("button", { name: "Organization profile" }));
    expect(await screen.findByText("Tell us about your organization (optional)")).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "Microsoft 365" })).toHaveProperty(
      "disabled",
      true,
    );
    expect(screen.queryByRole("button", { name: "Save profile" })).toBeNull();
  });
});
