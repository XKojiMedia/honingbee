# Agent guide

Before making changes, read:

- [`docs/security-best-practices.md`](docs/security-best-practices.md) — security principles and the change checklist to evaluate against.
- [`docs/security-guidelines.md`](docs/security-guidelines.md) — customer-facing disclosure rules and UI/API security requirements.

For any server-side, infrastructure, IAM, auth, secret, tenant-boundary, or outbound-network change:

1. Run through the change review checklist in `docs/security-best-practices.md`.
2. Send the diff/scope to the **Security check** bot when the Orca bot is available (`orca bot list`, then `orca orchestration send --to 'bot:Security check' --type question ...`). If it cannot take the review, perform the manual checklist review and state that in the response.
3. Never commit secrets, `.env` files, Terraform state/tfvars, webhook URLs, or external IDs.

UI-only changes still require the Playwright browser smoke verification and keeping admin/tenant surfaces isolated.
