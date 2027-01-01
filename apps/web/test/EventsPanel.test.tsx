// @vitest-environment jsdom
import "./setup-ui";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../src/api";
import { EventsPanel } from "../src/components/EventsPanel";

const { listEvents, exportEventsCsv, getEvent } = vi.hoisted(() => ({
  listEvents: vi.fn(),
  exportEventsCsv: vi.fn(),
  getEvent: vi.fn(),
}));

vi.mock("../src/api", () => ({
  ApiError: class ApiError extends Error {
    constructor(
      message: string,
      public readonly code: string,
      public readonly status: number,
    ) {
      super(message);
    }
  },
  api: {
    listEvents: (...args: unknown[]) => listEvents(...args),
    exportEventsCsv: (...args: unknown[]) => exportEventsCsv(...args),
    getEvent: (...args: unknown[]) => getEvent(...args),
  },
}));

const events = [
  {
    id: "evt-1",
    occurred_at: "2026-12-27T01:00:00.000Z",
    received_at: "2026-12-27T01:05:00.000Z",
    service: "iam.amazonaws.com",
    operation: "ListUsers",
    outcome: "failure" as const,
    source_ip: "203.0.113.10",
    region: "us-east-1",
    access_key_id: "AKIATESTONE",
    error_code: "AccessDenied",
    credential_id: "cred-1",
    honeytoken_name: "Docs token",
  },
  {
    id: "evt-2",
    occurred_at: "2026-12-27T00:30:00.000Z",
    received_at: "2026-12-27T00:35:00.000Z",
    service: "s3.amazonaws.com",
    operation: "ListBuckets",
    outcome: "success" as const,
    source_ip: "198.51.100.7",
    region: "us-west-2",
    access_key_id: "AKIATESTTWO",
    error_code: null,
    credential_id: "cred-2",
    honeytoken_name: "CI token",
  },
];

describe("EventsPanel", () => {
  beforeEach(() => {
    listEvents.mockReset();
    listEvents.mockResolvedValue(events);
    exportEventsCsv.mockReset();
    getEvent.mockReset();
    getEvent.mockResolvedValue({
      ...events[0],
      user_agent: "aws-cli/2.0",
      provider_event_id: "cloudtrail-event-1",
      principal_type: "IAMUser",
      request_id: "request-evt-1",
    });
  });

  it("renders events and filters by outcome and search query", async () => {
    const user = userEvent.setup();
    render(<EventsPanel organizationId="org-1" />);

    expect(await screen.findByText(/ListUsers/)).toBeTruthy();
    expect(screen.getByText(/ListBuckets/)).toBeTruthy();

    await user.click(screen.getByRole("combobox", { name: "Result" }));
    await user.click(await screen.findByRole("option", { name: "Succeeded" }));
    expect(screen.queryByText(/ListUsers/)).toBeNull();
    expect(screen.getByText(/ListBuckets/)).toBeTruthy();

    await user.click(screen.getByRole("combobox", { name: "Result" }));
    await user.click(await screen.findByRole("option", { name: "All results" }));
    await user.type(screen.getByLabelText("Search activity"), "Docs token");
    expect(screen.getByText(/ListUsers/)).toBeTruthy();
    expect(screen.queryByText(/ListBuckets/)).toBeNull();
  });

  it("shows an empty state and refreshes on demand", async () => {
    const user = userEvent.setup();
    listEvents.mockResolvedValueOnce([]);
    render(<EventsPanel organizationId="org-1" />);

    expect(await screen.findByText("No activity yet.")).toBeTruthy();
    expect(listEvents).toHaveBeenCalledWith("org-1", { limit: 50 });
    await user.click(screen.getByRole("button", { name: /Refresh/ }));
    await waitFor(() => expect(listEvents).toHaveBeenCalledTimes(2));
    expect(await screen.findByText(/ListUsers/)).toBeTruthy();
  });

  it("loads older events with the pagination cursor", async () => {
    const user = userEvent.setup();
    const firstPage = Array.from({ length: 50 }, (_, index) => ({
      ...events[0]!,
      id: `page-1-${index}`,
      occurred_at: `2026-12-27T01:${String(59 - index).padStart(2, "0")}:00.000Z`,
      operation: `Action ${index}`,
    }));
    const olderEvent = {
      ...events[0]!,
      id: "page-2-0",
      occurred_at: "2026-12-26T23:00:00.000Z",
      operation: "OlderAction",
    };
    listEvents.mockResolvedValueOnce(firstPage).mockResolvedValueOnce([olderEvent]);
    render(<EventsPanel organizationId="org-1" />);

    expect(await screen.findByText(/Action 0/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Load more" }));
    await waitFor(() =>
      expect(listEvents).toHaveBeenLastCalledWith("org-1", {
        limit: 50,
        before: firstPage[49]!.occurred_at,
        beforeId: firstPage[49]!.id,
      }),
    );
    expect(await screen.findByText(/OlderAction/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
  });

  it("opens the event detail dialog with safe context", async () => {
    const user = userEvent.setup();
    render(<EventsPanel organizationId="org-1" />);
    expect(await screen.findByText(/ListUsers/)).toBeTruthy();
    await user.click(
      screen.getByRole("button", { name: "View details for ListUsers" }),
    );
    await waitFor(() => expect(getEvent).toHaveBeenCalledWith("org-1", "evt-1"));
    expect(await screen.findByText("Event details")).toBeTruthy();
    expect(screen.getByText("IAMUser")).toBeTruthy();
    expect(screen.getByText("aws-cli/2.0")).toBeTruthy();
    expect(screen.getByText("cloudtrail-event-1")).toBeTruthy();
    expect(screen.getByText("request-evt-1")).toBeTruthy();
  });

  it("copies a sanitized AI prompt for the filtered activity", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    render(<EventsPanel organizationId="org-1" />);
    expect(await screen.findByText(/ListUsers/)).toBeTruthy();
    await user.click(screen.getByRole("combobox", { name: "Result" }));
    await user.click(await screen.findByRole("option", { name: "Succeeded" }));
    await user.click(screen.getByRole("button", { name: "Copy AI prompt" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(listEvents).toHaveBeenCalledWith("org-1", { limit: 50 });
    const copied = writeText.mock.calls[0]?.[0] as string;
    expect(copied).toContain("ListBuckets");
    expect(copied).not.toContain("ListUsers");
    expect(copied).not.toContain("198.51.100.7");
    expect(copied).not.toContain("AKIATESTTWO");
    expect(copied).toContain("https://honingbee.com/guides/incident-guidance.md");
  });

  it("shows the upgrade error when CSV export is not included", async () => {
    const user = userEvent.setup();
    exportEventsCsv.mockRejectedValue(
      new ApiError("requires Essential", "plan_upgrade_required", 403),
    );
    render(<EventsPanel organizationId="org-1" />);
    expect(await screen.findByText(/ListUsers/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Export CSV" }));
    await waitFor(() => expect(exportEventsCsv).toHaveBeenCalledWith("org-1"));
    expect(
      await screen.findByText("This feature is available on the Essential plan."),
    ).toBeTruthy();
  });
});
