// @vitest-environment jsdom
import "./setup-ui";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../src/App";
import { AppProviders } from "../src/providers";
import { ApiError } from "../src/api";
import { errorMessage } from "../src/components/Common";

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

describe("localization", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/auth/sign-in");
    document.cookie = "honingbee_locale=; Max-Age=0; path=/";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        if (requestUrl(input).endsWith("/api/auth/get-session")) {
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
    document.cookie = "honingbee_locale=; Max-Age=0; path=/";
    document.documentElement.lang = "en";
  });

  it("renders the public landing page at root immediately without waiting for the auth session", () => {
    window.history.replaceState({}, "", "/");
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    );

    expect(
      screen.getByRole("heading", {
        name: "Practical security for small businesses.",
        level: 1,
      }),
    ).toBeTruthy();
    expect(screen.queryByText("Loading your workspace…")).toBeNull();
  });

  it("shows the public landing page at root for signed-out visitors", async () => {
    window.history.replaceState({}, "", "/");
    const user = userEvent.setup();
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    );

    expect(
      await screen.findByRole("heading", {
        name: "Practical security for small businesses.",
        level: 1,
      }),
    ).toBeTruthy();
    expect(
      screen.getByText("Everything you need to cover the security basics"),
    ).toBeTruthy();
    expect(screen.getByText("A practical security checklist")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Simple pricing" })).toBeTruthy();
    expect(screen.queryByText(/AWS/)).toBeNull();
    expect(screen.getByRole("link", { name: "Contact us" }).getAttribute("href")).toContain(
      "mailto:info@honingbee.com",
    );
    expect(screen.getByRole("heading", { name: "How it works" })).toBeTruthy();
    await user.click(screen.getByRole("link", { name: "Get started with Google" }));
    expect(window.location.pathname).toBe("/auth/sign-in");
  });

  it("switches the auth UI to Dutch, persists the cookie, and maps API errors", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    );

    await waitFor(() =>
      expect(screen.getByText("Practical security for small businesses.")).toBeTruthy(),
    );
    expect(screen.getByRole("button", { name: /Continue with Google/ })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Language" }));
    expect(await screen.findByText("Praktische beveiliging voor het mkb.")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Doorgaan met Google/ })).toBeTruthy();
    expect(document.cookie).toContain("honingbee_locale=nl");
    expect(document.documentElement.lang).toBe("nl-NL");
    expect(errorMessage(new ApiError("raw", "permission_denied", 403))).toBe(
      "Je hebt geen toestemming om dit te doen.",
    );

    await user.click(screen.getByRole("button", { name: "Taal" }));
    expect(await screen.findByText("Practical security for small businesses.")).toBeTruthy();
    expect(document.cookie).toContain("honingbee_locale=en");
  });
});
