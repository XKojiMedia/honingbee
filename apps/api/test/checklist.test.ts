import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { SECURITY_CHECKLIST_SECTIONS } from "@honingbee/core";
import {
  acceptInvitationViaHttp,
  createOrganizationViaHttp,
  createTestContext,
  inviteMemberViaHttp,
  resetTestData,
  signUpViaHttp,
  type TestContext,
} from "./helpers";

let sequence = 0;

describe("security checklist", () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });

  beforeEach(async () => {
    await resetTestData(ctx.db);
  });

  afterAll(async () => {
    await ctx.close();
  });

  async function createWorkspace(label: string) {
    const owner = await signUpViaHttp(ctx.app, {
      name: `${label} Owner`,
      email: `checklist-${label}-${++sequence}@example.com`,
    });
    const organization = await createOrganizationViaHttp(ctx.app, owner.cookie, `${label} Org`);
    return {
      owner,
      organization,
      headers: { cookie: owner.cookie, "x-organization-id": organization.id },
    };
  }

  it("returns the baseline checklist with self-assessed default items", async () => {
    const workspace = await createWorkspace("default");

    const response = await ctx.app.inject({
      method: "GET",
      url: "/api/checklist",
      headers: workspace.headers,
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.canManage).toBe(true);
    expect(body.sections.map((section: { id: string }) => section.id)).toEqual(
      SECURITY_CHECKLIST_SECTIONS.map((section) => section.id),
    );
    expect(body.sections.flatMap((section: { items: unknown[] }) => section.items)).toHaveLength(
      SECURITY_CHECKLIST_SECTIONS.flatMap((section) => section.itemIds).length,
    );
    expect(body.sections[0].items[0]).toEqual({
      item_id: "assets-inventory",
      status: "todo",
      note: null,
      updated_at: null,
      references: ["NCSC basisprincipe 1", "Cbw maatregel 7", "CIS 1.1, 2.1"],
    });
    expect(body.profile).toBeNull();
    expect(body.suggested_focus).toEqual([]);
  });

  it("updates status and notes, keeps partial updates, and writes an audit record", async () => {
    const workspace = await createWorkspace("update");

    const statusUpdate = await ctx.app.inject({
      method: "PATCH",
      url: "/api/checklist/accounts-mfa",
      headers: workspace.headers,
      payload: { status: "done" },
    });
    expect(statusUpdate.statusCode).toBe(200);
    expect(statusUpdate.json()).toMatchObject({
      item_id: "accounts-mfa",
      status: "done",
      note: null,
      references: ["NCSC basisprincipe 4", "Cbw maatregel 8", "CIS 6.3, 6.4, 6.5"],
    });

    const noteUpdate = await ctx.app.inject({
      method: "PATCH",
      url: "/api/checklist/accounts-mfa",
      headers: workspace.headers,
      payload: { note: "  Enabled with authenticator app  " },
    });
    expect(noteUpdate.statusCode).toBe(200);
    expect(noteUpdate.json()).toMatchObject({
      item_id: "accounts-mfa",
      status: "done",
      note: "Enabled with authenticator app",
    });

    await ctx.app.inject({
      method: "PATCH",
      url: "/api/checklist/accounts-mfa",
      headers: workspace.headers,
      payload: { status: "in_progress" },
    });
    const loaded = await ctx.app.inject({
      method: "GET",
      url: "/api/checklist",
      headers: workspace.headers,
    });
    const loadedAccounts = loaded
      .json()
      .sections.find((section: { id: string }) => section.id === "accounts");
    expect(
      loadedAccounts.items.find((item: { item_id: string }) => item.item_id === "accounts-mfa"),
    ).toMatchObject({
      item_id: "accounts-mfa",
      status: "in_progress",
      note: "Enabled with authenticator app",
    });

    const audit = await ctx.db
      .selectFrom("audit_logs")
      .select(["action", "resource_type", "resource_id", "metadata"])
      .where("organization_id", "=", workspace.organization.id)
      .orderBy("created_at", "asc")
      .execute();
    expect(audit).toHaveLength(3);
    expect(audit[0]).toMatchObject({
      action: "security_checklist.updated",
      resource_type: "security_checklist_item",
      resource_id: "accounts-mfa",
      metadata: { status: "done", noteChanged: false },
    });
    expect(audit[1]?.metadata).toMatchObject({ status: "done", noteChanged: true });
    expect(JSON.stringify(audit)).not.toContain("Enabled with authenticator app");
  });

  it("saves an optional organization profile and suggests priority focus", async () => {
    const workspace = await createWorkspace("profile");

    await ctx.app.inject({
      method: "PATCH",
      url: "/api/checklist/accounts-mfa",
      headers: workspace.headers,
      payload: { status: "done" },
    });

    const updated = await ctx.app.inject({
      method: "PATCH",
      url: "/api/checklist/profile",
      headers: workspace.headers,
      payload: {
        sector: "technology",
        employeeBand: "10-49",
        tools: ["microsoft_365", "aws", "microsoft_365"],
        itSupport: "none",
        concerns: ["stolen_credentials"],
        cbwStatus: "unsure",
        crownJewels: "  Customer database and webshop  ",
      },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.headers["cache-control"]).toBe("no-store");
    const body = updated.json();
    expect(body.profile).toMatchObject({
      sector: "technology",
      employee_band: "10-49",
      tools: ["microsoft_365", "aws"],
      it_support: "none",
      concerns: ["stolen_credentials"],
      cbw_status: "unsure",
      crown_jewels: "Customer database and webshop",
    });
    expect(body.suggested_focus).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          item_id: "accounts-admin",
          reason_codes: ["uses_microsoft_365", "concern_stolen_credentials"],
        }),
        expect.objectContaining({
          item_id: "cloud-admin",
          reason_codes: ["uses_microsoft_365", "uses_aws"],
        }),
      ]),
    );
    expect(body.suggested_focus.map((entry: { item_id: string }) => entry.item_id)).not.toContain(
      "accounts-mfa",
    );

    const partial = await ctx.app.inject({
      method: "PATCH",
      url: "/api/checklist/profile",
      headers: workspace.headers,
      payload: { sector: "other" },
    });
    expect(partial.statusCode).toBe(200);
    expect(partial.json().profile).toMatchObject({
      sector: "other",
      tools: ["microsoft_365", "aws"],
      crown_jewels: "Customer database and webshop",
    });

    const audit = await ctx.db
      .selectFrom("audit_logs")
      .select(["action", "metadata"])
      .where("organization_id", "=", workspace.organization.id)
      .where("action", "=", "security_checklist.profile_updated")
      .orderBy("created_at", "asc")
      .execute();
    expect(audit).toHaveLength(2);
    expect(audit[0]?.metadata).toEqual({
      changedFields: [
        "cbwStatus",
        "concerns",
        "crownJewels",
        "employeeBand",
        "itSupport",
        "sector",
        "tools",
      ],
    });
    expect(JSON.stringify(audit)).not.toContain("Customer database");

    const invalid = await ctx.app.inject({
      method: "PATCH",
      url: "/api/checklist/profile",
      headers: workspace.headers,
      payload: { tools: ["not-a-tool"] },
    });
    expect(invalid.statusCode).toBe(400);

    const other = await createWorkspace("profile-other");
    const otherView = await ctx.app.inject({
      method: "GET",
      url: "/api/checklist",
      headers: other.headers,
    });
    expect(otherView.json().profile).toBeNull();
    expect(otherView.json().suggested_focus).toEqual([]);
  });

  it("validates item IDs, statuses, notes, and empty patches", async () => {
    const workspace = await createWorkspace("validation");

    const unknown = await ctx.app.inject({
      method: "PATCH",
      url: "/api/checklist/unknown-item",
      headers: workspace.headers,
      payload: { status: "done" },
    });
    expect(unknown.statusCode).toBe(404);
    expect(unknown.json().error.code).toBe("not_found");

    const invalidStatus = await ctx.app.inject({
      method: "PATCH",
      url: "/api/checklist/accounts-mfa",
      headers: workspace.headers,
      payload: { status: "maybe" },
    });
    expect(invalidStatus.statusCode).toBe(400);

    const longNote = await ctx.app.inject({
      method: "PATCH",
      url: "/api/checklist/accounts-mfa",
      headers: workspace.headers,
      payload: { note: "x".repeat(2001) },
    });
    expect(longNote.statusCode).toBe(400);

    const emptyPatch = await ctx.app.inject({
      method: "PATCH",
      url: "/api/checklist/accounts-mfa",
      headers: workspace.headers,
      payload: {},
    });
    expect(emptyPatch.statusCode).toBe(400);

    const badShape = await ctx.app.inject({
      method: "PATCH",
      url: "/api/checklist/accounts-mfa",
      headers: workspace.headers,
      payload: { status: "done", extra: true },
    });
    expect(badShape.statusCode).toBe(400);

    const clearNote = await ctx.app.inject({
      method: "PATCH",
      url: "/api/checklist/accounts-mfa",
      headers: workspace.headers,
      payload: { note: "   " },
    });
    expect(clearNote.statusCode).toBe(200);
    expect(clearNote.json().note).toBeNull();

    const maxNote = "x".repeat(2000);
    const acceptedNote = await ctx.app.inject({
      method: "PATCH",
      url: "/api/checklist/accounts-mfa",
      headers: workspace.headers,
      payload: { note: maxNote },
    });
    expect(acceptedNote.statusCode).toBe(200);
    expect(acceptedNote.json().note).toHaveLength(2000);
  });

  it("isolates checklist state per organization and allows members read-only access", async () => {
    const workspace = await createWorkspace("tenant-a");
    const other = await createWorkspace("tenant-b");

    await ctx.app.inject({
      method: "PATCH",
      url: "/api/checklist/accounts-mfa",
      headers: workspace.headers,
      payload: { status: "done", note: "Only tenant A" },
    });

    const otherView = await ctx.app.inject({
      method: "GET",
      url: "/api/checklist",
      headers: other.headers,
    });
    const otherAccounts = otherView
      .json()
      .sections.find((section: { id: string }) => section.id === "accounts");
    expect(
      otherAccounts.items.find((item: { item_id: string }) => item.item_id === "accounts-mfa"),
    ).toMatchObject({
      status: "todo",
      note: null,
    });

    const member = await signUpViaHttp(ctx.app, {
      name: "Checklist Member",
      email: `checklist-member-${++sequence}@example.com`,
    });
    const invitation = await inviteMemberViaHttp(
      ctx.app,
      workspace.owner.cookie,
      workspace.organization.id,
      member.user.email,
      "member",
    );
    await acceptInvitationViaHttp(ctx.app, member.cookie, invitation.id);
    const memberHeaders = {
      cookie: member.cookie,
      "x-organization-id": workspace.organization.id,
    };

    const memberView = await ctx.app.inject({
      method: "GET",
      url: "/api/checklist",
      headers: memberHeaders,
    });
    expect(memberView.statusCode).toBe(200);
    expect(memberView.json().canManage).toBe(false);
    const memberAccounts = memberView
      .json()
      .sections.find((section: { id: string }) => section.id === "accounts");
    expect(
      memberAccounts.items.find((item: { item_id: string }) => item.item_id === "accounts-mfa"),
    ).toMatchObject({
      status: "done",
      note: "Only tenant A",
    });

    const memberUpdate = await ctx.app.inject({
      method: "PATCH",
      url: "/api/checklist/accounts-mfa",
      headers: memberHeaders,
      payload: { status: "todo" },
    });
    expect(memberUpdate.statusCode).toBe(403);

    const memberUnknownUpdate = await ctx.app.inject({
      method: "PATCH",
      url: "/api/checklist/unknown-item",
      headers: memberHeaders,
      payload: { status: "todo" },
    });
    expect(memberUnknownUpdate.statusCode).toBe(403);

    const memberProfileUpdate = await ctx.app.inject({
      method: "PATCH",
      url: "/api/checklist/profile",
      headers: memberHeaders,
      payload: { sector: "other" },
    });
    expect(memberProfileUpdate.statusCode).toBe(403);

    const memberMalformedProfileUpdate = await ctx.app.inject({
      method: "PATCH",
      url: "/api/checklist/profile",
      headers: memberHeaders,
      payload: { tools: ["not-a-tool"] },
    });
    expect(memberMalformedProfileUpdate.statusCode).toBe(403);

    const outsider = await signUpViaHttp(ctx.app, {
      name: "Checklist Outsider",
      email: `checklist-outsider-${++sequence}@example.com`,
    });
    const outsiderUpdate = await ctx.app.inject({
      method: "PATCH",
      url: "/api/checklist/accounts-mfa",
      headers: {
        cookie: outsider.cookie,
        "x-organization-id": workspace.organization.id,
      },
      payload: { status: "todo" },
    });
    expect(outsiderUpdate.statusCode).toBe(403);

    const outsiderGet = await ctx.app.inject({
      method: "GET",
      url: "/api/checklist",
      headers: {
        cookie: outsider.cookie,
        "x-organization-id": workspace.organization.id,
      },
    });
    expect(outsiderGet.statusCode).toBe(403);
  });
});
