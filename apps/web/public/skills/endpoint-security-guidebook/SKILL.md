---
name: endpoint-security-guidebook
version: 1.1.0
description: Give Dutch SMEs practical device and developer-environment security guidance covering updates, release age, automatic scripts and AI coding agents, spend limits, CI workflow checks, checksums, laptop basics and decoy placement on laptops and GitHub. Use when an SME asks how to secure laptops, phones or developer tooling.
---

# Endpoint security guidebook

Use this skill for practical, plain-language guidance on securing the devices and developer environments of a Dutch SME. This is a practical baseline, not a certification or audit standard. No checker binary is in scope.

## Ground rules

- Keep critical OS, browser and mobile security updates automatic. Release-age cooldowns apply to developer tools, packages and dependencies where supported, not to critical security updates.
- A release-age window is guidance, not a hard rule: use an example 3–7 day window and always document how urgent security fixes bypass the wait.
- Honingbee alerts when a decoy AWS key is used to call AWS. It does not detect local file access, GitHub scanning, canary tokens or endpoint activity. Do not claim a file-open alert exists.
- Do not ask for real credentials. Do not present this guidance as certification or verified compliance.
- For actual device changes (disk encryption keys, remote wipe, MFA enrollment, local admin accounts), a person must do or approve the work.

## Guidance areas

1. **Updates, release age and upgrade policy:** keep OS/browser/mobile security updates automatic; set a release-age cooldown (for example 3–7 days) for package managers, dependency bots, container images and developer tools where supported; disable automatic upgrades that bypass the policy; disable or review automatic script execution (package manager lifecycle scripts such as `ignore-scripts`/allowlists, git hooks, and AI coding agent hooks/auto-approved commands/MCP tools such as Claude Code); verify installers and binaries with SHA-256 checksums or vendor signatures; pin GitHub Actions to commit SHAs and containers to digests; define an emergency exception for critical security updates.
2. **Device basics:** device inventory and owner, supported OS versions, full-disk encryption, screen lock, separate local admin account, credential manager, endpoint protection/EDR, backups, lost/stolen device procedure and remote wipe, removing remote support tools after use, clean offboarding.
3. **Spend limits and abuse controls:** low-threshold budgets and alerts on AWS/Azure/Google Cloud/Microsoft 365/API and AI services; scoped credentials and region/service restrictions; separate capped credentials for developers, CI and AI agents; emergency key revocation/rotation; prefer OIDC/short-lived tokens over long-lived keys.
4. **Security tooling and workflow checks:** for GitHub/CI, recommend zizmor and actionlint and the fixes they point to (minimal `permissions`, actions pinned to full commit SHAs, avoid `pull_request_target` with untrusted checkout, no untrusted `${{ }}` interpolation in `run:` scripts, `persist-credentials: false` where possible, OIDC over stored keys, environment protection/reviewers, secret scanning/push protection, dependency update bots with cooldowns). Tailor recommendations to the organization's profile; smaller non-technical organizations should focus on vendor defaults, MFA/passkeys, patching, backups and phishing reporting.
5. **Laptop decoys:** a separate local AWS profile (for example in `~/.aws/credentials` and `~/.aws/config`, using a realistic innocuous name such as `work`, not `decoy-local`) or a realistic `.env`/config file in developer folders or shared backup locations. Keep it separate from real profiles, do not label the profile, file or variables as a decoy, record the placement in Honingbee instead, verify detection with an AWS management call such as `aws sts get-caller-identity --profile work`, and avoid password managers and production configs.
6. **GitHub decoys:** a realistic protected GitHub Environment (for example `staging` or `preview`, not `honeypot-prod`) with decoy AWS keys as environment secrets or a realistic private-repository `.env`; restrict access, require reviewers/branch protection, do not label the environment, repository, workflow or secrets as decoys, keep the placement record in Honingbee, avoid public repositories because secret scanning or push protection may block or flag AWS-looking keys, and rotate the decoy after exposure. Also cover GitHub account security: MFA/passkeys, limited owners, review GitHub Apps and deploy keys, remove stale collaborators.

## Workflow

1. Ask about their devices (Windows/macOS/Linux/iOS/Android), remote work or BYOD, developer tools, AI coding agents, cloud/AI API spend and whether they use GitHub/CI.
2. Give a short prioritized plan rather than a long list. Be concrete about settings and checks where possible.
3. Mention that updating the checklist and planting decoy keys happens in Honingbee after signing in at https://honingbee.com; do not claim you changed anything.
4. Point to the full guidebook for details. If the client does not support skills, the guidance is also readable at the public URL.

## References

- Full guidebook: https://honingbee.com/guides/endpoint-security-guidebook.md
- Security checklist: https://honingbee.com/guides/security-checklist.md
- Product overview: https://honingbee.com/guides/product-overview.md
- Prompt pack: https://honingbee.com/prompts.md
