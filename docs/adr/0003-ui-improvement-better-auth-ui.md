# ADR 0003: UI improvement phase and Better Auth UI adoption

**Status:** Implemented
**Date:** 2026-12-26 (implemented 2026-12-27)

## Context

The Phase 2 browser UI was built as a lightweight React + Vite + TypeScript SPA in `apps/web` with plain CSS. It covered the Phase 2 workflow: sign-up/sign-in, organization create/switch, honeytoken management, credential provisioning/reveal/revoke/rotate, and platform-admin provider account management.

Better Auth also has a separate UI ecosystem (`@better-auth-ui/react` / `better-auth-ui`, built on shadcn/ui, HeroUI, and other styling options) that provides ready-made auth, account settings, and organization components (sign-in/sign-up, password reset, email verification, members/invitations/roles). Those components typically require adding Tailwind/shadcn (or another UI library), a Better Auth client/provider, and generated UI primitives to the frontend.

We wanted to validate the end-to-end Phase 2 flows in the browser before investing in a full UI library/toolchain. The Better Auth UI components would not cover any of the domain screens (honeytokens, credentials, provider accounts) anyway.

## Decision

Keep the current custom React + Vite UI for Phase 2 testing and validation. Defer UI polish and the Better Auth UI adoption decision to a dedicated **UI improvement phase** after the browser-based Phase 2 smoke test and initial usability feedback. (Superseded by the implementation below.)

## Implementation (2026-12-27)

- Adopted **Better Auth UI shadcn/Tailwind variant** (`radix-nova`) in `apps/web`:
  - Tailwind CSS v4 with `@tailwindcss/vite`, shadcn/ui primitives, and shared design tokens aligned with the Honingbee brand palette (Paper, Ink, Honey, Wax, Wing, Amber), Bricolage Grotesque/Figtree fonts, and logo/favicon assets from `brand-assets/` (runtime copies in `apps/web/public/brand/`).
  - `better-auth` React client with the organization client plugin, `AuthProvider`, TanStack Query, sonner toaster, and the copied Better Auth UI components under `apps/web/src/components/auth`.
- Migrated authentication and account/organization screens to Better Auth UI:
  - `/auth/*` — sign-in, sign-up, verify-email, auth callback/error, sign-out, and organization invitation acceptance.
  - `/settings/account`, `/settings/security`, `/settings/organizations` — profile, password/session security, organization list and pending user invitations.
  - `/organization/settings`, `/organization/people` — active organization profile/danger zone, members, and invitations.
  - Header organization switcher and user menu replace the previous custom controls.
- Retained the custom domain screen layouts for honeytokens, credentials, and platform-admin provider accounts, but migrated their controls and surfaces to shadcn primitives (`Card`, `Button`, `Input`, `Textarea`, `Label`, `Select`, `Tabs`, `Dialog`, `Badge`, `Skeleton`, `Spinner`):
  - Honeytoken workspace and detection events are now separate shadcn `Tabs` views in the organization workspace.
  - Event list supports search, outcome filtering (`Select`), manual refresh, and 30-second auto-refresh.
  - "Show key" / key creation results open in a shadcn `Dialog` with copy actions and a blurred overlay instead of an inline card.
  - Rotate/revoke actions use an accessible `AlertDialog` instead of `window.confirm`.
  - Loading states use animated `Skeleton` placeholders and `Spinner` icons in buttons/status areas; error banners use shadcn `Alert` with `Badge` status pills.
  - Fixed header organization switcher alignment (removed conflicting global paragraph margins and standardized 36px controls) and elevated dropdown/select styling with collision padding on mobile.
  - Improved responsive layout, focus-visible styles, reduced-motion handling, and sticky application header.
  - Rewrote customer-facing copy in plain language and sentence case: "decoy" instead of "honeytoken", "AWS keys" / "Activity" instead of credential/detection jargon, provider-neutral "cloud accounts" on the admin page (AWS remains the only supported provider today), plain action labels (Generate/Show/Replace/Delete key), and outcome/error copy that says what happened and what to do next.
- Added frontend component tests (Vitest + jsdom + Testing Library) for auth routing, workspace/events tabs, honeytoken creation/credential reveal/rotate/revoke confirmation, event filtering, and provider-account management.
- Kept the separate frontend/API subdomain deployment layout (now `honingbee.com` → `api.honingbee.com`; originally `honingbee.xkoji.dev` → `honingbee-api.xkoji.dev`). The domains are same-site, so credentialed CORS and Better Auth cookie settings continue to work without change.

## Still deferred

- **Email delivery** (verification, password reset, invitation emails) is still not configured. The forgot-password UI is hidden while `forgotPassword: false`; invitation recipients accept pending invitations in-app under **Settings → Organizations**. Platform-admin email matching still requires `emailVerified: true`, so use user IDs until email delivery is wired.
- Domain-screen pagination and event detail views remain future work.
- Localization / Dutch translation is tracked separately in [ADR 0005](0005-localization-and-dutch-translation.md).
- Pluggable notification providers are tracked separately in [ADR 0006](0006-notification-providers.md).
- Investigations workflow is tracked separately in [ADR 0007](0007-investigations-phase.md).

## Consequences

- `apps/web` now depends on Tailwind/shadcn and Better Auth UI generated components; regenerate UI primitives with the shadcn CLI when updating them.
- `apps/web/src/components/auth/**` is copied registry code; keep local customizations minimal when updating.
- Admin API/UI disclosure rules remain unchanged: `/admin` stays isolated, admin navigation is only rendered for platform admins, and non-admins see a generic not-found page.
