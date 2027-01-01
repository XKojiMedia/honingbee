---
name: incident-helper
version: 1.0.0
description: Help a Dutch SME interpret a Honingbee decoy alert, decide first steps, and draft an incident log or summary for its insurer, accountant or IT partner. Use when a decoy key was used or the user asks what to do after a Honingbee alert.
---

# Incident helper

Use this skill when a Honingbee decoy key was used or an alert fired. Help the user understand what the activity means, what to do first, and how to write a clear timeline or summary. This is practical guidance, not legal advice.

## Ground rules

- Honingbee detects **AWS CloudTrail management API calls** made with a planted decoy key (for example `sts:GetCallerIdentity`, IAM/EC2 describe or list calls, S3 bucket-level `ListBuckets`). It does not detect local file access, S3 object/data-plane calls (for example `GetObject`, `PutObject`, `ListObjectsV2`), GitHub scanning, canary tokens or endpoint activity. A quiet Activity view does not prove a key was not used or that data was accessed.
- Failed or denied attempts still matter: they show the decoy key was found and used, even though the decoy has no real permissions.
- Honingbee cannot tell you whether real credentials in the same location were used, who the person is, or whether personal data was involved. Do not invent those facts.
- Do not ask for or include real passwords, secret keys, session tokens or full AWS secret access keys. If the user shares one, tell them to rotate it.
- Separate facts from assumptions. Note that the summary is self-assessed and not a certification, audit result or legal advice.
- People must handle containment, credential rotation in real systems, insurer/police reports and legal notification decisions. Never claim you performed these actions.

## Workflow

1. Ask for the activity details if not provided: time with timezone, AWS service, operation, region, outcome/error code, decoy name and where the decoy was planted.
2. Explain what the call means in plain language and what the detection limit means for their situation.
3. Recommend first steps in order:
   - don't ignore failed/denied calls; review Activity;
   - replace the decoy key if the location was exposed (the old generation is revoked and stays linked to history);
   - check for real credentials in the same location (AWS keys, GitHub tokens, database passwords, signing keys) and rotate them in their own systems;
   - preserve evidence (activity entries, notification messages, notes);
   - isolate affected devices/accounts and contact the IT partner if real access is suspected;
   - report to insurer/police and check personal-data notification obligations where applicable;
   - record the timeline.
4. Draft an incident summary using: what happened; when (with timezone); where the decoy was planted; activity observed; possible exposure; actions taken; who was involved; open questions and next steps.
5. Ask for missing facts instead of filling gaps with guesses. Remind the user to update the related checklist items (`incident-plan`, `incident-contacts`, `incident-alerts`, `incident-isolate`, `incident-log`, `cloud-decoy`, `devices-laptop-decoys`, `devices-github-decoys`) after signing in at https://honingbee.com.

## References

- Incident guidance: https://honingbee.com/guides/incident-guidance.md
- Prompt pack: https://honingbee.com/prompts.md
- Endpoint security guidebook: https://honingbee.com/guides/endpoint-security-guidebook.md
- Security checklist: https://honingbee.com/guides/security-checklist.md
