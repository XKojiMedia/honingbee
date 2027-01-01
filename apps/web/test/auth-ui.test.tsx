// @vitest-environment jsdom
import "./setup-ui";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../src/App";
import { AppProviders } from "../src/providers";

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

describe("Better Auth UI auth routes", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/auth/sign-in");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = requestUrl(input);
        if (url.endsWith("/api/auth/get-session")) {
          return new Response("null", {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }
        return new Response(JSON.stringify({ error: "unexpected request" }), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends a signed-out invitation link through sign-in with a return URL", async () => {
    window.history.replaceState({}, "", "/auth/accept-invitation?invitationId=inv-123");
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    );

    await waitFor(() => expect(window.location.pathname).toBe("/auth/sign-in"));
    expect(window.location.search).toBe(
      "?redirectTo=%2Fauth%2Faccept-invitation%3FinvitationId%3Dinv-123",
    );
  });

  it("redirects a signed-out dashboard visit to sign-in with a dashboard return URL", async () => {
    window.history.replaceState({}, "", "/dashboard");
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    );

    await waitFor(() =>
      expect(window.location.pathname).toBe("/auth/sign-in"),
    );
    expect(window.location.search).toBe("?redirectTo=%2Fdashboard");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Continue with Google/ })).toBeTruthy(),
    );
  });

  it("renders Google sign-in and redirects sign-up to the Google-only sign-in view", async () => {
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    );

    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Continue with Google/ })).toBeTruthy(),
    );
    expect(screen.getByText("Practical security for small businesses.")).toBeTruthy();
    expect(screen.queryByLabelText("Password", { exact: true })).toBeNull();

    window.history.pushState({}, "", "/auth/sign-up");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await waitFor(() => expect(window.location.pathname).toBe("/auth/sign-in"));
  });
});
