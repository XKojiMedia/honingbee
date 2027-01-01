---
name: honingbee-setup
version: 1.0.0
description: Plan where to plant Honingbee AWS decoy keys, how to verify detection, and how to connect Slack or Discord alerts. Use when an SME asks how to set up or get started with Honingbee. Without an authenticated connection you can explain and draft; you cannot read or change a Honingbee account.
---

# Honingbee setup helper

Use this skill to help a Dutch SME plan its first Honingbee decoys and alert channels. You are working with public product knowledge only unless the user has an authenticated Honingbee connection; you cannot read or change their organization.

## Ground rules

- Honingbee currently supports AWS decoy access keys, Slack/Discord alerts and a self-assessed security checklist. Do not claim other providers, email alerts, investigations or a public API/MCP connection exist.
- Each decoy provides one live AWS access key: Free allows 3 decoys and 1 notification channel; Essential allows 10 decoys and 3 channels. Business and partner needs go through `info@honingbee.com`.
- Honingbee detects **AWS CloudTrail management API calls** made with a planted decoy key (for example `sts:GetCallerIdentity`, IAM/EC2 describe or list calls, S3 bucket-level `ListBuckets`). It does not detect local file access, S3 object/data-plane calls (for example `GetObject`, `PutObject`, `ListObjectsV2`), GitHub scanning, canary tokens or endpoint activity. A quiet Activity view does not prove a key was not used.
- Never ask for real passwords, secret keys, session tokens or full AWS secret access keys. If a user shares one by mistake, tell them to rotate it.
- Do not present Honingbee or the checklist as a certification or guarantee. Signing in at https://honingbee.com is done by a person.

## Workflow

1. Ask for the facts you need: cloud and developer tools used, where real credentials live (repositories, CI environments, laptops, shared folders), team size and access, whether Slack or Discord is used, and current plan or decoy limit.
2. Explain decoys in plain language: a realistic AWS access key with no real permissions, planted where an attacker with access to a repository, laptop or CI environment might search.
3. Draft a short placement plan, for example:
   - a separate local AWS profile in `~/.aws/credentials` and `~/.aws/config` using a realistic name such as `work` (not `decoy-local`);
   - a protected GitHub Environment secret named like a normal deployment environment (for example `staging`, not `honeypot`), or a realistic private-repository `.env` (avoid public repositories because GitHub secret scanning or push protection may block or flag AWS-looking keys);
   - a realistic `.env` or config file in a developer project or shared backup location.
   Use realistic file, profile, variable and environment names consistent with normal projects; do not label the planted profile, file, environment or secret as a decoy. Record the placement in Honingbee's notes instead. Avoid password managers and production configs where the decoy could be mistaken for a real credential or break tooling.
4. Explain how to check detection with an AWS management call, for example `aws sts get-caller-identity --profile work`, and where to see the result in Activity.
5. Explain Slack or Discord alert channels: create a channel, add a Honingbee notification channel with the webhook URL, and keep the channel private. The webhook URL is a secret; do not ask the user to paste it into chat.
6. Explain rotation: replacing a decoy key revokes the old key generation and keeps it linked to historical events; plant the new key where the old one was. If a location was exposed, also check and rotate real credentials stored there.
7. Point to the public guides and say what the user must do themselves in the app after signing in at https://honingbee.com. If the client does not support skills, give the setup prompt from https://honingbee.com/prompts.md.

## References

- Product overview: https://honingbee.com/guides/product-overview.md
- Endpoint security guidebook: https://honingbee.com/guides/endpoint-security-guidebook.md
- Incident guidance: https://honingbee.com/guides/incident-guidance.md
- Prompt pack: https://honingbee.com/prompts.md
