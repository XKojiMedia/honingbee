# Endpoint security guidebook and checklist (draft)

**Status:** Rough draft / brainstorm captured — the rough topics below are included in the **Devices** section of the baseline checklist.
**Date:** 2027-01-01

## Purpose

A practical, printable and in-app guide that helps Dutch SMEs secure the laptops, phones and developer environments they actually use — with a checklist they can complete per device or across the organization.

This is a practical baseline, not a certification or audit standard. It should stay plain-language and complement the organisation security checklist (accounts, backups, incidents, etc.).

## Rough scope and themes

### 1. Updates, release age and upgrade policy

The idea is to be deliberate about *what* updates automatically and *when* a newly released version is allowed onto company devices.

- **Keep critical security updates automatic:** operating system, browser and mobile OS security updates should remain enabled and install promptly. Delaying everything creates more risk than it removes.
- **Set a release age / cooldown for developer tools, packages and dependencies:** include this as a guidebook topic and checklist item. The organisation chooses a short waiting window (for example 3–7 days depending on risk tolerance) after a release before routine upgrades, giving the vendor/community time to catch a compromised or broken release. Apply this "release age everywhere" where the tooling supports it:
  - Package managers and lockfiles (for example pnpm/npm/yarn release-age/minimum-age settings where supported).
  - Dependency update bots (Renovate/Dependabot cooldown/minimum release age).
  - GitHub Actions pinned to commit SHAs, with action updates reviewed/aged.
  - Container base images / Digests with an age policy where practical.
  - Internal update policies for developer apps and CLI tools.
- **Disable automatic upgrades in cases where they bypass the policy:** some tools auto-upgrade on their own schedule (IDE extensions, package managers, container tooling, Homebrew-style package managers, browser extensions, desktop apps). For those, disable or centrally control automatic upgrades so the release-age/approval process applies. Keep OS/browser security updates automatic.
- **Checksums and signatures:** verify downloaded installers, binaries and scripts with vendor SHA-256 checksums and/or signatures (GPG, Apple notarization/code signing, Windows Authenticode). Pin CI dependencies to commit SHAs/digests.
- **Emergency exception:** define how the organisation applies an out-of-band critical security update quickly without waiting for the normal release age.

### 2. Device basics

Reuse the practical baseline already in the organisation checklist:

- Device inventory, owner and supported OS versions.
- Full-disk encryption, screen lock, separate local admin account, credential manager.
- Endpoint protection / EDR enabled and monitored.
- Backups, lost/stolen device procedure and remote wipe.
- Remote support tools removed after use; employee offboarding.

### 3. Honeypots / decoys on endpoints and developer environments

The aim is to place decoy credentials where an attacker with access to a laptop or developer account might look. Detection depends on the decoy type — be explicit about what Honingbee can and cannot detect.

#### Laptops

- **Decoy AWS profiles:** add a Honingbee decoy AWS key as a separate local profile (for example in `~/.aws/config` and `~/.aws/credentials`, like a `decoy-local` profile with a decoy access key/secret). Honingbee detects **AWS CloudTrail management API calls** made with the key (for example `sts:GetCallerIdentity`, IAM/EC2 describe/list calls, S3 bucket-level `ListBuckets`). S3 object/data-plane calls (for example `GetObject`/`PutObject`/`ListObjectsV2`) are **not** logged by the current trail and will not appear in Activity; a quiet result does not prove safe. Keep decoy profiles clearly separated from real profiles and document which profile is a decoy.
- **Decoy files/configs:** place realistic-looking `.env` files, configuration snippets or credential files in developer project directories or shared backup locations where an intruder or malware might search. Use Honingbee AWS decoy keys so usage triggers existing detection.
- **Limits:** Honingbee detects use of the decoy AWS key for CloudTrail management events, not opening/reading a local file or data-plane calls. Local file-access detection would need endpoint tooling/canary tokens (future). Do not imply a file-open alert exists today.
- **Decoy budget:** each Honingbee decoy provides one live AWS key (Free allows 3 decoys, Essential allows 10), so plan placements across repos, laptops and environments accordingly.
- Avoid putting decoys into password managers or production configs where they could be mistaken for real credentials or break tooling.

#### GitHub environments and repositories

- **Decoy deployment environment:** create a dedicated GitHub Environment (for example `honeypot-prod` or a staging-like environment) with Honingbee decoy AWS keys as environment secrets (`AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`) or in a private-repository decoy `.env` file accessible to workflows. If a repository, runner, or developer account is compromised and the decoy key is used for an AWS management API call, Honingbee's AWS detection fires; data-plane-only usage (such as S3 object reads) is not covered by the current trail.
- **Environment protections:** restrict who can deploy/access the environment, require reviewers/branch protection, and document the environment's decoy purpose.
- **Secret scanning caveat:** GitHub secret scanning / push protection may detect committed AWS-looking keys and block or alert on pushes. Prefer private repositories and GitHub Environment secrets or an allowlisted test path; do not commit decoy keys to public repositories unless you understand the secret-scanning behavior.
- **Rotation:** rotate/revoke the decoy key if the repository/environment is exposed or suspicious activity appears; Honingbee supports replacing decoy keys.
- **GitHub account security:** MFA/passkeys on GitHub accounts, limited org owners, review installed GitHub Apps and deploy keys, and remove stale collaborators.

### 4. Checklist item structure for the guidebook

Each guidebook section should translate into practical checklist items using the same organization-scoped checklist model as the baseline checklist:

- What to do (the setting/action, e.g. configure a release-age window in package/update tooling, disable an auto-upgrade path, verify a checksum, place a decoy profile).
- Why it matters in one or two sentences.
- How to check or implement it (concrete Windows/macOS/Linux steps where useful).
- Status (`todo`, `in_progress`, `done`, `not_applicable`) and optional note/evidence.
- Framework references where applicable (NCSC basic principles 3 and 5; Cbw care-duty measures 2 and 6; CIS Controls 2.1, 2.2, 3.6, 4.1, 4.3–4.7, 7.3, 7.4, 8.2, 10.1–10.3, 11.x, 13.1 (IG2)). See `docs/checklist-validation.md` for caveats: release-age/auto-upgrade/checksum mappings are supporting/partial, and decoy items are Honingbee extensions.
- Self-assessed label; no separate checker binary is in scope.

## Decisions so far

- The rough topics are included in the baseline checklist **Devices** section (10 sections / 46 items), using the existing item/status/note model and framework references.
- Release age is guidebook/checklist content: use an example 3–7 day window, keep OS/browser/security updates on a fast schedule, and document urgent security-update exceptions.
- Honeypots in scope are Honingbee AWS decoy keys in laptop profiles/configs and GitHub Environments/private repositories. Detection is limited to CloudTrail management API events; local file access, canary tokens and data-plane calls are out of scope.
- GitHub decoys use protected Environment secrets or a private-repo decoy `.env`; avoid public repositories because of secret scanning/push protection.
- No checker binary is planned for this phase.

## Open questions / decisions to make

- What exact default release-age window should the guidebook recommend (e.g. 3 days, 7 days, risk-based)?
- Which tools should have concrete macOS/Windows/Linux instructions first (pnpm/npm, GitHub Actions, Homebrew, VS Code, Docker, JetBrains, etc.)?
- Should per-device records/checklist runs be added later, or is the organization-wide Devices section enough?

## Appendix: rough brainstorm checklist

- [ ] Endpoint security guidebook
  - [ ] Set release age everywhere
  - [ ] Disable automatic upgrades in some cases
  - [ ] Checksums
  - [ ] Honeypots
    - [ ] Laptops
    - [ ] GitHub environments
