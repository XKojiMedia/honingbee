import { expect, test } from "@playwright/test";
import {
  E2E_API_URL,
  E2E_HONEYTOKEN_NAME,
  E2E_ORGANIZATION_NAME,
  E2E_OWNER_EMAIL,
  E2E_OWNER_PASSWORD,
  E2E_WEB_URL,
} from "./config";
import { seedDetectionEvents } from "./seed";

test("browser smoke: auth, org, honeytoken, events, settings, mobile org menu, admin non-disclosure", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => consoleErrors.push(`PAGEERROR: ${error.message}`));

  await page.route("**/api/honeytokens/*/credentials", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const match = /\/api\/honeytokens\/([^/]+)\/credentials$/.exec(route.request().url());
    const honeytokenId = match?.[1] ?? "e2e-token";
    const now = new Date().toISOString();
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        credential: {
          id: "e2e-auto-credential",
          organization_id: "e2e-org",
          honeytoken_id: honeytokenId,
          provider_account_id: "e2e-account",
          credential_type: "aws_iam_access_key",
          provider_resource_id: null,
          status: "active",
          generation: 1,
          provisioned_at: now,
          revoked_at: null,
          metadata: {},
          created_at: now,
          updated_at: now,
        },
        secrets: [{ type: "aws_secret_access_key", value: "e2e-auto-secret" }],
        detectionIdentifiers: [{ type: "aws_access_key_id", value: "AKIAE2EAUTO" }],
      }),
    });
  });

  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: "Practical security for small businesses.",
      level: 1,
    }),
  ).toBeVisible();
  await expect(
    page.getByText("Everything you need to cover the security basics"),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "A practical security checklist" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Simple pricing" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Works with your AI assistant" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Explore AI assistant resources" }),
  ).toHaveAttribute("href", "/agents");
  await expect(page.getByRole("link", { name: "Open llms.txt" })).toHaveAttribute(
    "href",
    "/llms.txt",
  );
  await expect(page.getByRole("link", { name: "Contact us" })).toHaveAttribute(
    "href",
    /mailto:info@honingbee\.com/,
  );
  await expect(page.getByRole("link", { name: "Privacy policy" })).toHaveAttribute(
    "href",
    "/privacy",
  );
  await expect(page.getByRole("link", { name: "Terms of service" })).toHaveAttribute(
    "href",
    "/terms",
  );
  await expect(page.getByRole("link", { name: "AI assistants" })).toHaveAttribute(
    "href",
    "/agents",
  );
  await page.getByRole("link", { name: "Privacy policy" }).click();
  await expect(
    page.getByRole("heading", { name: "Privacy policy", level: 1 }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Terms of service" }).click();
  await expect(
    page.getByRole("heading", { name: "Terms of service", level: 1 }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Honingbee home" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole("link", { name: "AI assistants" }).click();
  await expect(
    page.getByRole("heading", { name: "Honingbee for AI assistants", level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /honingbee-setup/ })).toHaveAttribute(
    "href",
    "/skills/honingbee-setup/SKILL.md",
  );
  await page.getByRole("link", { name: "Honingbee home" }).click();
  await expect(page).toHaveURL(/\/$/);

  for (const [path, expected] of [
    ["/llms.txt", "https://honingbee.com/guides/security-checklist.md"],
    ["/llms-full.txt", "# Honingbee security checklist"],
    ["/guides/product-overview.md", "## Current scope and limits"],
    ["/guides/security-checklist.md", "`accounts-mfa`"],
    ["/guides/endpoint-security-guidebook.md", "## 3. Decoys on endpoints"],
    ["/guides/incident-guidance.md", "## Incident summary template"],
    ["/prompts.md", "## Safety and citation rules"],
    ["/skills/honingbee-setup/SKILL.md", "name: honingbee-setup"],
  ] as const) {
    const response = await page.request.get(`${E2E_WEB_URL}${path}`);
    expect(response.status(), path).toBe(200);
    expect(await response.text(), path).toContain(expected);
  }

  await page.getByRole("link", { name: "Get started with Google" }).click();
  await expect(page).toHaveURL(/\/auth\/sign-in$/);
  await expect(page.getByRole("button", { name: /Continue with Google/ })).toBeVisible();
  await expect(page.getByText("Practical security for small businesses.")).toBeVisible();

  // The marketing page is separate from the dashboard: signed-out dashboard
  // visits redirect to sign-in and signed-in visits to / stay on marketing.
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/auth\/sign-in\?redirectTo=%2Fdashboard$/);

  // E2E API runs with test-only email/password enabled so the smoke test can
  // create a session without a real Google OAuth flow; the web UI remains Google-only.
  const signUpResponse = await page.request.post(`${E2E_API_URL}/api/auth/sign-up/email`, {
    headers: { origin: E2E_API_URL },
    data: { name: "E2E Owner", email: E2E_OWNER_EMAIL, password: E2E_OWNER_PASSWORD },
  });
  expect(signUpResponse.status()).toBe(200);
  await page.goto("/dashboard");

  await expect(page.getByRole("button", { name: "Create organization" })).toBeVisible();
  await page.getByRole("button", { name: "Create organization" }).click();
  const createOrgDialog = page.getByRole("dialog");
  await createOrgDialog.getByLabel("Name", { exact: true }).fill(E2E_ORGANIZATION_NAME);
  await createOrgDialog.getByRole("button", { name: "Create organization" }).click();
  await expect(
    page.getByRole("heading", { name: E2E_ORGANIZATION_NAME, level: 1 }),
  ).toBeVisible();

  await page.getByRole("button", { name: "New decoy" }).click();
  const createDecoyDialog = page.getByRole("dialog");
  await createDecoyDialog.getByPlaceholder("reporting-sync").fill(E2E_HONEYTOKEN_NAME);
  await createDecoyDialog.getByRole("button", { name: "Create decoy" }).click();
  await expect(
    page.getByRole("heading", { name: E2E_HONEYTOKEN_NAME, level: 2 }),
  ).toBeVisible();

  const seeded = await seedDetectionEvents({
    organizationName: E2E_ORGANIZATION_NAME,
    honeytokenName: E2E_HONEYTOKEN_NAME,
  });

  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Show key" }).click();
  const keyDialog = page.getByRole("dialog");
  await expect(keyDialog.getByText("AWS key details")).toBeVisible();
  await expect(keyDialog.getByText("Where to plant it")).toBeVisible();
  await expect(keyDialog.getByText(seeded.accessKeyId).first()).toBeVisible();
  await expect(keyDialog.getByText("e2e-secret-access-key").first()).toBeVisible();
  await keyDialog.getByRole("button", { name: "Done" }).click();

  await page.getByRole("tab", { name: "Activity" }).click();
  await expect(page).toHaveURL(/\/dashboard\/activity$/);
  await expect(page.getByText("ListUsers · IAM")).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy AI prompt" })).toBeVisible();
  await expect(page.getByText("ListBuckets · S3")).toBeVisible();
  await expect(page.getByText(seeded.accessKeyId).first()).toBeVisible();
  await page.getByRole("button", { name: "View details for ListUsers" }).click();
  await expect(
    page.getByRole("heading", { name: "Event details" }),
  ).toBeVisible();
  await expect(page.getByText("e2e-event-failure")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByRole("combobox", { name: "Result" }).click();
  await page.getByRole("option", { name: "Succeeded" }).click();
  await expect(page.getByText("ListBuckets · S3")).toBeVisible();
  await expect(page.getByText("ListUsers · IAM")).toHaveCount(0);
  await page.getByRole("combobox", { name: "Result" }).click();
  await page.getByRole("option", { name: "All results" }).click();

  await page.getByRole("tab", { name: "Investigations" }).click();
  await expect(page).toHaveURL(/\/dashboard\/investigations$/);
  await expect(
    page.getByRole("heading", { name: "Investigations", level: 2 }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /Decoy key used: Docs smoke decoy/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Linked events", level: 3 })).toBeVisible();
  await expect(page.getByText("ListUsers · iam.amazonaws.com")).toBeVisible();
  await page.getByRole("combobox", { name: "Status", exact: true }).click();
  await page.getByRole("option", { name: "Investigating" }).click();
  await expect(page.getByText("Investigation updated.")).toBeVisible();
  await page.getByLabel("Notes").fill("Checked repo and rotating key");
  await page.getByRole("button", { name: "Save notes" }).click();
  await expect(page.getByText("Investigation updated.")).toBeVisible();

  await page.getByRole("tab", { name: "Notifications" }).click();
  await expect(page).toHaveURL(/\/dashboard\/notifications$/);
  await expect(
    page.getByRole("heading", { name: "Notification channels", level: 2 }),
  ).toBeVisible();
  await page.getByLabel("Channel name").fill("E2E Slack alerts");
  await page
    .getByLabel("Webhook URL")
    .fill("https://hooks.slack.com/services/T000/B000/XXXX");
  await page.getByRole("button", { name: "Add channel" }).click();
  await expect(page.getByText("E2E Slack alerts")).toBeVisible();

  await page.getByRole("tab", { name: "Checklist" }).click();
  await expect(page).toHaveURL(/\/dashboard\/checklist$/);
  await expect(
    page.getByRole("heading", { name: "Security checklist", level: 2 }),
  ).toBeVisible();
  await expect(page.getByText("Sources and scope")).toBeVisible();
  await page.getByRole("button", { name: /Accounts and sign-in/ }).click();
  await expect(
    page.getByRole("heading", { name: "Accounts and sign-in", level: 3 }),
  ).toBeVisible();
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy AI prompt" }).click();
  await expect(page.getByText("Copied").first()).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("Turn on MFA for email and admin accounts");
  await expect(
    page.getByText(/NCSC basisprincipe 4 · Cbw maatregel 8 · CIS 6\.3, 6\.4, 6\.5/),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Status: Turn on MFA for email and admin accounts" })
    .click();
  await page.getByRole("option", { name: "Done" }).click();
  await expect(page.getByText("1 of 49 handled")).toBeVisible();
  const checklistNote = page.getByLabel(
    "Note or evidence for Turn on MFA for email and admin accounts",
  );
  await checklistNote.fill("Enabled in E2E");
  await page
    .getByRole("button", { name: "Save note for Turn on MFA for email and admin accounts" })
    .click();
  await page.getByRole("button", { name: "Organization profile" }).click();
  const profileDialog = page.getByRole("dialog");
  await expect(profileDialog.getByText("Tell us about your organization (optional)")).toBeVisible();
  await profileDialog.getByRole("checkbox", { name: "Microsoft 365" }).click();
  await profileDialog.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Suggested focus").first()).toBeVisible();
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("tab", { name: "Checklist" }).click();
  await page.getByRole("button", { name: /Accounts and sign-in/ }).click();
  await expect(page.getByText("1 of 49 handled")).toBeVisible();
  await expect(page.getByText("Suggested focus").first()).toBeVisible();
  await expect(
    page.getByLabel("Note or evidence for Turn on MFA for email and admin accounts"),
  ).toHaveValue("Enabled in E2E");

  await page.getByRole("tab", { name: "Plan" }).click();
  await expect(page).toHaveURL(/\/dashboard\/plan$/);
  await expect(
    page.getByRole("heading", { name: "Plan and billing", level: 2 }),
  ).toBeVisible();
  await expect(
    page.getByText("This plan was assigned by a platform administrator."),
  ).toBeVisible();

  await page.goto("/settings/account");
  await expect(page.getByText("User profile")).toBeVisible();
  await page.goto("/settings/organizations");
  await expect(page.getByText(E2E_ORGANIZATION_NAME).first()).toBeVisible();
  await page.goto("/organization/people");
  await expect(page.getByText("Members").first()).toBeVisible();
  await expect(page.getByText("E2E Owner").first()).toBeVisible();

  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page.getByText("Admin", { exact: true })).toHaveCount(0);

  await page.goto("/");
  await expect(page.getByRole("link", { name: "Open dashboard" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in", exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Open dashboard" }).first().click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: E2E_ORGANIZATION_NAME, level: 1 }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Menu" }).click();
  const mobileNav = page.getByRole("dialog");
  await expect(mobileNav).toBeVisible();
  const orgTrigger = mobileNav
    .getByRole("button")
    .filter({ hasText: E2E_ORGANIZATION_NAME })
    .first();
  await orgTrigger.click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  const box = await menu.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  await expect(menu.getByText("E2E Owner")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);

  await expect(mobileNav.getByRole("tab", { name: "Checklist" })).toBeVisible();
  await mobileNav.getByRole("tab", { name: "Activity" }).click();
  await expect(mobileNav).toHaveCount(0);
  await expect(page).toHaveURL(/\/dashboard\/activity$/);
  await expect(page.getByRole("heading", { name: "Activity", level: 2 })).toBeVisible();

  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Language" }).click();
  await expect(page.getByRole("tab", { name: "Meldingen" })).toBeVisible();
  await page.getByRole("tab", { name: "Activiteit" }).click();
  await expect(page).toHaveURL(/\/dashboard\/activity$/);
  await expect(page.getByLabel("Activiteit zoeken")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Activiteit", level: 2 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.lang)).toBe("nl-NL");

  expect(consoleErrors).toEqual([]);
});
