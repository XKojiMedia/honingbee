export const messages = {
  en: {
    "app.tagline": "Practical security for small businesses.",
    "app.notFoundTitle": "Page not found",
    "app.notFoundDesc": "The page you requested could not be found.",
    "app.loadingWorkspace": "Loading your workspace…",
    "app.redirecting": "Redirecting…",
    "app.signedInAs": "Signed in as {{email}}",
    "app.organizations": "Organizations",
    "app.peopleInvites": "People & invites",
    "app.nav.workspace": "Workspace",
    "app.nav.settings": "Settings",
    "app.nav.people": "People",
    "app.nav.admin": "Admin",
    "app.tab.decoys": "Decoys",
    "app.tab.activity": "Activity",
    "app.tab.notifications": "Notifications",
    "app.tab.checklist": "Checklist",
    "app.createOrgTitle": "Create your first organization",
    "app.createOrgDesc":
      "Create an organization to start planting decoys and generating AWS keys.",
    "app.createOrg": "Create organization",
    "app.language": "Language",
    "landing.nav.signIn": "Sign in",
    "landing.eyebrow": "AWS decoy keys and security checklist",
    "landing.heroDesc":
      "Plant realistic AWS decoy keys where attackers look and work through a practical security checklist. When a key is used, see it fast and get notified where your team works.",
    "landing.ctaPrimary": "Get started with Google",
    "landing.ctaSecondary": "See how it works",
    "landing.mock.title": "Decoy key used",
    "landing.mock.detail": "ListUsers · IAM · AccessDenied",
    "landing.mock.meta": "203.0.113.10 · us-east-1 · just now",
    "landing.mock.badge": "Caught",
    "landing.featuresTitle": "Everything you need to cover the security basics",
    "landing.featuresDesc":
      "Catch use of planted keys, keep an eye on the basics, and know what to do next.",
    "landing.feature1Title": "Planted decoy keys",
    "landing.feature1Desc":
      "Create a decoy and get an AWS access key to plant in a repo, CI config, README or secret store. One live key per decoy.",
    "landing.feature2Title": "Activity you can act on",
    "landing.feature2Desc":
      "See who used a key, which AWS action they tried, from where and when — including failed denied attempts.",
    "landing.feature3Title": "Alerts in Slack or Discord",
    "landing.feature3Desc":
      "Send alerts to the channels your team already watches, with webhook URLs stored encrypted at rest.",
    "landing.feature4Title": "A practical security checklist",
    "landing.feature4Desc":
      "Work through the basics for accounts, devices, backups, email, access, cloud, incidents and websites. Track progress and keep short notes in Dutch or English.",
    "landing.stepsTitle": "How it works",
    "landing.step1Title": "Create a decoy",
    "landing.step1Desc": "Give it a name and note where you plan to plant it.",
    "landing.step2Title": "Plant its AWS key",
    "landing.step2Desc": "Copy the key once and place it where a curious attacker might find it.",
    "landing.step3Title": "Get alerted early",
    "landing.step3Desc": "When the key is used, activity appears fast and your channels get notified.",
    "landing.step4Title": "Work through the checklist",
    "landing.step4Desc":
      "Review the security basics for your organization and keep notes on what is done.",
    "landing.bottomTitle": "Ready to cover your security basics?",
    "landing.bottomDesc":
      "Sign in with Google to plant your first decoy and start the security checklist in under a minute.",
    "landing.bottomCta": "Sign in with Google",
    "landing.footer": "Honingbee — practical security for small businesses.",
    "common.cancel": "Cancel",
    "common.working": "Working…",
    "common.dismiss": "Dismiss",
    "common.copy": "Copy",
    "common.copied": "Copied",
    "common.done": "Done",
    "common.loading": "Loading…",
    "secret.title": "AWS key details",
    "secret.description": "Key {{id}} · version {{version}}",
    "secret.copyNote":
      "Copy these values and store them somewhere safe. Showing a key is recorded in the audit log.",
    "secret.secret_access_key": "Secret access key",
    "secret.access_key_id": "Access key ID",
    "status.active": "Active",
    "status.disabled": "Disabled",
    "status.archived": "Archived",
    "status.revoking": "Revoking",
    "status.provisioning": "Provisioning",
    "status.revoked": "Revoked",
    "status.failed": "Failed",
    "status.failure": "Failed",
    "status.deleted": "Deleted",
    "status.unavailable": "Unavailable",
    "status.maintenance": "Maintenance",
    "status.success": "Succeeded",
    "status.sent": "Sent",
    "status.pending": "Pending",
    "status.sending": "Sending",
    "status.unknown": "Unknown",
    "status.todo": "To do",
    "status.in_progress": "In progress",
    "status.done": "Done",
    "status.not_applicable": "Not applicable",
    "placement.git_repository": "Git repository",
    "placement.ci_cd_environment": "CI/CD environment",
    "placement.configuration_file": "Configuration file",
    "placement.developer_documentation": "Developer docs",
    "placement.shared_storage": "Shared storage",
    "placement.internal_application": "Internal app",
    "placement.other": "Other",
    "decoys.title": "Decoys",
    "decoys.description": "Select a decoy to manage its AWS key and details.",
    "decoys.new": "New decoy",
    "decoys.emptyTitle": "No decoys yet.",
    "decoys.emptyDesc": "Create a decoy and get its first AWS key right away.",
    "decoys.emptyCta": "Create your first decoy",
    "decoys.limitReached": "You've reached the limit of 3 decoys per organization.",
    "decoys.selectTitle": "Select or create a decoy",
    "decoys.selectDesc":
      "Every decoy gets one live AWS key. Create a decoy to generate its key and start watching for stolen credentials.",
    "decoys.noDesc": "No description",
    "decoys.location": "Location",
    "decoys.locationNotes": "Location notes",
    "decoys.tags": "Tags",
    "decoys.created": "Created",
    "decoys.disable": "Disable",
    "decoys.activate": "Activate",
    "decoys.restore": "Restore",
    "decoys.archive": "Archive",
    "decoys.edit": "Edit details",
    "decoys.saveChanges": "Save changes",
    "decoys.saving": "Saving…",
    "decoys.newDialogTitle": "New decoy",
    "decoys.newDialogDesc":
      "Add a decoy and note where you'll plant it. Its AWS key is generated right away.",
    "decoys.name": "Name",
    "decoys.desc": "Description",
    "decoys.descPlaceholder": "Optional notes",
    "decoys.locationPlaceholder": "Select a location…",
    "decoys.locationNotesPlaceholder": "e.g. README in the docs repo",
    "decoys.tagsLabel": "Tags (comma-separated)",
    "decoys.tagsPlaceholder": "docs, aws",
    "decoys.creating": "Creating…",
    "decoys.create": "Create decoy",
    "decoys.namePlaceholder": "Docs repo AWS key",
    "decoys.errKeyFailed": "Decoy created, but generating its AWS key failed: {{error}}",
    "decoys.loading": "Loading decoys",
    "key.title": "AWS key",
    "key.description":
      "Each decoy has one live AWS key. Replace it anytime without changing the decoy.",
    "key.generate": "Generate AWS key",
    "key.generating": "Generating…",
    "key.activateNote": "Activate this decoy to generate an AWS key.",
    "key.loading": "Loading AWS key",
    "key.accessKey": "AWS access key",
    "key.versionCreated": "Version {{version}} · Created {{date}}",
    "key.provisioning": "This key is still being prepared. Refresh in a moment.",
    "key.revoking": "This key is being removed.",
    "key.show": "Show key",
    "key.showing": "Showing…",
    "key.replace": "Replace key",
    "key.replacing": "Replacing…",
    "key.delete": "Delete key",
    "key.deleting": "Deleting…",
    "key.emptyTitle": "No AWS key yet.",
    "key.emptyDesc": "Generate a key to plant this decoy where an attacker can find it.",
    "key.previous": "Previous keys ({{count}})",
    "key.version": "Version {{version}}",
    "key.deleted": "Deleted",
    "key.created": "Created",
    "key.confirmReplaceTitle": "Replace this AWS key?",
    "key.confirmReplaceDesc":
      "We'll create a new AWS key and delete the current one right away.",
    "key.confirmDeleteTitle": "Delete this AWS key?",
    "key.confirmDeleteDesc":
      "This key will stop working right away. Past activity stays linked to this decoy.",
    "key.confirmReplace": "Replace key",
    "key.confirmDelete": "Delete key",
    "activity.title": "Activity",
    "activity.description":
      "Recent uses of your decoy keys. Refreshes automatically every 30 seconds.",
    "activity.refresh": "Refresh",
    "activity.refreshing": "Refreshing…",
    "activity.search": "Search action, decoy, key, IP…",
    "activity.searchLabel": "Search activity",
    "activity.result": "Result",
    "activity.allResults": "All results",
    "activity.succeeded": "Succeeded",
    "activity.failed": "Failed",
    "activity.unknown": "Unknown",
    "activity.count": "{{filtered}} of {{total}}",
    "activity.updated": "updated {{time}}",
    "activity.loading": "Loading activity",
    "activity.emptyTitle": "No activity yet.",
    "activity.emptyDesc":
      "Once a planted key is used, activity usually appears here within 5–15 minutes.",
    "activity.emptyFiltered": "No activity matches the current filters.",
    "activity.unknownAction": "Unknown action",
    "activity.unknownDecoy": "Unknown decoy",
    "activity.keyId": "Key ID",
    "activity.ip": "IP address",
    "activity.region": "Region",
    "activity.error": "Error",
    "checklist.title": "Security checklist",
    "checklist.description":
      "A practical checklist of security basics for your organization. Answers are self-assessed and stored only for this organization.",
    "checklist.selfAttested": "Self-assessed",
    "checklist.disclaimer":
      "This checklist is a self-assessment, not a certification or audit report.",
    "checklist.readOnly": "You have read-only access to this checklist.",
    "checklist.progress": "{{done}} of {{total}} handled",
    "checklist.notApplicable": "{{count}} not applicable",
    "checklist.print": "Print checklist",
    "checklist.loading": "Loading checklist",
    "checklist.note": "Note or evidence",
    "checklist.notePlaceholder": "For example: enabled via Microsoft Intune on 12 January",
    "checklist.saveNote": "Save note",
    "checklist.saving": "Saving…",
    "checklist.statusFor": "Status: {{item}}",
    "checklist.noteFor": "Note or evidence for {{item}}",
    "checklist.saveNoteFor": "Save note for {{item}}",
    "checklist.updated": "Updated {{date}}",
    "checklist.section.accounts.title": "Accounts and sign-in",
    "checklist.section.accounts.desc":
      "Protect the accounts that unlock email, files and cloud tools.",
    "checklist.item.accounts-mfa.title": "Turn on MFA for email and admin accounts",
    "checklist.item.accounts-mfa.why":
      "If a password leaks, MFA stops most attackers from signing in.",
    "checklist.item.accounts-mfa.how":
      "Enable multi-factor authentication on Microsoft 365, Google Workspace and every admin account. Prefer an authenticator app or passkey over SMS.",
    "checklist.item.accounts-admin.title": "Use separate admin accounts",
    "checklist.item.accounts-admin.why":
      "Daily work in an admin account makes a stolen session far more damaging.",
    "checklist.item.accounts-admin.how":
      "Give each owner or admin a normal account for daily work and a separate, named admin account for settings. Require MFA on admin accounts.",
    "checklist.item.accounts-password-manager.title":
      "Use a password manager and no shared passwords",
    "checklist.item.accounts-password-manager.why":
      "Shared or reused passwords spread one leak across many services.",
    "checklist.item.accounts-password-manager.how":
      "Choose a company password manager, require unique passwords, and move shared logins into its shared vault with named users.",
    "checklist.item.accounts-offboarding.title": "Remove access when people leave",
    "checklist.item.accounts-offboarding.why":
      "Old accounts are an easy way for ex-staff or attackers to get back in.",
    "checklist.item.accounts-offboarding.how":
      "Use an offboarding checklist: disable email, cloud and VPN accounts, transfer files, collect devices and remote-access tools on the last working day.",
    "checklist.section.devices.title": "Devices",
    "checklist.section.devices.desc":
      "Secure the laptops, phones and tablets people use every day.",
    "checklist.item.devices-updates.title": "Turn on automatic updates for laptops and phones",
    "checklist.item.devices-updates.why":
      "Most attacks use known flaws that a current update already fixes.",
    "checklist.item.devices-updates.how":
      "Enable automatic operating system and app updates on Windows, macOS, iOS, Android and browsers. Replace devices that no longer receive updates.",
    "checklist.item.devices-encryption.title": "Encrypt disks and lock screens",
    "checklist.item.devices-encryption.why":
      "Encryption protects data if a laptop or phone is lost or stolen.",
    "checklist.item.devices-encryption.how":
      "Turn on FileVault (Mac), BitLocker (Windows) or built-in phone encryption, require a screen lock, and store recovery keys safely.",
    "checklist.item.devices-endpoint-protection.title": "Keep endpoint protection enabled",
    "checklist.item.devices-endpoint-protection.why":
      "Built-in or managed protection catches malware before it spreads.",
    "checklist.item.devices-endpoint-protection.how":
      "Confirm Microsoft Defender, Gatekeeper or your antivirus/EDR is active and reporting on every device, including contractor laptops.",
    "checklist.item.devices-admin.title": "Use a separate local admin account",
    "checklist.item.devices-admin.why":
      "Routine work with admin rights makes malware and mistakes more damaging.",
    "checklist.item.devices-admin.how":
      "Have people work in a standard user account and create a separate local admin account with a strong password for installing software.",
    "checklist.section.backups.title": "Backups",
    "checklist.section.backups.desc":
      "Make sure you can get your data back after ransomware, theft or a mistake.",
    "checklist.item.backups-automatic.title": "Back up important data automatically",
    "checklist.item.backups-automatic.why":
      "Ransomware or a stolen laptop can wipe out the only copy of your files.",
    "checklist.item.backups-automatic.how":
      "List your critical systems (email, files, finance, websites) and make sure each is backed up automatically and monitored.",
    "checklist.item.backups-restore.title": "Test restoring from a backup",
    "checklist.item.backups-restore.why":
      "A backup you have never restored may not work when you need it.",
    "checklist.item.backups-restore.how":
      "Restore a few files or a test system at least twice a year and write down who checked it and when.",
    "checklist.item.backups-offline.title": "Keep an offline or immutable backup copy",
    "checklist.item.backups-offline.why":
      "Attackers who get into your network often delete connected backups first.",
    "checklist.item.backups-offline.how":
      "Keep at least one backup copy offline, off-site or immutable for a set retention period, with separate credentials.",
    "checklist.item.backups-cloud.title": "Back up email and cloud data",
    "checklist.item.backups-cloud.why":
      "Cloud providers protect their platform, not always your deleted or overwritten data.",
    "checklist.item.backups-cloud.how":
      "Enable retention or a third-party backup for Microsoft 365 or Google Workspace, and test recovering a deleted mailbox or file.",
    "checklist.section.email.title": "Email",
    "checklist.section.email.desc":
      "Make it harder to spoof email from your domain or send phishing.",
    "checklist.item.email-spf-dkim-dmarc.title": "Set up SPF, DKIM and DMARC",
    "checklist.item.email-spf-dkim-dmarc.why":
      "These records make spoofed email from your domain easier to block.",
    "checklist.item.email-spf-dkim-dmarc.how":
      "Ask your email or hosting provider to publish SPF and DKIM and run a reporting DMARC policy for your domain; move to a stricter policy when reports look clean.",
    "checklist.item.email-phishing.title": "Make reporting suspicious email easy",
    "checklist.item.email-phishing.why":
      "Fast reports help you contain phishing before someone enters a password.",
    "checklist.item.email-phishing.how":
      "Agree where people report suspicious email, enable the report button in your email tool, and tell everyone it is okay to report mistakes.",
    "checklist.item.email-payment.title": "Verify payment and bank-detail changes",
    "checklist.item.email-payment.why":
      "Invoice fraud often arrives from a real-looking email with changed bank details.",
    "checklist.item.email-payment.how":
      "Require a phone call to a known number before changing bank details or paying an urgent invoice, and separate who approves payments from who can change bank data.",
    "checklist.section.access.title": "Access",
    "checklist.section.access.desc":
      "Know who has access and give no more rights than needed.",
    "checklist.item.access-inventory.title": "Keep a list of who has access",
    "checklist.item.access-inventory.why":
      "You cannot remove access you do not know exists.",
    "checklist.item.access-inventory.how":
      "Keep a simple list per system of users, external parties, admin roles and what each needs it for, and review it at least twice a year.",
    "checklist.item.access-least-privilege.title": "Give only the access people need",
    "checklist.item.access-least-privilege.why":
      "Fewer admin rights means a stolen account can do less damage.",
    "checklist.item.access-least-privilege.how":
      "Default to normal user access, make admin access temporary or separate, and remove extra permissions when a project ends.",
    "checklist.item.access-vendors.title": "Review external IT suppliers and software",
    "checklist.item.access-vendors.why":
      "Suppliers and connected apps can be a way in, or a weak link.",
    "checklist.item.access-vendors.how":
      "List your IT supplier, accountant, website builder and connected SaaS apps, check who can access your data, and use named accounts instead of shared logins.",
    "checklist.item.access-unused.title": "Disable unused accounts",
    "checklist.item.access-unused.why":
      "Dormant accounts are rarely watched and easy to abuse.",
    "checklist.item.access-unused.how":
      "Every quarter, disable accounts that have not signed in, remove old test accounts and check that former staff accounts are gone.",
    "checklist.section.cloud.title": "Cloud and keys",
    "checklist.section.cloud.desc":
      "Keep passwords, API keys and admin roles under control.",
    "checklist.item.cloud-secrets.title": "Keep secrets out of shared documents and chat",
    "checklist.item.cloud-secrets.why":
      "API keys and passwords in email, chat or tickets spread quickly and are easy to leak.",
    "checklist.item.cloud-secrets.how":
      "Use a password manager or secrets vault, share named entries instead of pasting secrets, and replace any secret that was shared in plain text.",
    "checklist.item.cloud-admin.title": "Review cloud admin roles",
    "checklist.item.cloud-admin.why":
      "One stolen admin account can expose or delete your whole environment.",
    "checklist.item.cloud-admin.how":
      "Check who has owner, global admin or billing access in Microsoft 365, Google Workspace and AWS, require MFA, and remove anyone who no longer needs it.",
    "checklist.item.cloud-keys.title": "Remove unused API keys and app passwords",
    "checklist.item.cloud-keys.why":
      "Forgotten keys still work even when nobody uses them.",
    "checklist.item.cloud-keys.how":
      "List access keys, tokens and app passwords in your main systems, delete what is unused, and rotate anything that was shared in a document or repository.",
    "checklist.item.cloud-decoy.title": "Plant decoy keys where attackers look",
    "checklist.item.cloud-decoy.why":
      "A decoy key that should never be used gives you an early warning of stolen credentials.",
    "checklist.item.cloud-decoy.how":
      "Create a decoy in Honingbee, plant its AWS key in a repo, config or secret store, and connect Slack or Discord alerts to a channel your team watches.",
    "checklist.section.incident.title": "Incidents",
    "checklist.section.incident.desc": "Prepare what to do when something goes wrong.",
    "checklist.item.incident-contacts.title": "Know who to call",
    "checklist.item.incident-contacts.why":
      "When an incident happens, you do not want to search for phone numbers.",
    "checklist.item.incident-contacts.how":
      "Write down your IT supplier, email/cloud admin, accountant, insurer and incident contact, and keep a printed copy outside your main systems.",
    "checklist.item.incident-alerts.title": "Make sure alerts reach someone who acts",
    "checklist.item.incident-alerts.why":
      "An alert nobody watches does not help you respond.",
    "checklist.item.incident-alerts.how":
      "Send Honingbee decoy alerts to an active Slack or Discord channel, assign a backup person, and test the channel every few months.",
    "checklist.item.incident-isolate.title":
      "Know how to isolate a device and revoke access",
    "checklist.item.incident-isolate.why":
      "Quick containment limits what an attacker can reach from a stolen account or laptop.",
    "checklist.item.incident-isolate.how":
      "Write down how to disconnect a device from the network, sign out sessions, reset passwords and revoke app tokens for your main systems.",
    "checklist.item.incident-log.title": "Keep a simple incident log",
    "checklist.item.incident-log.why":
      "A short timeline helps you recover, learn and report to your insurer.",
    "checklist.item.incident-log.how":
      "Record what happened, when you noticed, what you did, who was involved and what you changed afterwards. Use the Honingbee activity view as input.",
    "checklist.section.websites.title": "Websites",
    "checklist.section.websites.desc":
      "Protect your website and domain name against takeover and downtime.",
    "checklist.item.websites-registrar.title": "Lock your domain registrar account",
    "checklist.item.websites-registrar.why":
      "Whoever controls your domain can redirect email and your website.",
    "checklist.item.websites-registrar.how":
      "Use MFA on the registrar account, enable registrar lock, keep the contact email secure and limit who has access.",
    "checklist.item.websites-https.title": "Use HTTPS everywhere",
    "checklist.item.websites-https.why":
      "Unencrypted connections expose logins and customer data.",
    "checklist.item.websites-https.how":
      "Install a certificate on every website and web app, redirect HTTP to HTTPS, and check that the certificate renews automatically.",
    "checklist.item.websites-patching.title": "Keep websites, plugins and themes updated",
    "checklist.item.websites-patching.why":
      "Outdated CMS plugins are one of the most common ways small websites are taken over.",
    "checklist.item.websites-patching.how":
      "Turn on automatic updates where possible, remove plugins and themes you do not use, and subscribe to security notices for your CMS.",
    "checklist.item.websites-admin.title": "Limit website admin access and use MFA",
    "checklist.item.websites-admin.why":
      "Every extra website admin is another account an attacker can try to steal.",
    "checklist.item.websites-admin.how":
      "Give each person their own account, use MFA on your website login, remove old users and limit admin roles to people who need them.",
    "notif.addTitle": "Add notification channel",
    "notif.addDesc":
      "Get alerted in Slack or Discord when a decoy key is used. Webhook URLs are stored encrypted and never shown again.",
    "notif.name": "Channel name",
    "notif.namePlaceholder": "Security alerts",
    "notif.provider": "Provider",
    "notif.selectProvider": "Select a provider",
    "notif.webhook": "Webhook URL",
    "notif.add": "Add channel",
    "notif.adding": "Adding…",
    "notif.manageNote":
      "Only organization owners and admins can add or manage notification channels.",
    "notif.channelsTitle": "Notification channels",
    "notif.channelsDesc": "Enabled channels receive an alert whenever a decoy key is used.",
    "notif.loadingChannels": "Loading notification channels",
    "notif.emptyTitle": "No notification channels yet.",
    "notif.emptyDesc": "Add Slack or Discord to get alerted when a decoy key is used.",
    "notif.sendTest": "Send test",
    "notif.sending": "Sending…",
    "notif.disable": "Disable",
    "notif.enable": "Enable",
    "notif.delete": "Delete",
    "notif.recentTitle": "Recent deliveries",
    "notif.recentDesc": "Latest notification attempts and their status.",
    "notif.noDeliveries": "No notifications sent yet.",
    "notif.testNotification": "Test notification",
    "notif.decoyActivity": "Decoy activity",
    "notif.attempts": "attempts {{count}}",
    "notif.addedToast": "Notification channel added.",
    "notif.deletedToast": "Notification channel deleted.",
    "notif.testSent": "Test notification sent to {{name}}.",
    "notif.confirmDeleteTitle": "Delete this notification channel?",
    "notif.confirmDeleteDesc":
      "Delete {{name}}? Pending alerts for this channel will be removed.",
    "notif.confirmDelete": "Delete channel",
    "admin.title": "Add a cloud account",
    "admin.description":
      "Add one record for each cloud account that hosts decoys. Honingbee uses its provisioning role to manage decoy credentials.",
    "admin.accountId": "AWS account ID",
    "admin.displayName": "Display name",
    "admin.displayPlaceholder": "Decoy account 1",
    "admin.capacity": "Decoy capacity",
    "admin.roleArn": "Provisioning role ARN",
    "admin.externalId": "External ID",
    "admin.externalIdPlaceholder": "Per-account external ID",
    "admin.region": "Region",
    "admin.add": "Add account",
    "admin.adding": "Adding…",
    "admin.accountsTitle": "Cloud accounts",
    "admin.loadingCloudAccounts": "Loading cloud accounts",
    "admin.empty": "No cloud accounts added yet.",
    "admin.inUse": "{{allocated}} of {{limit}} in use",
    "admin.externalIdLabel": "External ID",
    "admin.statusLabel": "Status",
    "admin.unavailable": "This section is unavailable.",
    "lang.en": "English",
    "lang.nl": "Nederlands",
    "error.permission_denied": "You don't have permission to do this.",
    "error.not_organization_member": "You are not a member of this organization.",
    "error.unauthorized": "Please sign in again to continue.",
    "error.unauthenticated": "Please sign in again to continue.",
    "error.credential_already_active": "This decoy already has an active key.",
    "error.credential_provisioning": "A key is already being generated for this decoy.",
    "error.credential_not_active": "Only active credentials can be changed.",
    "error.capacity_exhausted": "No cloud account capacity is available right now.",
    "error.not_found": "Resource not found.",
    "error.honeytoken_limit_reached": "Organizations can have at most 3 decoys.",
  },
  nl: {
    "app.tagline": "Praktische beveiliging voor het mkb.",
    "app.notFoundTitle": "Pagina niet gevonden",
    "app.notFoundDesc": "De gevraagde pagina kon niet worden gevonden.",
    "app.loadingWorkspace": "Je werkruimte laden…",
    "app.redirecting": "Doorverwijzen…",
    "app.signedInAs": "Aangemeld als {{email}}",
    "app.organizations": "Organisaties",
    "app.peopleInvites": "Personen en uitnodigingen",
    "app.nav.workspace": "Werkruimte",
    "app.nav.settings": "Instellingen",
    "app.nav.people": "Personen",
    "app.nav.admin": "Beheer",
    "app.tab.decoys": "Decoys",
    "app.tab.activity": "Activiteit",
    "app.tab.notifications": "Meldingen",
    "app.tab.checklist": "Checklist",
    "app.createOrgTitle": "Maak je eerste organisatie aan",
    "app.createOrgDesc":
      "Maak een organisatie aan om decoys te plaatsen en AWS-sleutels te genereren.",
    "app.createOrg": "Organisatie aanmaken",
    "app.language": "Taal",
    "landing.nav.signIn": "Inloggen",
    "landing.eyebrow": "AWS-decoy-sleutels en beveiligingschecklist",
    "landing.heroDesc":
      "Plaats geloofwaardige AWS-decoy-sleutels waar aanvallers kijken en werk een praktische beveiligingschecklist door. Zodra iemand een sleutel gebruikt, zie je het snel en krijg je een melding waar je team werkt.",
    "landing.ctaPrimary": "Aan de slag met Google",
    "landing.ctaSecondary": "Bekijk hoe het werkt",
    "landing.mock.title": "Decoy-sleutel gebruikt",
    "landing.mock.detail": "ListUsers · IAM · AccessDenied",
    "landing.mock.meta": "203.0.113.10 · us-east-1 · zojuist",
    "landing.mock.badge": "Gevangen",
    "landing.featuresTitle": "Alles om de beveiligingsbasis op orde te krijgen",
    "landing.featuresDesc":
      "Vang gebruik van geplaatste sleutels, houd de basis in de gaten en weet wat je daarna doet.",
    "landing.feature1Title": "Geplaatste decoy-sleutels",
    "landing.feature1Desc":
      "Maak een decoy aan en krijg een AWS-toegangssleutel om te plaatsen in een repo, CI-configuratie, README of geheime opslag. Eén actieve sleutel per decoy.",
    "landing.feature2Title": "Activiteit waar je iets mee kunt",
    "landing.feature2Desc":
      "Zie wie een sleutel gebruikte, welke AWS-actie werd geprobeerd, vanaf waar en wanneer — ook mislukte pogingen met AccessDenied.",
    "landing.feature3Title": "Meldingen in Slack of Discord",
    "landing.feature3Desc":
      "Stuur meldingen naar de kanalen waar je team al kijkt, met webhook-URL's versleuteld opgeslagen.",
    "landing.feature4Title": "Een praktische beveiligingschecklist",
    "landing.feature4Desc":
      "Werk de basis door voor accounts, apparaten, back-ups, e-mail, toegang, cloud, incidenten en websites. Houd voortgang bij en bewaar korte notities in het Nederlands of Engels.",
    "landing.stepsTitle": "Hoe het werkt",
    "landing.step1Title": "Maak een decoy",
    "landing.step1Desc": "Geef het een naam en noteer waar je het gaat plaatsen.",
    "landing.step2Title": "Plaats de AWS-sleutel",
    "landing.step2Desc": "Kopieer de sleutel één keer en leg hem waar een nieuwsgierige aanvaller hem kan vinden.",
    "landing.step3Title": "Krijg snel een melding",
    "landing.step3Desc": "Zodra de sleutel wordt gebruikt, verschijnt de activiteit snel en krijgen je kanalen een melding.",
    "landing.step4Title": "Werk de checklist door",
    "landing.step4Desc":
      "Loop de beveiligingsbasis voor je organisatie na en houd notities bij over wat klaar is.",
    "landing.bottomTitle": "Klaar om je beveiligingsbasis op orde te brengen?",
    "landing.bottomDesc":
      "Log in met Google om binnen een minuut je eerste decoy te plaatsen en de beveiligingschecklist te starten.",
    "landing.bottomCta": "Inloggen met Google",
    "landing.footer": "Honingbee — praktische beveiliging voor het mkb.",
    "common.cancel": "Annuleren",
    "common.working": "Bezig…",
    "common.dismiss": "Sluiten",
    "common.copy": "Kopiëren",
    "common.copied": "Gekopieerd",
    "common.done": "Klaar",
    "common.loading": "Laden…",
    "secret.title": "AWS-sleutelgegevens",
    "secret.description": "Sleutel {{id}} · versie {{version}}",
    "secret.copyNote":
      "Kopieer deze waarden en bewaar ze veilig. Het tonen van een sleutel wordt vastgelegd in het auditlogboek.",
    "secret.secret_access_key": "Geheime toegangssleutel",
    "secret.access_key_id": "Toegangssleutel-ID",
    "status.active": "Actief",
    "status.disabled": "Uitgeschakeld",
    "status.archived": "Gearchiveerd",
    "status.revoking": "Intrekken",
    "status.provisioning": "Inrichten",
    "status.revoked": "Ingetrokken",
    "status.failed": "Mislukt",
    "status.failure": "Mislukt",
    "status.deleted": "Verwijderd",
    "status.unavailable": "Niet beschikbaar",
    "status.maintenance": "Onderhoud",
    "status.success": "Gelukt",
    "status.sent": "Verzonden",
    "status.pending": "In wachtrij",
    "status.sending": "Verzenden",
    "status.unknown": "Onbekend",
    "status.todo": "Te doen",
    "status.in_progress": "Mee bezig",
    "status.done": "Klaar",
    "status.not_applicable": "Niet van toepassing",
    "placement.git_repository": "Git-repository",
    "placement.ci_cd_environment": "CI/CD-omgeving",
    "placement.configuration_file": "Configuratiebestand",
    "placement.developer_documentation": "Ontwikkelaarsdocumentatie",
    "placement.shared_storage": "Gedeelde opslag",
    "placement.internal_application": "Interne applicatie",
    "placement.other": "Overig",
    "decoys.title": "Decoys",
    "decoys.description": "Selecteer een decoy om de AWS-sleutel en details te beheren.",
    "decoys.new": "Nieuwe decoy",
    "decoys.emptyTitle": "Nog geen decoys.",
    "decoys.emptyDesc": "Maak een decoy aan en krijg direct de eerste AWS-sleutel.",
    "decoys.emptyCta": "Maak je eerste decoy aan",
    "decoys.limitReached": "Je hebt de limiet van 3 decoys per organisatie bereikt.",
    "decoys.selectTitle": "Selecteer of maak een decoy aan",
    "decoys.selectDesc":
      "Elke decoy krijgt één actieve AWS-sleutel. Maak een decoy aan om de sleutel te genereren en gestolen inloggegevens te detecteren.",
    "decoys.noDesc": "Geen beschrijving",
    "decoys.location": "Locatie",
    "decoys.locationNotes": "Locatieopmerkingen",
    "decoys.tags": "Tags",
    "decoys.created": "Aangemaakt",
    "decoys.disable": "Uitschakelen",
    "decoys.activate": "Activeren",
    "decoys.restore": "Herstellen",
    "decoys.archive": "Archiveren",
    "decoys.edit": "Details bewerken",
    "decoys.saveChanges": "Wijzigingen opslaan",
    "decoys.saving": "Opslaan…",
    "decoys.newDialogTitle": "Nieuwe decoy",
    "decoys.newDialogDesc":
      "Voeg een decoy toe en noteer waar je hem plaatst. De AWS-sleutel wordt direct gegenereerd.",
    "decoys.name": "Naam",
    "decoys.desc": "Beschrijving",
    "decoys.descPlaceholder": "Optionele notities",
    "decoys.locationPlaceholder": "Selecteer een locatie…",
    "decoys.locationNotesPlaceholder": "bijv. README in de docs-repo",
    "decoys.tagsLabel": "Tags (door komma's gescheiden)",
    "decoys.tagsPlaceholder": "docs, aws",
    "decoys.creating": "Aanmaken…",
    "decoys.create": "Decoy aanmaken",
    "decoys.namePlaceholder": "AWS-sleutel van docs-repo",
    "decoys.errKeyFailed": "Decoy aangemaakt, maar het genereren van de AWS-sleutel is mislukt: {{error}}",
    "decoys.loading": "Decoys laden",
    "key.title": "AWS-sleutel",
    "key.description":
      "Elke decoy heeft één actieve AWS-sleutel. Vervang deze wanneer je wilt zonder de decoy te wijzigen.",
    "key.generate": "AWS-sleutel genereren",
    "key.generating": "Genereren…",
    "key.activateNote": "Activeer deze decoy om een AWS-sleutel te genereren.",
    "key.loading": "AWS-sleutel laden",
    "key.accessKey": "AWS-toegangssleutel",
    "key.versionCreated": "Versie {{version}} · Aangemaakt {{date}}",
    "key.provisioning": "Deze sleutel wordt nog voorbereid. Vernieuw over een moment.",
    "key.revoking": "Deze sleutel wordt verwijderd.",
    "key.show": "Sleutel tonen",
    "key.showing": "Tonen…",
    "key.replace": "Sleutel vervangen",
    "key.replacing": "Vervangen…",
    "key.delete": "Sleutel verwijderen",
    "key.deleting": "Verwijderen…",
    "key.emptyTitle": "Nog geen AWS-sleutel.",
    "key.emptyDesc": "Genereer een sleutel om deze decoy te plaatsen waar een aanvaller hem kan vinden.",
    "key.previous": "Eerdere sleutels ({{count}})",
    "key.version": "Versie {{version}}",
    "key.deleted": "Verwijderd",
    "key.created": "Aangemaakt",
    "key.confirmReplaceTitle": "Deze AWS-sleutel vervangen?",
    "key.confirmReplaceDesc":
      "We maken een nieuwe AWS-sleutel aan en verwijderen de huidige direct.",
    "key.confirmDeleteTitle": "Deze AWS-sleutel verwijderen?",
    "key.confirmDeleteDesc":
      "Deze sleutel stopt direct met werken. Eerdere activiteit blijft gekoppeld aan deze decoy.",
    "key.confirmReplace": "Sleutel vervangen",
    "key.confirmDelete": "Sleutel verwijderen",
    "activity.title": "Activiteit",
    "activity.description":
      "Recente pogingen met je decoy-sleutels. Vernieuwt automatisch elke 30 seconden.",
    "activity.refresh": "Vernieuwen",
    "activity.refreshing": "Vernieuwen…",
    "activity.search": "Zoek op actie, decoy, sleutel, IP…",
    "activity.searchLabel": "Activiteit zoeken",
    "activity.result": "Resultaat",
    "activity.allResults": "Alle resultaten",
    "activity.succeeded": "Gelukt",
    "activity.failed": "Mislukt",
    "activity.unknown": "Onbekend",
    "activity.count": "{{filtered}} van {{total}}",
    "activity.updated": "bijgewerkt {{time}}",
    "activity.loading": "Activiteit laden",
    "activity.emptyTitle": "Nog geen activiteit.",
    "activity.emptyDesc":
      "Zodra een geplaatste sleutel wordt gebruikt, verschijnt de activiteit hier meestal binnen 5–15 minuten.",
    "activity.emptyFiltered": "Geen activiteit past bij de huidige filters.",
    "activity.unknownAction": "Onbekende actie",
    "activity.unknownDecoy": "Onbekende decoy",
    "activity.keyId": "Sleutel-ID",
    "activity.ip": "IP-adres",
    "activity.region": "Regio",
    "activity.error": "Fout",
    "checklist.title": "Beveiligingschecklist",
    "checklist.description":
      "Een praktische checklist met beveiligingsbasis voor je organisatie. De antwoorden zijn zelf beoordeeld en worden alleen voor deze organisatie opgeslagen.",
    "checklist.selfAttested": "Zelf beoordeeld",
    "checklist.disclaimer":
      "Deze checklist is een zelfbeoordeling, geen certificering of auditrapport.",
    "checklist.readOnly": "Je hebt alleen-lezen toegang tot deze checklist.",
    "checklist.progress": "{{done}} van {{total}} afgehandeld",
    "checklist.notApplicable": "{{count}} niet van toepassing",
    "checklist.print": "Checklist afdrukken",
    "checklist.loading": "Checklist laden",
    "checklist.note": "Notitie of bewijs",
    "checklist.notePlaceholder": "Bijv. ingeschakeld via Microsoft Intune op 12 januari",
    "checklist.saveNote": "Notitie opslaan",
    "checklist.saving": "Opslaan…",
    "checklist.statusFor": "Status: {{item}}",
    "checklist.noteFor": "Notitie of bewijs voor {{item}}",
    "checklist.saveNoteFor": "Notitie opslaan voor {{item}}",
    "checklist.updated": "Bijgewerkt {{date}}",
    "checklist.section.accounts.title": "Accounts en aanmelden",
    "checklist.section.accounts.desc":
      "Bescherm de accounts waarmee je e-mail, bestanden en cloudtools opent.",
    "checklist.item.accounts-mfa.title": "Zet MFA aan voor e-mail en beheeraccounts",
    "checklist.item.accounts-mfa.why":
      "Als een wachtwoord lekt, voorkomt MFA dat de meeste aanvallers kunnen inloggen.",
    "checklist.item.accounts-mfa.how":
      "Schakel multi-factorauthenticatie in op Microsoft 365, Google Workspace en elk beheeraccount. Gebruik bij voorkeur een authenticator-app of passkey in plaats van sms.",
    "checklist.item.accounts-admin.title": "Gebruik aparte beheeraccounts",
    "checklist.item.accounts-admin.why":
      "Dagelijks werken in een beheeraccount maakt een gestolen sessie veel gevaarlijker.",
    "checklist.item.accounts-admin.how":
      "Geef elke eigenaar of beheerder een gewoon account voor dagelijks werk en een apart, herkenbaar beheeraccount voor instellingen. Zet MFA aan op beheeraccounts.",
    "checklist.item.accounts-password-manager.title":
      "Gebruik een wachtwoordmanager en geen gedeelde wachtwoorden",
    "checklist.item.accounts-password-manager.why":
      "Gedeelde of hergebruikte wachtwoorden verspreiden één lek naar veel diensten.",
    "checklist.item.accounts-password-manager.how":
      "Kies een zakelijke wachtwoordmanager, eis unieke wachtwoorden en zet gedeelde inloggegevens in de gedeelde kluis met persoonlijke accounts.",
    "checklist.item.accounts-offboarding.title": "Verwijder toegang als iemand uit dienst gaat",
    "checklist.item.accounts-offboarding.why":
      "Oude accounts zijn een makkelijke weg terug voor ex-medewerkers of aanvallers.",
    "checklist.item.accounts-offboarding.how":
      "Gebruik een checklist bij uitdiensttreding: schakel e-mail, cloud- en VPN-accounts uit, draag bestanden over, haal apparaten en remote tools op en doe dit op de laatste werkdag.",
    "checklist.section.devices.title": "Apparaten",
    "checklist.section.devices.desc":
      "Beveilig de laptops, telefoons en tablets die je dagelijks gebruikt.",
    "checklist.item.devices-updates.title":
      "Zet automatische updates aan voor laptops en telefoons",
    "checklist.item.devices-updates.why":
      "De meeste aanvallen gebruiken bekende fouten die een actuele update al verhelpt.",
    "checklist.item.devices-updates.how":
      "Schakel automatische updates in voor besturingssystemen en apps op Windows, macOS, iOS, Android en browsers. Vervang apparaten die geen updates meer krijgen.",
    "checklist.item.devices-encryption.title": "Versleutel schijven en vergrendel schermen",
    "checklist.item.devices-encryption.why":
      "Versleuteling beschermt gegevens als een laptop of telefoon kwijtraakt of wordt gestolen.",
    "checklist.item.devices-encryption.how":
      "Zet FileVault (Mac), BitLocker (Windows) of de ingebouwde telefoonversleuteling aan, eis een schermvergrendeling en bewaar herstelsleutels veilig.",
    "checklist.item.devices-endpoint-protection.title": "Houd endpointbeveiliging actief",
    "checklist.item.devices-endpoint-protection.why":
      "Ingebouwde of beheerde beveiliging stopt malware voordat die zich verspreidt.",
    "checklist.item.devices-endpoint-protection.how":
      "Controleer dat Microsoft Defender, Gatekeeper of je antivirus/EDR actief is en meldingen geeft op elk apparaat, ook laptops van zzp'ers of leveranciers.",
    "checklist.item.devices-admin.title": "Gebruik een apart lokaal beheeraccount",
    "checklist.item.devices-admin.why":
      "Dagelijks werken met beheerrechten maakt malware en fouten schadelijker.",
    "checklist.item.devices-admin.how":
      "Laat mensen werken in een standaard gebruikersaccount en maak een apart lokaal beheeraccount met een sterk wachtwoord voor het installeren van software.",
    "checklist.section.backups.title": "Back-ups",
    "checklist.section.backups.desc":
      "Zorg dat je je gegevens terug kunt halen na ransomware, diefstal of een vergissing.",
    "checklist.item.backups-automatic.title": "Maak automatisch back-ups van belangrijke gegevens",
    "checklist.item.backups-automatic.why":
      "Ransomware of een gestolen laptop kan de enige kopie van je bestanden wissen.",
    "checklist.item.backups-automatic.how":
      "Maak een lijst van kritieke systemen (e-mail, bestanden, financiën, websites) en zorg dat elk systeem automatisch wordt geback-upt en gemonitord.",
    "checklist.item.backups-restore.title": "Test een back-up terugzetten",
    "checklist.item.backups-restore.why":
      "Een back-up die je nooit hebt getest, werkt misschien niet als je hem nodig hebt.",
    "checklist.item.backups-restore.how":
      "Zet minstens twee keer per jaar een paar bestanden of een testsysteem terug en noteer wie het controleerde en wanneer.",
    "checklist.item.backups-offline.title": "Bewaar een offline of onveranderlijke back-up",
    "checklist.item.backups-offline.why":
      "Aanvallers die in je netwerk komen, verwijderen vaak eerst verbonden back-ups.",
    "checklist.item.backups-offline.how":
      "Bewaar minstens één back-up offline, buiten je locatie of onveranderlijk voor een vaste bewaartermijn, met aparte inloggegevens.",
    "checklist.item.backups-cloud.title": "Maak back-ups van e-mail en cloudgegevens",
    "checklist.item.backups-cloud.why":
      "Cloudaanbieders beschermen hun platform, maar niet altijd jouw verwijderde of overschreven gegevens.",
    "checklist.item.backups-cloud.how":
      "Schakel bewaartermijnen of een externe back-up in voor Microsoft 365 of Google Workspace en test het terugzetten van een verwijderd postvak of bestand.",
    "checklist.section.email.title": "E-mail",
    "checklist.section.email.desc":
      "Maak het lastiger om e-mail namens jouw domein te vervalsen of phishing te sturen.",
    "checklist.item.email-spf-dkim-dmarc.title": "Stel SPF, DKIM en DMARC in",
    "checklist.item.email-spf-dkim-dmarc.why":
      "Deze records maken het makkelijker om vervalste e-mail namens jouw domein te blokkeren.",
    "checklist.item.email-spf-dkim-dmarc.how":
      "Vraag je e-mail- of hostingprovider om SPF en DKIM te publiceren en start met een DMARC-beleid dat rapporteert; ga naar een strenger beleid als de rapporten schoon zijn.",
    "checklist.item.email-phishing.title": "Maak het melden van verdachte e-mail makkelijk",
    "checklist.item.email-phishing.why":
      "Snelle meldingen helpen phishing in te dammen voordat iemand een wachtwoord invult.",
    "checklist.item.email-phishing.how":
      "Spreek af waar mensen verdachte e-mail melden, zet de meldknop in je e-mailtool aan en zeg dat een vergissing melden altijd goed is.",
    "checklist.item.email-payment.title": "Controleer wijzigingen in betalingen en bankgegevens",
    "checklist.item.email-payment.why":
      "Factuurfraude komt vaak uit een echt lijkende e-mail met aangepaste bankgegevens.",
    "checklist.item.email-payment.how":
      "Bel altijd een bekend nummer voordat je bankgegevens wijzigt of een dringende factuur betaalt, en scheid wie betalingen goedkeurt van wie bankgegevens kan wijzigen.",
    "checklist.section.access.title": "Toegang",
    "checklist.section.access.desc":
      "Houd bij wie toegang heeft en geef niet meer rechten dan nodig.",
    "checklist.item.access-inventory.title": "Houd een lijst bij van wie toegang heeft",
    "checklist.item.access-inventory.why":
      "Je kunt toegang niet intrekken als je niet weet dat die bestaat.",
    "checklist.item.access-inventory.how":
      "Houd per systeem een eenvoudige lijst bij van gebruikers, externe partijen, beheerdersrollen en waarvoor iemand toegang nodig heeft. Loop de lijst minstens twee keer per jaar na.",
    "checklist.item.access-least-privilege.title": "Geef alleen de toegang die iemand nodig heeft",
    "checklist.item.access-least-privilege.why":
      "Minder beheerrechten betekent dat een gestolen account minder schade kan aanrichten.",
    "checklist.item.access-least-privilege.how":
      "Ga uit van gewone gebruikerstoegang, maak beheer toegankelijk via een apart of tijdelijk account en verwijder extra rechten als een project stopt.",
    "checklist.item.access-vendors.title": "Beoordeel externe IT-leveranciers en software",
    "checklist.item.access-vendors.why":
      "Leveranciers en gekoppelde apps kunnen een ingang zijn, of een zwakke schakel.",
    "checklist.item.access-vendors.how":
      "Maak een lijst van je IT-leverancier, boekhouder, websitebouwer en gekoppelde SaaS-apps, controleer wie toegang heeft tot je gegevens en gebruik persoonlijke accounts in plaats van gedeelde inloggegevens.",
    "checklist.item.access-unused.title": "Schakel ongebruikte accounts uit",
    "checklist.item.access-unused.why":
      "Accounts die niemand gebruikt worden zelden bekeken en zijn makkelijk te misbruiken.",
    "checklist.item.access-unused.how":
      "Schakel elk kwartaal accounts uit die niet hebben ingelogd, verwijder oude testaccounts en controleer dat accounts van ex-medewerkers weg zijn.",
    "checklist.section.cloud.title": "Cloud en sleutels",
    "checklist.section.cloud.desc":
      "Houd wachtwoorden, API-sleutels en beheerdersrollen onder controle.",
    "checklist.item.cloud-secrets.title": "Houd geheimen uit gedeelde documenten en chat",
    "checklist.item.cloud-secrets.why":
      "API-sleutels en wachtwoorden in e-mail, chat of tickets verspreiden zich snel en lekken makkelijk.",
    "checklist.item.cloud-secrets.how":
      "Gebruik een wachtwoordmanager of geheime kluis, deel benoemde items in plaats van geheimen te plakken en vervang elk geheim dat als platte tekst is gedeeld.",
    "checklist.item.cloud-admin.title": "Beoordeel cloud-beheerdersrollen",
    "checklist.item.cloud-admin.why":
      "Eén gestolen beheeraccount kan je hele omgeving blootleggen of wissen.",
    "checklist.item.cloud-admin.how":
      "Controleer wie eigenaar, globale beheerder of facturatiebeheerder is in Microsoft 365, Google Workspace en AWS, eis MFA en verwijder rechten van wie ze niet meer nodig heeft.",
    "checklist.item.cloud-keys.title": "Verwijder ongebruikte API-sleutels en app-wachtwoorden",
    "checklist.item.cloud-keys.why":
      "Vergeten sleutels blijven werken, ook als niemand ze gebruikt.",
    "checklist.item.cloud-keys.how":
      "Maak een lijst van toegangssleutels, tokens en app-wachtwoorden in je belangrijkste systemen, verwijder wat ongebruikt is en vervang alles wat in een document of repository is gedeeld.",
    "checklist.item.cloud-decoy.title": "Plaats decoy-sleutels waar aanvallers kijken",
    "checklist.item.cloud-decoy.why":
      "Een decoy-sleutel die nooit gebruikt hoort te worden, geeft je een vroege waarschuwing bij gestolen inloggegevens.",
    "checklist.item.cloud-decoy.how":
      "Maak een decoy aan in Honingbee, plaats de AWS-sleutel in een repo, configuratie of geheime opslag en koppel Slack- of Discord-meldingen aan een kanaal dat je team volgt.",
    "checklist.section.incident.title": "Incidenten",
    "checklist.section.incident.desc":
      "Bereid je voor op wat je doet als er iets misgaat.",
    "checklist.item.incident-contacts.title": "Weet wie je moet bellen",
    "checklist.item.incident-contacts.why":
      "Als er iets gebeurt, wil je niet naar telefoonnummers hoeven zoeken.",
    "checklist.item.incident-contacts.how":
      "Noteer je IT-leverancier, e-mail- en cloudbeheerder, boekhouder, verzekeraar en incidentcontact en bewaar een papieren kopie buiten je belangrijkste systemen.",
    "checklist.item.incident-alerts.title":
      "Zorg dat meldingen iemand bereiken die actie onderneemt",
    "checklist.item.incident-alerts.why":
      "Een melding waar niemand naar kijkt helpt je niet bij het reageren.",
    "checklist.item.incident-alerts.how":
      "Stuur Honingbee-decoymeldingen naar een actief Slack- of Discord-kanaal, wijs een reservepersoon aan en test het kanaal elke paar maanden.",
    "checklist.item.incident-isolate.title":
      "Weet hoe je een apparaat isoleert en toegang intrekt",
    "checklist.item.incident-isolate.why":
      "Snel indammen beperkt wat een aanvaller kan bereiken via een gestolen account of laptop.",
    "checklist.item.incident-isolate.how":
      "Noteer hoe je een apparaat van het netwerk haalt, sessies uitlogt, wachtwoorden reset en app-tokens intrekt in je belangrijkste systemen.",
    "checklist.item.incident-log.title": "Houd een eenvoudig incidentlogboek bij",
    "checklist.item.incident-log.why":
      "Een korte tijdlijn helpt je herstellen, leren en rapporteren aan je verzekeraar.",
    "checklist.item.incident-log.how":
      "Noteer wat er gebeurde, wanneer je het merkte, wat je deed, wie erbij betrokken was en wat je daarna veranderde. Gebruik het activiteitenoverzicht van Honingbee als bron.",
    "checklist.section.websites.title": "Websites",
    "checklist.section.websites.desc":
      "Bescherm je website en domeinnaam tegen overname en uitval.",
    "checklist.item.websites-registrar.title": "Beveilig je domeinregistratieaccount",
    "checklist.item.websites-registrar.why":
      "Wie je domein beheert, kan e-mail en je website omleiden.",
    "checklist.item.websites-registrar.how":
      "Gebruik MFA op het registrar-account, zet registrar lock aan, beveilig het contact-e-mailadres en beperk wie toegang heeft.",
    "checklist.item.websites-https.title": "Gebruik overal HTTPS",
    "checklist.item.websites-https.why":
      "Onversleutelde verbindingen leggen inloggegevens en klantgegevens bloot.",
    "checklist.item.websites-https.how":
      "Installeer een certificaat op elke website en webapp, stuur HTTP door naar HTTPS en controleer dat het certificaat automatisch wordt vernieuwd.",
    "checklist.item.websites-patching.title": "Houd websites, plugins en thema's bij",
    "checklist.item.websites-patching.why":
      "Verouderde CMS-plugins zijn een van de meest voorkomende manieren waarop kleine websites worden overgenomen.",
    "checklist.item.websites-patching.how":
      "Zet automatische updates aan waar het kan, verwijder plugins en thema's die je niet gebruikt en volg beveiligingsmeldingen van je CMS.",
    "checklist.item.websites-admin.title": "Beperk websitebeheerders en gebruik MFA",
    "checklist.item.websites-admin.why":
      "Elke extra websitebeheerder is een extra account dat een aanvaller kan proberen te stelen.",
    "checklist.item.websites-admin.how":
      "Geef iedereen een eigen account, gebruik MFA op je website-login, verwijder oude gebruikers en beperk beheerdersrollen tot wie ze nodig heeft.",
    "notif.addTitle": "Meldingskanaal toevoegen",
    "notif.addDesc":
      "Ontvang meldingen in Slack of Discord wanneer een decoy-sleutel wordt gebruikt. Webhook-URL's worden versleuteld opgeslagen en nooit meer getoond.",
    "notif.name": "Kanaalnaam",
    "notif.namePlaceholder": "Beveiligingsmeldingen",
    "notif.provider": "Aanbieder",
    "notif.selectProvider": "Selecteer een aanbieder",
    "notif.webhook": "Webhook-URL",
    "notif.add": "Kanaal toevoegen",
    "notif.adding": "Toevoegen…",
    "notif.manageNote":
      "Alleen organisatie-eigenaren en beheerders kunnen meldingskanalen toevoegen of beheren.",
    "notif.channelsTitle": "Meldingskanalen",
    "notif.channelsDesc": "Ingeschakelde kanalen ontvangen een melding wanneer een decoy-sleutel wordt gebruikt.",
    "notif.loadingChannels": "Meldingskanalen laden",
    "notif.emptyTitle": "Nog geen meldingskanalen.",
    "notif.emptyDesc": "Voeg Slack of Discord toe om meldingen te ontvangen wanneer een decoy-sleutel wordt gebruikt.",
    "notif.sendTest": "Test versturen",
    "notif.sending": "Verzenden…",
    "notif.disable": "Uitschakelen",
    "notif.enable": "Inschakelen",
    "notif.delete": "Verwijderen",
    "notif.recentTitle": "Recente leveringen",
    "notif.recentDesc": "Laatste meldingspogingen en hun status.",
    "notif.noDeliveries": "Nog geen meldingen verzonden.",
    "notif.testNotification": "Testmelding",
    "notif.decoyActivity": "Decoy-activiteit",
    "notif.attempts": "pogingen {{count}}",
    "notif.addedToast": "Meldingskanaal toegevoegd.",
    "notif.deletedToast": "Meldingskanaal verwijderd.",
    "notif.testSent": "Testmelding verzonden naar {{name}}.",
    "notif.confirmDeleteTitle": "Dit meldingskanaal verwijderen?",
    "notif.confirmDeleteDesc":
      "{{name}} verwijderen? Openstaande meldingen voor dit kanaal worden verwijderd.",
    "notif.confirmDelete": "Kanaal verwijderen",
    "admin.title": "Cloudaccount toevoegen",
    "admin.description":
      "Voeg één record toe per cloudaccount dat decoys host. Honingbee gebruikt de provisioningrol om decoy-referenties te beheren.",
    "admin.accountId": "AWS-account-ID",
    "admin.displayName": "Weergavenaam",
    "admin.displayPlaceholder": "Decoyaccount 1",
    "admin.capacity": "Decoycapaciteit",
    "admin.roleArn": "ARN van provisioningrol",
    "admin.externalId": "Externe ID",
    "admin.externalIdPlaceholder": "Externe ID per account",
    "admin.region": "Regio",
    "admin.add": "Account toevoegen",
    "admin.adding": "Toevoegen…",
    "admin.accountsTitle": "Cloudaccounts",
    "admin.loadingCloudAccounts": "Cloudaccounts laden",
    "admin.empty": "Nog geen cloudaccounts toegevoegd.",
    "admin.inUse": "{{allocated}} van {{limit}} in gebruik",
    "admin.externalIdLabel": "Externe ID",
    "admin.statusLabel": "Status",
    "admin.unavailable": "Dit gedeelte is niet beschikbaar.",
    "lang.en": "English",
    "lang.nl": "Nederlands",
    "error.permission_denied": "Je hebt geen toestemming om dit te doen.",
    "error.not_organization_member": "Je bent geen lid van deze organisatie.",
    "error.unauthorized": "Meld je opnieuw aan om verder te gaan.",
    "error.unauthenticated": "Meld je opnieuw aan om verder te gaan.",
    "error.credential_already_active": "Deze decoy heeft al een actieve sleutel.",
    "error.credential_provisioning": "Er wordt al een sleutel voor deze decoy gegenereerd.",
    "error.credential_not_active": "Alleen actieve referenties kunnen worden gewijzigd.",
    "error.capacity_exhausted": "Er is momenteel geen cloudaccountcapaciteit beschikbaar.",
    "error.not_found": "Bron niet gevonden.",
    "error.honeytoken_limit_reached": "Organisaties kunnen maximaal 3 decoys hebben.",
  },
} as const;

export type MessageKey = keyof (typeof messages)["en"];
export type Locale = keyof typeof messages;
export type TranslateParams = Record<string, string | number>;
