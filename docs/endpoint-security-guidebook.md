# Endpoint security guidebook

Practical guidance for Dutch SMEs securing the laptops, phones and developer environments they use. This is a practical baseline, not a certification or audit standard. It complements the organization security checklist; the developer and endpoint topics are in the **Devices** section and the decoy topics also relate to **Credentials and API keys** and **Incident**.

## 1. Updates, release age and upgrade policy

The aim is to be deliberate about *what* updates automatically and *when* a newly released version is allowed onto company devices.

- **Keep critical security updates automatic:** operating system, browser and mobile OS security updates should remain enabled and install promptly. Delaying everything creates more risk than it removes.
- **Set a release age or cooldown for developer tools, packages and dependencies:** choose a short waiting window (for example 3–7 days depending on risk tolerance) after a release before routine upgrades, giving the vendor and community time to catch a compromised or broken release. Apply this where the tooling supports it:
  - Package managers and lockfiles (for example pnpm/npm/yarn release-age or minimum-age settings where supported).
  - Dependency update bots (for example Renovate or Dependabot cooldown/minimum release age).
  - GitHub Actions pinned to commit SHAs, with action updates reviewed and aged.
  - Container base images and digests with an age policy where practical.
  - Internal update policies for developer apps and CLI tools.
- **Disable automatic upgrades when they bypass the policy:** some tools auto-upgrade on their own schedule (IDE extensions, package managers, container tooling, Homebrew-style package managers, browser extensions, desktop apps). For those, disable or centrally control automatic upgrades so the release-age and approval process applies. Keep OS and browser security updates automatic.
- **Disable or review automatic script execution:** package managers, git hooks, IDE tasks and AI coding agents can run code automatically after a repository is opened, a dependency is installed or a developer approves a prompt.
  - For package managers, disable install/lifecycle scripts by default where supported (for example npm/pnpm/yarn `ignore-scripts` or explicit build-script allowlists) and enable only the packages and repositories you reviewed. Use lockfiles, frozen installs and isolated devcontainers or workspaces for untrusted projects.
  - For AI coding agents such as Claude Code, review hooks, auto-approved shell commands, permission modes and connected MCP/tool servers. Do not let an agent run arbitrary commands or download/execute scripts without approval; scope agent credentials and tokens to least privilege and avoid exposing production secrets to agent sessions.
- **Checksums and signatures:** verify downloaded installers, binaries and scripts with vendor SHA-256 checksums and/or signatures (GPG, Apple notarization/code signing, Windows Authenticode). Pin CI dependencies to commit SHAs and container images to digests.
- **Emergency exception:** define how the organization applies an out-of-band critical security update quickly without waiting for the normal release age.

## 2. Device basics

These reuse the practical baseline in the organization checklist:

- Device inventory, owner and supported OS versions.
- Full-disk encryption, screen lock, a separate local admin account, and a credential manager.
- Endpoint protection or EDR enabled and monitored.
- Backups, a lost/stolen device procedure and remote wipe.
- Remote support tools removed after use; employee offboarding.

## 3. Decoys on endpoints and developer environments

The aim is to place decoy credentials where an attacker with access to a laptop or developer account might look. Honingbee alerts when a decoy AWS key is used to call AWS; it does not detect someone opening or reading a local file.

### Laptops

- **AWS credential profiles:** add a Honingbee decoy AWS key as a separate local profile (for example in `~/.aws/config` and `~/.aws/credentials`, using a realistic innocuous name such as `work` rather than `decoy-local`). Honingbee detects when the key is used to make AWS API calls and shows it in Activity. Keep the planted profile separate from real profiles, and record where it is planted in Honingbee's own notes rather than labeling the profile, file or variables as a decoy.
- **Credential files and configs:** place realistic-looking `.env` files, configuration snippets or credential files in developer project directories or shared backup locations where an intruder or malware might search. Use realistic names consistent with the project (not `decoy`, `honeypot` or `canary`) and Honingbee AWS decoy keys so use of the key triggers detection.
- **Limits:** Honingbee detects use of the decoy AWS key, not whether someone opened or read a local file. Local file-access detection would need endpoint tooling or canary tokens (future). Do not imply a file-open alert exists today.
- Avoid putting decoys into password managers or production configs where they could be mistaken for real credentials or break tooling.

### GitHub environments and repositories

- **Decoy deployment environment:** create a realistic protected GitHub Environment (for example `staging` or `preview`, not `honeypot-prod`) with Honingbee decoy AWS keys as environment secrets (`AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`) or in a realistic private-repository `.env` file accessible to workflows. If a repository, runner or developer account is compromised and the decoy key is used, Honingbee detects it and alerts you.
- **Environment protections:** restrict who can deploy or access the environment, require reviewers and branch protection, and keep the placement record in Honingbee. Do not label the environment, repository, workflow or secrets as decoys or honeypots; keep the environment's name and purpose consistent with your normal projects.
- **Secret scanning caveat:** GitHub secret scanning or push protection may detect committed AWS-looking keys and block or alert on pushes. Prefer private repositories and GitHub Environment secrets or an allowlisted test path; do not commit decoy keys to public repositories unless you understand the secret-scanning behavior.
- **Rotation:** replace or revoke the decoy key if the repository or environment is exposed or suspicious activity appears. Honingbee supports replacing decoy keys; the old generation is revoked and remains linked to historical events. Plant the new key where the old one was.
- **GitHub account security:** use MFA or passkeys on GitHub accounts, limit organization owners, review installed GitHub Apps and deploy keys, and remove stale collaborators.

## 4. Spend limits and abuse controls on credentials

A stolen key, leaked token or runaway automation can create expensive cloud resources or consume paid AI/API quotas before anyone notices. Treat spend limits as a detection and containment layer alongside least-privilege permissions:

- Set budgets and low-threshold billing/usage alerts on AWS, Azure, Google Cloud, Microsoft 365/API providers and AI services (for example OpenAI, Anthropic or your own API providers). Send alerts to a monitored inbox or chat channel, not only the billing owner.
- Restrict production credentials to the services, regions and resources they need; deny expensive GPU/instance families or regions for developer, CI and automation credentials where practical.
- Give developer laptops, CI jobs and AI agents separate credentials with their own quotas/spend caps rather than shared admin keys.
- Review usage and spend after any suspected key exposure and keep a documented emergency revocation/rotation step for high-risk keys.
- Use OIDC/workload identity or short-lived tokens instead of long-lived cloud keys where supported.

## 5. Security tooling and workflow checks

Choose tooling based on the organization's profile and stack rather than running every scanner. Recommendations from tools are most useful when you fix the general class of problem they identify, not only the single finding:

- **GitHub Actions / CI workflows:** if you use GitHub or similar CI/CD, run static analysis such as **zizmor** and **actionlint** on workflows (and review their findings in pull requests). Apply the underlying guidance they check for:
  - use minimal `permissions` (start read-only and grant per job as needed);
  - pin third-party actions to full commit SHAs and review updates with a release-age cooldown;
  - avoid `pull_request_target` with checkout of untrusted code;
  - never interpolate untrusted event input (`${{ github.event... }}`) directly into `run:` shell scripts;
  - set `persist-credentials: false` where checkout credentials are not needed and prefer short-lived OIDC tokens over stored cloud keys;
  - protect deployments with environments/reviewers and avoid exposing secrets to forked pull requests.
- **Dependencies and secrets:** enable dependency update bots (Renovate/Dependabot) with cooldown/release-age settings, secret scanning and push protection, and a lockfile/checksum policy. Use a software composition or vulnerability scanner where it fits the stack; avoid chasing every low-risk alert before fixing reachable, high-impact issues.
- **AI coding agents and developer tooling:** review agent hooks, command approval settings, MCP/tool servers and API keys as part of the same tooling review. Give agents scoped credentials with spend limits and isolated workspaces, and keep human approval for destructive or production changes.
- **Smaller non-technical organizations:** prioritize vendor security defaults, MFA/passkeys, patching, backups and phishing reporting; workflow scanners such as zizmor are only relevant when the organization actually maintains GitHub/CI workflows or developer repositories.
