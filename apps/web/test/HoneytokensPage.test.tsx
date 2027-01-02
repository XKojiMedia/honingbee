// @vitest-environment jsdom
import "./setup-ui";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HoneytokensPage } from "../src/components/HoneytokensPage";

const apiMock = vi.hoisted(() => ({
  getPlan: vi.fn(),
  listHoneytokens: vi.fn(),
  createHoneytoken: vi.fn(),
  updateHoneytoken: vi.fn(),
  listCredentials: vi.fn(),
  createCredential: vi.fn(),
  revealCredential: vi.fn(),
  rotateCredential: vi.fn(),
  revokeCredential: vi.fn(),
}));

vi.mock("../src/api", () => ({ api: apiMock }));

const token = {
  id: "token-1",
  organization_id: "org-1",
  name: "Token One",
  description: "Docs repo token",
  status: "active" as const,
  placement_type: "git_repository",
  placement_description: "Docs repo",
  tags: ["docs"],
  created_at: "2026-12-26T10:00:00.000Z",
  updated_at: "2026-12-26T10:00:00.000Z",
  archived_at: null,
};

const credential = {
  id: "cred-1",
  organization_id: "org-1",
  honeytoken_id: "token-1",
  provider_account_id: "account-1",
  credential_type: "aws_iam_access_key",
  provider_resource_id: "ht-cred-1",
  status: "active",
  generation: 1,
  provisioned_at: "2026-12-26T10:00:00.000Z",
  revoked_at: null,
  metadata: {},
  created_at: "2026-12-26T10:00:00.000Z",
  updated_at: "2026-12-26T10:00:00.000Z",
};

function accessResult(value: string, generation = 1) {
  return {
    credential: { ...credential, generation },
    secrets: [{ type: "aws_secret_access_key", value }],
    detectionIdentifiers: [{ type: "aws_access_key_id", value: "AKIATESTREVEAL" }],
  };
}

describe("HoneytokensPage", () => {
  beforeEach(() => {
    Object.values(apiMock).forEach((fn) => fn.mockReset());
    apiMock.getPlan.mockResolvedValue({
      planCode: "free",
      planName: "Free",
      limits: { decoys: 3, notificationChannels: 1, activityRetentionDays: 7 },
    });
    apiMock.listHoneytokens.mockResolvedValue([token]);
    apiMock.listCredentials.mockResolvedValue([credential]);
    apiMock.createHoneytoken.mockResolvedValue({
      ...token,
      id: "token-2",
      name: "New token",
      description: null,
      placement_type: null,
      placement_description: null,
      tags: [],
    });
    apiMock.createCredential.mockResolvedValue({
      ...accessResult("new-key-secret"),
      credential: { ...credential, id: "cred-new", honeytoken_id: "token-2" },
    });
    apiMock.revealCredential.mockResolvedValue(accessResult("revealed-secret"));
    apiMock.rotateCredential.mockResolvedValue(accessResult("rotated-secret", 2));
    apiMock.revokeCredential.mockResolvedValue({ ...credential, status: "revoked" });
  });

  it("creates a honeytoken and reveals a credential secret", async () => {
    const user = userEvent.setup();
    render(<HoneytokensPage organizationId="org-1" />);

    expect((await screen.findAllByText("Token One")).length).toBeGreaterThan(0);
    expect(await screen.findByText(/Version 1/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Generate AWS key" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "New decoy" }));
    await user.type(screen.getByPlaceholderText("reporting-sync"), "New token");
    await user.click(screen.getByRole("button", { name: "Create decoy" }));
    await waitFor(() =>
      expect(apiMock.createHoneytoken).toHaveBeenCalledWith("org-1", {
        name: "New token",
        description: null,
        placementType: null,
        placementDescription: null,
        tags: [],
      }),
    );
    await waitFor(() =>
      expect(apiMock.createCredential).toHaveBeenCalledWith("org-1", "token-2"),
    );
    expect((await screen.findAllByText(/new-key-secret/)).length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "Done" }));

    await user.click(screen.getByRole("button", { name: "Show key" }));
    expect((await screen.findAllByText(/revealed-secret/)).length).toBeGreaterThan(0);
    expect(apiMock.revealCredential).toHaveBeenCalledWith("org-1", "cred-1");
  });

  it("suggests realistic names, placement hints and copyable snippets", async () => {
    const user = userEvent.setup();
    render(<HoneytokensPage organizationId="org-1" />);
    expect((await screen.findAllByText("Token One")).length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: "New decoy" }));
    const nameInput = screen.getByLabelText("Name");
    await user.click(screen.getByRole("button", { name: "media-backup" }));
    expect((nameInput as HTMLInputElement).value).toBe("media-backup");
    await user.click(screen.getByRole("combobox", { name: /Location/ }));
    await user.click(await screen.findByRole("option", { name: "Git repository" }));
    expect(
      screen.getByText(/Place it in a `\.env` or config file in a private repository/),
    ).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(screen.getByRole("button", { name: "Show key" }));
    expect(await screen.findByText("Where to plant it")).toBeTruthy();
    expect(screen.getAllByText(/aws_access_key_id = AKIATESTREVEAL/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Protected GitHub Environment/)).toBeTruthy();
    expect(screen.getByText(/GitHub secret scanning or push protection/)).toBeTruthy();
  });

  it("disables creating at three decoys and refreshes after a limit 409", async () => {
    const user = userEvent.setup();
    const threeTokens = [0, 1, 2].map((index) => ({
      ...token,
      id: `token-${index + 1}`,
      name: `Token ${index + 1}`,
    }));
    apiMock.listHoneytokens.mockResolvedValue(threeTokens);
    render(<HoneytokensPage organizationId="org-1" />);
    expect(await screen.findByText(/limit of 3 decoys/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "New decoy" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it("allows more than three decoys on the Essential plan", async () => {
    const threeTokens = [0, 1, 2].map((index) => ({
      ...token,
      id: `token-${index + 1}`,
      name: `Token ${index + 1}`,
    }));
    apiMock.getPlan.mockResolvedValue({
      planCode: "essential",
      planName: "Essential",
      limits: { decoys: 10, notificationChannels: 3, activityRetentionDays: 90 },
    });
    apiMock.listHoneytokens.mockResolvedValue(threeTokens);
    render(<HoneytokensPage organizationId="org-1" />);
    await screen.findByText(/Version 1/);
    await waitFor(() =>
      expect((screen.getByRole("button", { name: "New decoy" }) as HTMLButtonElement).disabled).toBe(
        false,
      ),
    );
    expect(screen.queryByText(/limit of 3 decoys/)).toBeNull();
  });

  it("refreshes decoys when create returns a stale 409 limit error", async () => {
    const user = userEvent.setup();
    apiMock.listHoneytokens
      .mockResolvedValueOnce([token])
      .mockResolvedValueOnce([
        token,
        { ...token, id: "token-2", name: "Token Two" },
        { ...token, id: "token-3", name: "Token Three" },
      ]);
    apiMock.createHoneytoken.mockRejectedValueOnce(
      Object.assign(new Error("Organizations can have at most 3 decoys"), {
        code: "honeytoken_limit_reached",
      }),
    );
    render(<HoneytokensPage organizationId="org-1" />);
    await screen.findByText(/Version 1/);
    await user.click(screen.getByRole("button", { name: "New decoy" }));
    await user.type(screen.getByPlaceholderText("reporting-sync"), "Too many");
    await user.click(screen.getByRole("button", { name: "Create decoy" }));
    expect(await screen.findByText(/limit of 3 decoys/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "New decoy" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it("confirms before rotating or revoking a credential", async () => {
    const user = userEvent.setup();
    render(<HoneytokensPage organizationId="org-1" />);
    await screen.findByText(/Version 1/);

    await user.click(screen.getByRole("button", { name: "Replace key" }));
    expect(await screen.findByText("Replace this AWS key?")).toBeTruthy();
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Replace key" }),
    );
    await waitFor(() =>
      expect(apiMock.rotateCredential).toHaveBeenCalledWith("org-1", "cred-1"),
    );
    expect((await screen.findAllByText(/rotated-secret/)).length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "Done" }));

    await user.click(screen.getByRole("button", { name: "Delete key" }));
    expect(await screen.findByText("Delete this AWS key?")).toBeTruthy();
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete key" }),
    );
    await waitFor(() =>
      expect(apiMock.revokeCredential).toHaveBeenCalledWith("org-1", "cred-1"),
    );
  });
});
