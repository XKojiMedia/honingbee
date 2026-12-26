# ADR 0003: Defer Better Auth UI adoption to a UI improvement phase

**Status:** Deferred / Planned
**Date:** 2026-12-26

## Context

The Phase 2 browser UI was built as a lightweight React + Vite + TypeScript SPA in `apps/web` with plain CSS. It covers the Phase 2 workflow: sign-up/sign-in, organization create/switch, honeytoken management, credential provisioning/reveal/revoke/rotate, and platform-admin provider account management.

Better Auth also has a separate UI ecosystem (`@better-auth-ui/react` / `better-auth-ui`, built on shadcn/ui, HeroUI, and other styling options) that provides ready-made auth, account settings, and organization components (sign-in/sign-up, password reset, email verification, members/invitations/roles). Those components typically require adding Tailwind/shadcn (or another UI library), a Better Auth client/provider, and generated UI primitives to the frontend.

We want to validate the end-to-end Phase 2 flows in the browser before investing in a full UI library/toolchain. The Better Auth UI components would not cover any of the domain screens (honeytokens, credentials, provider accounts) anyway.

## Decision

Keep the current custom React + Vite UI for Phase 2 testing and validation. Defer UI polish and the Better Auth UI adoption decision to a dedicated **UI improvement phase** after the browser-based Phase 2 smoke test and initial usability feedback.

## UI improvement phase scope (future)

- Evaluate and adopt Better Auth UI (shadcn/ui + Tailwind variant, or HeroUI) for auth/account/organization screens.
- Add the Better Auth client and provider in `apps/web`; migrate sign-in/sign-up, account settings, organization creation/switching, members, invitations, password reset and email-verification flows where useful.
- Keep the custom honeytoken, credential, and provider-account screens, optionally restyling them to match the chosen component library.
- Improve UX/accessibility and responsiveness: clearer loading/error/empty states, confirmation flows, keyboard/focus handling, mobile layouts, and consistent design tokens.
- Add frontend tests (component/e2e smoke tests) for auth, organization switching, honeytoken CRUD, credential reveal/rotate/revoke, and platform-admin screens.
- Revisit email verification delivery, since email-based platform-admin access requires `emailVerified` and is currently gated until verification is configured.
- Re-evaluate the frontend deployment layout (separate subdomain vs same-origin) with CORS/cookie settings once the UI is polished.

## Why deferred

- The current UI already exercises the Phase 2 API/auth/CORS path without a UI framework dependency.
- Better Auth UI adds Tailwind/shadcn or HeroUI setup, generated components, and client wiring; best done as a focused phase after Phase 2 validation.
- The domain screens remain custom regardless of the auth UI choice.

## Consequences

- Until the UI improvement phase, the UI stays intentionally plain and some auth/account flows (invitations UI, password reset, member management screens, email verification UI) remain API-only or omitted.
- When migrating, `apps/web/src/components/AuthScreen.tsx` and the organization controls in `App.tsx` are the main replacement points; existing API/CORS/trusted-origin behavior should remain compatible.
