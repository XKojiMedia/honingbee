# Decoy alert and incident guidance

Honingbee alerts you when a planted AWS decoy key is used for an AWS CloudTrail management API call. That is a signal that someone or something found and tried the key. It does not tell you by itself who did it, whether they also have real credentials, or whether data was accessed.

This is practical guidance, not legal advice. For serious incidents, involve your IT partner, insurer or legal adviser and follow your own incident plan.

## First steps

1. **Do not ignore failed or denied attempts.** An `AccessDenied` response still means the decoy key was found and used. The decoy has no real permissions, so the call did not succeed, but the location where the key was planted may be exposed.
2. **Check the Activity view.** Look at the AWS service, operation, region, time, outcome and decoy name. Check whether the call came from an expected device or workflow, or from an unknown address.
3. **Replace the decoy key if its location was exposed.** Rotating or replacing the decoy in Honingbee revokes the old key generation and keeps it linked to historical events. Plant the new key where the old one was.
4. **Check for real credentials in the same location.** If a repository, CI environment, laptop profile or config file held the decoy, check what real credentials were stored there (AWS keys, GitHub tokens, database passwords, signing keys) and rotate those too in their own systems.
5. **Preserve evidence.** Keep the Activity entries, notification messages and notes about who noticed what and when. Do not delete the decoy or its history until you have recorded what happened.
6. **Contain and escalate if needed.** If there are signs of real system access, follow your incident plan: isolate affected devices or accounts, disable compromised sessions, contact your IT partner, and report to your insurer or the police where applicable. Check whether personal data was involved and whether your organization has notification obligations.
7. **Record the timeline.** Write down the detection time, what happened, what you checked, what you changed and who was involved.

## What Honingbee can and cannot tell you

- Honingbee detects **AWS CloudTrail management API calls** made with a planted decoy key (for example `sts:GetCallerIdentity`, IAM/EC2 describe or list calls, or S3 bucket-level `ListBuckets`).
- S3 object/data-plane calls (for example `GetObject`, `PutObject` or `ListObjectsV2`) are **not** logged by the current trail and will not appear in Activity. A quiet Activity view does not prove a key was not used.
- Honingbee does not detect local file access, canary-token touches, GitHub secret scanning or endpoint activity. It does not inspect your real cloud accounts or tell you whether real credentials were used.
- The security checklist and any incident summary you write are self-assessed; they are not a certification, audit result or guarantee.

## Incident summary template

Use this outline when preparing a summary for your insurer, accountant, IT partner or management:

- **What happened:** one or two plain-language sentences.
- **When:** detection time and the time of the AWS call, including timezone.
- **Where the decoy was planted:** repository, CI environment, laptop profile, config file or folder.
- **Activity observed:** AWS service, operation, region, outcome and error code; whether the call succeeded or was denied.
- **Possible exposure:** which real credentials or systems were stored in the same location.
- **Actions taken:** decoy rotated, real credentials rotated, accounts disabled, devices checked, people contacted, evidence preserved.
- **Who was involved:** responders and external contacts.
- **Open questions and next steps:** what is still unknown and what is planned.

## Related checklist items

- `incident-plan`, `incident-contacts`, `incident-alerts`, `incident-isolate`, `incident-log`
- `cloud-decoy`, `devices-laptop-decoys`, `devices-github-decoys`
