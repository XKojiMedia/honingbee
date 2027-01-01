// @vitest-environment jsdom
import "./setup-ui";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PlanPanel } from "../src/components/PlanPanel";

const apiMock = vi.hoisted(() => ({
  getPlan: vi.fn(),
  createBillingCheckout: vi.fn(),
  createBillingPortal: vi.fn(),
}));

vi.mock("../src/api", () => ({ api: apiMock }));

const freePlan = {
  planCode: "free",
  planName: "Free",
  status: "active",
  source: "default",
  limits: { decoys: 3, notificationChannels: 1, activityRetentionDays: 7 },
  features: { activityExport: false, emailAlerts: false, investigations: false },
  pricing: { currency: "eur", monthlyAmountCents: 3900, yearlyAmountCents: 39000 },
  usage: { decoys: 1, notificationChannels: 1 },
  currentPeriodEnd: null,
  updatedAt: null,
  billingAvailable: true,
  canManageBilling: true,
};

const essentialPlan = {
  ...freePlan,
  planCode: "essential",
  planName: "Essential",
  source: "billing",
  limits: { decoys: 10, notificationChannels: 3, activityRetentionDays: 90 },
  features: { activityExport: true, emailAlerts: true, investigations: true },
  currentPeriodEnd: "2027-02-01T10:00:00.000Z",
};

describe("PlanPanel", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/");
    apiMock.getPlan.mockReset().mockResolvedValue(freePlan);
    apiMock.createBillingCheckout.mockReset().mockResolvedValue({
      url: "https://checkout.stripe.com/c/pay/cs_test_1",
    });
    apiMock.createBillingPortal.mockReset().mockResolvedValue({
      url: "https://billing.stripe.com/session/bps_1",
    });
  });

  it("shows Free limits and starts Checkout for monthly/yearly upgrades", async () => {
    const user = userEvent.setup();
    const assign = vi.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, assign },
    });
    try {
      render(<PlanPanel organizationId="org-1" />);
      expect(await screen.findByRole("heading", { name: "Plan and billing" })).toBeTruthy();
      expect(screen.getByText("1 of 3 decoys")).toBeTruthy();
      expect(screen.getByText("1 of 1 notification channels")).toBeTruthy();
      expect(screen.getByText("7 days of activity history")).toBeTruthy();
      expect(screen.getAllByText("Not included")).toHaveLength(3);
      expect(screen.getByText("Email alerts")).toBeTruthy();
      expect(screen.getByText("Investigations")).toBeTruthy();
      expect(screen.getByText("10 decoys (up from 3)")).toBeTruthy();
      expect(screen.getByText("Save €78 with yearly billing")).toBeTruthy();
      expect(screen.getByText(/€39 \/ month/)).toBeTruthy();
      expect(screen.getByText(/€390 \/ year/)).toBeTruthy();
      expect(screen.getByRole("link", { name: "Contact us" }).getAttribute("href")).toContain(
        "mailto:info@honingbee.com",
      );

      await user.click(screen.getByRole("button", { name: "Upgrade monthly" }));
      await waitFor(() =>
        expect(apiMock.createBillingCheckout).toHaveBeenCalledWith("org-1", "monthly"),
      );
      expect(assign).toHaveBeenCalledWith("https://checkout.stripe.com/c/pay/cs_test_1");
    } finally {
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      });
    }
  });

  it("shows Essential usage and opens the billing portal for Stripe subscriptions", async () => {
    const user = userEvent.setup();
    apiMock.getPlan.mockResolvedValue(essentialPlan);
    const assign = vi.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, assign },
    });
    try {
      render(<PlanPanel organizationId="org-1" />);
      expect(await screen.findByText("90 days of activity history")).toBeTruthy();
      expect(screen.getAllByText("Included")).toHaveLength(3);
      await user.click(screen.getByRole("button", { name: "Manage billing" }));
      await waitFor(() => expect(apiMock.createBillingPortal).toHaveBeenCalledWith("org-1"));
      expect(assign).toHaveBeenCalledWith("https://billing.stripe.com/session/bps_1");
    } finally {
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      });
    }
  });

  it("explains when billing is not configured", async () => {
    apiMock.getPlan.mockResolvedValue({ ...freePlan, billingAvailable: false });
    render(<PlanPanel organizationId="org-1" />);
    expect(
      await screen.findByText(/Billing is not configured yet/),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Upgrade monthly" })).toBeNull();
  });

  it("hides billing actions for members and rejects untrusted redirects", async () => {
    const user = userEvent.setup();
    const assign = vi.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, assign },
    });
    try {
      apiMock.getPlan.mockResolvedValue({ ...freePlan, canManageBilling: false });
      const { unmount } = render(<PlanPanel organizationId="org-1" />);
      expect(
        await screen.findByText("Only organization owners and admins can change the plan."),
      ).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Upgrade monthly" })).toBeNull();
      unmount();

      apiMock.getPlan.mockResolvedValue(freePlan);
      apiMock.createBillingCheckout.mockResolvedValue({ url: "https://evil.example/pay" });
      render(<PlanPanel organizationId="org-1" />);
      await screen.findByRole("heading", { name: "Plan and billing" });
      await user.click(screen.getByRole("button", { name: "Upgrade monthly" }));
      expect(
        await screen.findByText("The billing provider returned an invalid redirect."),
      ).toBeTruthy();
      expect(assign).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      });
    }
  });
});
