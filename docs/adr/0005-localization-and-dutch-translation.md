# ADR 0005: Localization and Dutch translation phase

**Status:** Implemented (English + Dutch)
**Date:** 2026-12-27

## Context

The customer-facing UI copy has been rewritten in English to match the Honingbee voice and plain-language terminology (for example, "decoy" instead of "honeytoken", "AWS keys", and "Activity"). Copy is currently hardcoded in React components and in the copied Better Auth UI components.

Honingbee's brand identity is rooted in Dutch ("honing" is Dutch for honey), and the product needs translations — at minimum Dutch — but this is intentionally separate from the current UI/brand work.

Better Auth UI supports locale bundles and localization overrides, while the custom domain screens (decoys, AWS keys, activity, admin AWS accounts) use the app's own copy.

## Decision

Defer localization to a separate phase. Keep the current UI English-only and avoid bundling a translation framework into the current UI/brand changes.

## Planned scope for the localization phase

- Extract customer-facing copy into a centralized message catalog (typed keys) and replace hardcoded strings in custom components.
- Add Dutch (`nl-NL`) as the first additional locale and keep English (`en`) as the default/fallback.
- Wire Better Auth UI locale bundles or `localization` overrides for auth, settings, organization, and generated form labels so shell screens translate consistently.
- Localize safe user-facing API/error strings; keep raw provider/internal error details sanitized and untranslated.
- Format dates, times, and numbers with `Intl` per active locale.
- Add language selection/persistence (cookie or user preference) and ensure server/API validation messages remain clear.
- Add tests covering Dutch and English rendering plus a Playwright smoke pass for each supported locale.
- Keep translation keys and terminology aligned with the brand glossary once finalized (e.g. confirm the Dutch term for "decoy").

## Consequences

- Until this phase, all UI text remains English and hardcoded; the translation phase will require a copy-extraction pass across the JSX files.
- Better Auth UI registry updates should be re-checked for locale/customization compatibility when localization is added.

## Implementation notes

- Custom screens use a typed flat message catalog in `apps/web/src/i18n/messages.ts`; Better Auth UI uses a Dutch `AuthLocale` bundle (core auth/settings/errors + organization plugin messages) in `apps/web/src/i18n/auth-locale.ts`.
- Locale is persisted in the `honingbee_locale` cookie (`en`/`nl`), defaults to Dutch when the browser language is `nl`, and can be toggled from the language button in the top bar and on auth screens. Dates/times use `Intl` with `en-US`/`nl-NL`.
- Safe API error codes are mapped to localized messages; unknown/server validation messages fall back to their original English text. The Dutch copy uses "decoy" as the product term and can be revised if the brand glossary changes.
