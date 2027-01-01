# Agent-friendly public content

Honingbee publishes plain markdown and Agent Skills content so SMEs and their AI assistants can read and quote accurate product guidance without an account. This follows Phase 4A in [`product-direction.md`](product-direction.md).

## Published URLs

Served from `apps/web/public/` by the web app:

- `https://honingbee.com/agents` — public landing page for AI assistants, linked from the site footer, with llms.txt, skills, markdown guides and limits.
- `https://honingbee.com/llms.txt` — concise map for agents: product facts, terminology, detection limits, guide and skill links, safety/citation rules.
- `https://honingbee.com/llms-full.txt` — expanded markdown with the product overview, checklist, endpoint guidebook, incident guidance and prompt pack in one file.
- `https://honingbee.com/guides/product-overview.md` — product, plans and current scope.
- `https://honingbee.com/guides/security-checklist.md` — all 46 checklist items with EN/NL copy and framework references.
- `https://honingbee.com/guides/endpoint-security-guidebook.md` — device and developer-environment guidance.
- `https://honingbee.com/guides/incident-guidance.md` — first steps and incident summary template for a decoy alert.
- `https://honingbee.com/prompts.md` — prompt pack and safety/citation rules.
- `https://honingbee.com/skills/<skill>/SKILL.md` — versioned Agent Skills (`honingbee-setup`, `sme-security-baseline`, `endpoint-security-guidebook`, `incident-helper`).

## Sources of truth

- Product overview and `llms.txt`/`llms-full.txt`: generated from the landing messages (`apps/web/src/i18n/messages.ts`), plan catalog (`packages/core/src/billing/plans.ts`) and checklist template (`packages/core/src/checklist/template.ts`).
- Security checklist markdown: generated from `packages/core/src/checklist/template.ts` and EN/NL messages.
- Endpoint guidebook, incident guidance and prompt pack: canonical files in `docs/` (`endpoint-security-guidebook.md`, `incident-guidance.md`, `agent-prompts.md`) copied to `apps/web/public/`.
- Skills: hand-authored directly in `apps/web/public/skills/<skill>/SKILL.md` (tracked in git).

Generated outputs under `apps/web/public/` (`llms.txt`, `llms-full.txt`, `guides/`, `prompts.md`) are gitignored. They are generated automatically before `pnpm dev:web` and `pnpm build:web`, by the e2e Playwright web server, and by the web Docker build (`apps/web/Dockerfile`). `apps/web/index.html` also exposes `llms.txt`/`llms-full.txt` as alternate markdown links for agents/crawlers.

## Regenerating and checks

```bash
pnpm agent:content:generate
pnpm test
```

`scripts/agent-content.test.ts` checks the generated output in memory for `llms.txt` links, checklist coverage, skill frontmatter/versions and internal config/secret names; it does not require generated files on disk.

The in-app Checklist and Activity tabs also expose **Copy AI prompt** buttons (`apps/web/src/lib/agentPrompts.ts`). They copy structured, localized context for an assistant; the activity prompt omits access key IDs and source IPs and states the CloudTrail management-event detection limit.
