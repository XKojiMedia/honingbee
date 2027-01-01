// @vitest-environment jsdom
import "./setup-ui";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ChecklistPanel } from "../src/components/ChecklistPanel";

const apiMock = vi.hoisted(() => ({
  getChecklist: vi.fn(),
  updateChecklistItem: vi.fn(),
}));

vi.mock("../src/api", () => ({ api: apiMock }));

function checklist(canManage = true) {
  return {
    canManage,
    sections: [
      {
        id: "accounts",
        items: [
          {
            item_id: "accounts-mfa",
            status: "todo" as const,
            note: null,
            updated_at: null,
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
  });

  it("renders items, updates status, and saves a note", async () => {
    const user = userEvent.setup();
    render(<ChecklistPanel organizationId="org-1" />);

    expect(await screen.findByRole("heading", { name: "Security checklist" })).toBeTruthy();
    expect(screen.getByText("Accounts and sign-in")).toBeTruthy();
    expect(screen.getByText("0 of 1 handled")).toBeTruthy();
    expect(screen.getByText("Self-assessed")).toBeTruthy();

    apiMock.updateChecklistItem.mockResolvedValueOnce({
      item_id: "accounts-mfa",
      status: "done",
      note: null,
      updated_at: "2027-01-01T10:00:00.000Z",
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
  });
});
