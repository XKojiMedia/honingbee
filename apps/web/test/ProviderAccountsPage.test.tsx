// @vitest-environment jsdom
import "./setup-ui";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProviderAccountsPage } from "../src/components/ProviderAccountsPage";

const apiMock = vi.hoisted(() => ({
  listProviderAccounts: vi.fn(),
  registerProviderAccount: vi.fn(),
  updateProviderAccount: vi.fn(),
}));

vi.mock("../src/api", async () => {
  const actual = await vi.importActual<typeof import("../src/api")>("../src/api");
  return { ...actual, api: apiMock };
});

const account = {
  id: "account-1",
  provider_code: "aws",
  provider_name: "Amazon Web Services",
  external_id: "111122223333",
  name: "Honeytoken account 1",
  status: "active" as const,
  capacity_limit: 100,
  allocated_count: 10,
  metadata: { roleArn: "arn:aws:iam::111122223333:role/HoneytokenProvisioningRole" },
  created_at: "2026-12-26T10:00:00.000Z",
  updated_at: "2026-12-26T10:00:00.000Z",
};

describe("ProviderAccountsPage", () => {
  beforeEach(() => {
    Object.values(apiMock).forEach((fn) => fn.mockReset());
    apiMock.listProviderAccounts.mockResolvedValue([account]);
    apiMock.registerProviderAccount.mockResolvedValue({
      ...account,
      id: "account-2",
      external_id: "444455556666",
    });
    apiMock.updateProviderAccount.mockResolvedValue({ ...account, status: "maintenance" });
  });

  it("lists accounts, updates status, and registers a new account", async () => {
    const user = userEvent.setup();
    render(<ProviderAccountsPage />);

    expect(await screen.findByText("Honeytoken account 1")).toBeTruthy();
    expect(screen.getByText("10 of 100 in use")).toBeTruthy();

    await user.click(screen.getByRole("combobox", { name: "Status" }));
    await user.click(await screen.findByRole("option", { name: "Maintenance" }));
    await waitFor(() =>
      expect(apiMock.updateProviderAccount).toHaveBeenCalledWith("account-1", {
        status: "maintenance",
      }),
    );

    await user.type(screen.getByPlaceholderText("123456789012"), "444455556666");
    await user.type(screen.getByPlaceholderText("Decoy account 1"), "Second account");
    await user.click(screen.getByRole("button", { name: "Add account" }));
    await waitFor(() =>
      expect(apiMock.registerProviderAccount).toHaveBeenCalledWith(
        expect.objectContaining({
          providerCode: "aws",
          externalId: "444455556666",
          name: "Second account",
          capacityLimit: 3750,
        }),
      ),
    );
  });
});
