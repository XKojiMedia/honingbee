import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SECURITY_CHECKLIST_ITEM_IDS } from "../packages/core/src/checklist/template";
import { generateAgentContent } from "./generate-agent-content";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC_DIR = path.join(ROOT, "apps/web/public");

const FORBIDDEN_PUBLIC_STRINGS = [
  "PLATFORM_ADMIN_USER_IDS",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "DETECTION_INGEST_API_KEY",
  "CREDENTIAL_ENCRYPTION_KEY",
  "BETTER_AUTH_SECRET",
];

describe("agent-friendly public content", () => {
  it("generates all expected public files", () => {
    const outputs = generateAgentContent();
    expect(Object.keys(outputs).sort()).toEqual([
      "guides/endpoint-security-guidebook.md",
      "guides/incident-guidance.md",
      "guides/product-overview.md",
      "guides/security-checklist.md",
      "llms-full.txt",
      "llms.txt",
      "prompts.md",
    ]);
    for (const [relativePath, content] of Object.entries(outputs)) {
      expect(content.length, relativePath).toBeGreaterThan(100);
    }
  });

  it("publishes working llms.txt links and no public secrets or internal config names", () => {
    const outputs = generateAgentContent();
    const llms = outputs["llms.txt"] ?? "";
    const generatedPaths = new Set(Object.keys(outputs));
    const allowedRoutes = new Set(["", "/", "/auth/sign-in", "/agents"]);
    const urls = [...llms.matchAll(/https:\/\/honingbee\.com(\/[^\s)]*)/g)].map((match) =>
      (match[1] ?? "").replace(/[.,;]+$/, ""),
    );
    expect(urls.length).toBeGreaterThan(8);
    for (const pathname of urls) {
      if (allowedRoutes.has(pathname)) continue;
      const relativePath = pathname.slice(1);
      const exists = generatedPaths.has(relativePath) || existsSync(path.join(PUBLIC_DIR, pathname));
      expect(exists, `missing public file for ${pathname}`).toBe(true);
    }

    for (const [relativePath, content] of Object.entries(outputs)) {
      for (const forbidden of FORBIDDEN_PUBLIC_STRINGS) {
        expect(content, `${relativePath} must not expose ${forbidden}`).not.toContain(forbidden);
      }
    }
  });

  it("publishes versioned Agent Skills for all four skills", () => {
    const skills = readdirSync(path.join(PUBLIC_DIR, "skills"), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    expect(skills).toEqual([
      "endpoint-security-guidebook",
      "honingbee-setup",
      "incident-helper",
      "sme-security-baseline",
    ]);
    for (const skill of skills) {
      const source = readFileSync(path.join(PUBLIC_DIR, "skills", skill, "SKILL.md"), "utf8");
      expect(source).toMatch(
        new RegExp(
          `^---\\nname: ${skill}\\nversion: \\d+\\.\\d+\\.\\d+\\ndescription: .+\\n---\\n`,
        ),
      );
      for (const forbidden of FORBIDDEN_PUBLIC_STRINGS) {
        expect(source, `skills/${skill}/SKILL.md must not expose ${forbidden}`).not.toContain(
          forbidden,
        );
      }
    }
  });

  it("includes every checklist item in English and Dutch without overclaiming", () => {
    const outputs = generateAgentContent();
    const markdown = outputs["guides/security-checklist.md"] ?? "";
    expect(markdown).toContain("## English");
    expect(markdown).toContain("## Nederlands");
    for (const itemId of SECURITY_CHECKLIST_ITEM_IDS) {
      const occurrences = markdown.split(`\`${itemId}\``).length - 1;
      expect(occurrences, `${itemId} should appear in both languages`).toBeGreaterThanOrEqual(2);
    }
    for (const phrase of ["not a certification", "geen certificering"]) {
      expect(markdown.toLowerCase()).toContain(phrase);
    }
  });
});
