# Endpoint security guidebook

Practical guidance for Dutch SMEs securing the laptops, phones and developer environments they use. This is a practical baseline, not a certification or audit standard. It complements the organization security checklist; the developer and endpoint topics are in the **Devices** section and the decoy topics also relate to **Cloud** and **Incident**.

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
