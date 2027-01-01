# Security checklist validation and framework mapping

**Status:** Working validation
**Date:** 2027-01-01

## Purpose

This document records how the Honingbee security checklist was validated and mapped against public Dutch and international guidance so the checklist is more than a collection of informal tips.

The result is an **alignment / inspiration mapping**, not a certification, audit report, official NCSC/CIS tool, or claim of full framework coverage. Checklist answers remain self-assessed by the organization.

## Sources reviewed

All sources were fetched on 2027-01-01.

1. **NCSC (Netherlands) — five basic principles of digital resilience**
   - https://www.ncsc.nl/basisprincipes
   - The five principles:
     1. Breng je risico's in kaart (map your risks / assets)
     2. Bevorder veilig gedrag (promote safe behaviour)
     3. Bescherm systemen, applicaties en apparaten (protect systems, applications and devices)
     4. Beheer toegang tot data en diensten (manage access to data and services)
     5. Bereid je voor op incidenten (prepare for incidents)
   - The Digital Trust Center now redirects to the NCSC; NCSC is the current Dutch authority surface for SME-oriented basic guidance.

2. **NCSC — Cyberbeveiligingswet (Cbw / NIS2) care duty**
   - https://www.ncsc.nl/cyberbeveiligingswet-nis2/zorgplicht
   - The Cyberbeveiligingswet entered into force on 15 August 2026 and applies to roughly 8,000 organizations in the Netherlands. The NCSC lists 10 care-duty measures: risk analysis, incident response, continuity/backup, supply-chain security, cyber hygiene and training, securing network/information systems, personnel/access/asset management, passkeys/MFA and secure communications, cryptography policy, and assessing effectiveness.
   - Important scope caveat: the Cbw applies to designated essential/important organizations, not every SME. The checklist uses the Cbw topics as a useful public baseline structure for Dutch SMEs, but completing the checklist does not make an organization Cbw-compliant or registered.

3. **NCSC — CyberVeilig Check / five basic principles self-scan**
   - https://www.ncsc.nl/beginnen-met-cybersecurity
   - https://www.ncsc.nl/tools
   - https://tools.ncsc.nl/cyberveilig-check
   - The NCSC offers the CyberVeilig Check for SMEs/self-employed and a Basisscan Cyberweerbaarheid based on the five basic principles. Honingbee does not copy those tools; the checklist is a self-assessment aid with a similar plain-language SME focus.

4. **CIS Critical Security Controls v8 / v8.1 — Implementation Group 1 (IG1)**
   - https://www.cisecurity.org/controls/cis-controls-list
   - https://www.cisecurity.org/controls/v8-1
   - https://www.cisecurity.org/controls/implementation-groups
   - https://www.cisecurity.org/controls/implementation-groups/ig1
   - https://cas.docs.cisecurity.org/en/latest/source/Controls1/
   - CIS Controls v8.1 defines IG1 as "essential cyber hygiene": 56 foundational safeguards for small/medium organizations with limited IT and security expertise. CIS notes that every enterprise should start with IG1.
   - The mapping uses safeguard numbers from CIS Controls v8/v8.1. Safeguards outside IG1 are marked `(IG2)` or `(IG3)` in the checklist references. Honingbee does not yet cover all 56 IG1 safeguards, so the checklist must not be marketed as "CIS IG1 certified" or "full IG1".

## Gaps found during validation

The first draft (8 sections / 31 items) already covered NCSC principles 2, 3, 4 and 5 well, but had clear gaps against NCSC principle 1 and CIS IG1:

| Gap | Action taken |
| --- | --- |
| No explicit asset inventory or software inventory (NCSC principle 1, CIS 1.1, 2.1) | Added new **Assets and risks** section with inventory, crown-jewels, annual risk/supplier review and data-retention items. |
| No explicit risk analysis / crown-jewels step (NCSC principle 1, Cbw measure 1) | Added crown-jewels and risk-review items. |
| No security awareness / training item (NCSC principle 2, CIS 14.1–14.6) | Added new **People** section with awareness and data-handling agreements. |
| No default-settings / supported-software items (NCSC principle 3, CIS 4.1, 4.6, 4.7, 2.2, 2.3, 9.1) | Added device default-settings and supported-software items. |
| No firewall / secure remote-access item (NCSC principle 3, CIS 4.4, 4.5, 6.4, 12.1) | Added network/firewall item. |
| No explicit incident response plan item (NCSC principle 5, CIS 17.1, 17.3) | Added incident-plan item and kept contacts/alerts/isolate/log items. |
| No explicit mapping shown to users | Every checklist item now carries public-framework references in the API/UI; the panel links to the NCSC principles, Cbw care duty and CIS Controls v8.1 and labels the checklist as self-assessed. |

## Mapping precision and caveats

Some references are direct safeguards; others are related or partial support:

- `email-payment` is an operational anti-fraud control; `CIS 14.2` is the related workforce-awareness safeguard, not a direct technical control for payment verification.
- `cloud-secrets` relates to `CIS 5.1` (account inventory) and `CIS 5.5 (IG2)` (service-account inventory) as supporting credential-hygiene safeguards rather than an exact secret-management safeguard.
- `assets-risk-review` links to `CIS 7.1` and `15.1` as related process safeguards; CIS does not have a single one-to-one annual SME risk-review safeguard in IG1.
- `websites-registrar` links to `CIS 1.1` (asset inventory) and `15.1` (service-provider inventory) as supporting controls; registrar locking is not a named CIS safeguard.
- `cloud-decoy` is a Honingbee-specific detection extension mapped to supporting CIS 8.2 / 13.1 (IG2) and NCSC/Cbw incident-preparation topics, not a one-to-one CIS requirement.
- `devices-release-age`, `devices-auto-upgrades`, `devices-auto-run-scripts`, `devices-ci-hardening` and `devices-checksums` are practical Honingbee guidance based on common supply-chain and developer-workflow hygiene (waiting periods, update policy, script-execution controls, CI workflow hardening and integrity verification); their CIS/NCSC/Cbw references are supporting/partial mappings rather than one-to-one safeguards.
- `cloud-spend-limits` is practical Honingbee guidance supporting abuse/cost containment; the CIS/NCSC/Cbw references are supporting/partial mappings rather than a named CIS safeguard.
- `devices-laptop-decoys` and `devices-github-decoys` are Honingbee extensions supporting detection of decoy-key misuse; detection is limited to AWS CloudTrail management API events (not local file access or S3 data-plane calls).

Use the references as orientation, not as a formal audit crosswalk. Release-age, auto-upgrade and checksum guidance is Honingbee practical guidance rather than a direct NCSC/CIS requirement; decoy items are Honingbee detection extensions. A qualified Dutch SME/insurer/accountant/IT-reseller review is still recommended before external sales use.

**Trademark attribution:** CIS® is a registered trademark of Center for Internet Security, Inc. Framework names are used for reference only; no endorsement or partnership is implied.

## Mapping table

The checklist item references shown in the UI are derived from `SECURITY_CHECKLIST_REFERENCES` in `packages/core/src/checklist/template.ts`. Abbreviations:

- **NCSC** = NCSC basisprincipe (1–5)
- **Cbw** = Cyberbeveiligingswet zorgplichtmaatregel (1–10)
- **CIS** = CIS Controls v8/v8.1 safeguard number; `(IG2)` / `(IG3)` marks safeguards outside IG1.

### Assets and risks

| Item | NCSC | Cbw | CIS |
| --- | --- | --- | --- |
| `assets-inventory` | 1 | 7 | 1.1, 2.1 |
| `assets-crown-jewels` | 1 | 1 | 3.1, 3.2 |
| `assets-risk-review` | 1 | 1, 4 | 7.1, 15.1 |
| `assets-data-retention` | 1 | — | 3.4, 3.5 |

### Accounts and sign-in

| Item | NCSC | Cbw | CIS |
| --- | --- | --- | --- |
| `accounts-mfa` | 4 | 8 | 6.3, 6.4, 6.5 |
| `accounts-admin` | 4 | 7 | 5.4, 6.5 |
| `accounts-password-manager` | 2, 4 | 8 | 5.1, 5.2 |
| `accounts-offboarding` | 4 | 7 | 5.3, 6.2 |

### Devices

| Item | NCSC | Cbw | CIS |
| --- | --- | --- | --- |
| `devices-updates` | 3 | 6 | 7.3, 7.4 |
| `devices-encryption` | 3 | 9 | 3.6, 4.3 |
| `devices-endpoint-protection` | 3 | 6 | 10.1, 10.2 |
| `devices-admin` | 4 | 7 | 5.4 |
| `devices-default-settings` | 3 | 6 | 4.1, 4.6, 4.7 |
| `devices-supported-software` | 3 | 6 | 2.1, 2.2, 2.3, 9.1 |
| `network-firewall` | 3 | 6 | 4.4, 4.5, 6.4, 12.1 |
| `devices-release-age` | 3 | 6 | 4.1, 7.4 — supporting release-age guidance |
| `devices-auto-upgrades` | 3 | 6 | 4.1, 4.6, 7.3 — supporting policy guidance |
| `devices-auto-run-scripts` | 3 | 6 | 4.1, 7.3 — supporting script-execution guidance |
| `devices-ci-hardening` | 1, 3 | 4, 6 | 2.1, 4.1, 7.3, 16.1 (IG2) — supporting CI hardening guidance |
| `devices-checksums` | 3 | 6 | 2.1, 2.2, 4.1 — supporting integrity guidance |
| `devices-laptop-decoys` | 5 | 2 | 8.2 — Honingbee extension supporting detection |
| `devices-github-decoys` | 5 | 2 | 8.2, 13.1 (IG2) — Honingbee extension supporting detection |

### Backups

| Item | NCSC | Cbw | CIS |
| --- | --- | --- | --- |
| `backups-automatic` | 5 | 3 | 11.1, 11.2 |
| `backups-restore` | 5 | 3 | 11.5 (IG2) |
| `backups-offline` | 5 | 3 | 11.3, 11.4 |
| `backups-cloud` | 5 | 3 | 11.1, 11.2, 11.3 |

### Email

| Item | NCSC | Cbw | CIS |
| --- | --- | --- | --- |
| `email-spf-dkim-dmarc` | 2 | — | 9.5 (IG2) |
| `email-phishing` | 2 | 5 | 14.2, 14.6 |
| `email-payment` | 2 | 5 | 14.2 |

### People

| Item | NCSC | Cbw | CIS |
| --- | --- | --- | --- |
| `people-awareness` | 2 | 5 | 14.1, 14.2, 14.3, 14.6 |
| `people-data-handling` | 2 | 5 | 14.4, 14.5 |

### Access

| Item | NCSC | Cbw | CIS |
| --- | --- | --- | --- |
| `access-inventory` | 1, 4 | 7 | 3.3, 5.1, 6.1, 15.1 |
| `access-least-privilege` | 4 | 7 | 3.3, 6.1, 6.8 (IG3) |
| `access-vendors` | 1 | 4 | 15.1 |
| `access-unused` | 4 | 7 | 5.3, 6.2 |
| `cloud-admin` | 4 | 7 | 5.4, 6.5 |

### Credentials and API keys

| Item | NCSC | Cbw | CIS |
| --- | --- | --- | --- |
| `cloud-secrets` | 4 | 7 | 5.1, 5.5 (IG2) |
| `cloud-keys` | 4 | 7 | 5.3, 5.5 (IG2) |
| `cloud-spend-limits` | 1, 4 | 7 | 5.4, 6.1 — supporting abuse/cost-limit guidance |
| `cloud-decoy` | 5 | 2 | 8.2, 13.1 (IG2) — Honingbee extension supporting detection; not a one-to-one CIS safeguard |

### Incidents

| Item | NCSC | Cbw | CIS |
| --- | --- | --- | --- |
| `incident-plan` | 5 | 2 | 17.1, 17.3 |
| `incident-contacts` | 5 | 2 | 17.2 |
| `incident-alerts` | 5 | 2 | 13.1 (IG2), 17.3 |
| `incident-isolate` | 5 | 2 | 17.4 (IG2) |
| `incident-log` | 5 | 2, 10 | 17.8 (IG2) |

### Websites

| Item | NCSC | Cbw | CIS |
| --- | --- | --- | --- |
| `websites-registrar` | 1, 3 | — | 1.1, 15.1 |
| `websites-https` | 3 | 9 | 3.10 (IG2) |
| `websites-patching` | 3 | 6 | 2.2, 7.4 |
| `websites-admin` | 4 | 7 | 6.3, 6.5 |

## What the mapping does and does not mean

**Does:**
- Gives each checklist item a traceable public source so users and partners can see why it is there.
- Ensures the baseline covers all five NCSC basic principles and the major Cbw care-duty themes.
- Covers a large part of CIS IG1 and marks safeguards outside IG1 rather than hiding them.

**Does not:**
- Certify an organization, provide an audit opinion, or satisfy a regulator or insurer's evidence requirements.
- Replace a risk analysis or the organization's own policy.
- Cover every CIS IG1 safeguard or every Cbw requirement. Examples not yet represented as dedicated items: CIS 1.2/2.3 unauthorized-asset/software handling as a separate check, 4.2 network configuration, 4.4/4.5 firewall specifics beyond one item, 8.x audit-log management, 10.3 removable media autorun, 12.1 network equipment patching as a dedicated check, and 14.7/14.8 awareness topics.
- Include the Cbw registration/incident-reporting obligations or sector-specific rules.
- Automatically verify answers. Self-attested items stay visibly self-attested; any future verified checks should be labelled separately.

## Recommended next steps

1. **Have a Dutch SME/insurer/accountant/IT-reseller review the wording and mapping** before using it in sales or insurance conversations.
2. **Consider adding a short evidence field per item** (already supported as the note field) and an export/print cover page stating the framework mapping and self-assessment disclaimer.
3. **When endpoint guidebook is added**, align it explicitly to CIS Controls 3.6, 4.3, 4.4, 4.5, 4.7, 7.3, 7.4, 10.1, 10.2, 10.3, 11.x and NCSC basic principles 3 and 4.
4. **Re-check framework versions yearly**; CIS Controls v8.1 and NCSC pages can change, and Cbw guidance will mature after entering into force in August 2026.
