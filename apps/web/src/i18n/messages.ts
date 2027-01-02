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
    "app.nav.manage": "Manage",
    "app.nav.organization": "Organization",
    "app.nav.menu": "Menu",
    "app.nav.menuDesc": "Workspace and organization navigation",
    "app.nav.admin": "Admin",
    "app.tab.decoys": "Decoys",
    "app.tab.activity": "Activity",
    "app.tab.investigations": "Investigations",
    "app.tab.notifications": "Notifications",
    "app.tab.checklist": "Checklist",
    "app.tab.plan": "Plan",
    "app.createOrgTitle": "Create your first organization",
    "app.createOrgDesc":
      "Create an organization to start planting decoys and generating AWS keys.",
    "app.createOrg": "Create organization",
    "app.language": "Language",
    "landing.nav.signIn": "Sign in",
    "landing.openDashboard": "Open dashboard",
    "landing.eyebrow": "Decoy keys and security checklist",
    "landing.heroDesc":
      "Plant realistic decoy keys where attackers look and work through a practical security checklist. When a key is used, see it fast and get notified where your team works.",
    "landing.ctaPrimary": "Get started with Google",
    "landing.ctaSecondary": "See how it works",
    "landing.mock.title": "Decoy key used",
    "landing.mock.detail": "ListUsers · Cloud API · AccessDenied",
    "landing.mock.meta": "203.0.113.10 · just now",
    "landing.mock.badge": "Caught",
    "landing.featuresTitle": "Everything you need to cover the security basics",
    "landing.featuresDesc":
      "Catch use of planted keys, keep an eye on the basics, and know what to do next.",
    "landing.feature1Title": "Planted decoy keys",
    "landing.feature1Desc":
      "Create a decoy and get an access key to plant in a repo, CI config, README or secret store. One live key per decoy.",
    "landing.feature2Title": "Activity you can act on",
    "landing.feature2Desc":
      "See who used a key, which action they tried, from where and when — including failed denied attempts.",
    "landing.feature3Title": "Alerts in Slack, Discord or email",
    "landing.feature3Desc":
      "Send alerts to the channels your team already watches or to an email address. Chat webhook URLs are stored encrypted at rest.",
    "landing.feature4Title": "A practical security checklist",
    "landing.feature4Desc":
      "Work through the basics for assets, accounts, devices, backups, email, people, access, cloud, incidents and websites. Track progress and keep short notes in Dutch or English.",
    "landing.stepsTitle": "How it works",
    "landing.step1Title": "Create a decoy",
    "landing.step1Desc": "Give it a name and note where you plan to plant it.",
    "landing.step2Title": "Plant its key",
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
    "landing.footerPrivacy": "Privacy policy",
    "landing.footerTerms": "Terms of service",
    "landing.footerAgents": "AI assistants",
    "landing.footerContact": "Contact",
    "landing.agentsTitle": "Works with your AI assistant",
    "landing.agentsDesc":
      "Open or install our free Agent Skills, copy ready-made prompts, or point your assistant to llms.txt. It can explain security basics, plan where to plant decoys and help prepare incident summaries — no account connection needed.",
    "landing.agentsCta": "Explore AI assistant resources",
    "landing.agentsLlms": "Open llms.txt",
    "landing.pricingTitle": "Simple pricing",
    "landing.pricingDesc":
      "Start free, upgrade to Essential when you need more, or contact us for larger and partner needs.",
    "landing.businessName": "Business & partners",
    "landing.planFreePrice": "€0",
    "landing.planEssentialPrice": "€39 / month",
    "landing.planEssentialYearly": "or €390 / year",
    "landing.planBusinessPrice": "Custom",
    "landing.planFreeFeature1": "Full security checklist",
    "landing.planFreeFeature2": "3 decoys",
    "landing.planFreeFeature3": "1 chat notification channel",
    "landing.planFreeFeature4": "7-day activity history",
    "landing.planEssentialFeature1": "Everything in Free",
    "landing.planEssentialFeature2": "10 decoys",
    "landing.planEssentialFeature3": "3 notification channels incl. email alerts",
    "landing.planEssentialFeature4": "90-day history + CSV export",
    "landing.planEssentialFeature5": "Investigations workflow",
    "landing.planBusinessFeature1": "More decoys and channels",
    "landing.planBusinessFeature2": "Additional providers (Microsoft 365, Google Workspace)",
    "landing.planBusinessFeature3": "Multi-client partner access and reporting",
    "landing.planFreeCta": "Get started",
    "landing.planEssentialCta": "Get started",
    "landing.planBusinessCta": "Contact us",
    "common.cancel": "Cancel",
    "common.working": "Working…",
    "common.dismiss": "Dismiss",
    "common.copy": "Copy",
    "common.copied": "Copied",
    "common.done": "Done",
    "common.loading": "Loading…",
    "agentPrompt.copy": "Copy AI prompt",
    "agentPrompt.note": "Note",
    "agentPrompt.references": "References",
    "agentPrompt.checklist.intro":
      "Help me review my Honingbee security checklist and tell me the next three practical things to fix.",
    "agentPrompt.checklist.context":
      "Context: this is a self-assessed checklist, not a certification or audit result. Use plain language for a Dutch SME. Ask for missing facts instead of inventing them, and do not claim Honingbee verified or certified anything.",
    "agentPrompt.checklist.progress":
      "Progress: {{done}} of {{total}} handled ({{notApplicable}} not applicable).",
    "agentPrompt.checklist.focus": "Suggested focus:",
    "agentPrompt.checklist.items": "Checklist context:",
    "agentPrompt.checklist.reference":
      "Full checklist reference: https://honingbee.com/guides/security-checklist.md",
    "agentPrompt.activity.intro":
      "Help me understand this Honingbee decoy activity and what to do next.",
    "agentPrompt.activity.context":
      "Context: Honingbee detects AWS CloudTrail management API calls made with a planted decoy key. It does not detect local file access, S3 object/data-plane calls, or activity that is not an AWS management API call. Failed or denied calls still matter.",
    "agentPrompt.activity.list": "Activity ({{count}} shown):",
    "agentPrompt.activity.columns":
      "Time (UTC) | Service | Operation | Region | Outcome | Error | Decoy",
    "agentPrompt.activity.truncated": "Showing the latest {{shown}} of {{total}} events.",
    "agentPrompt.activity.instructions":
      "Explain what the calls mean, list the first steps (for example rotate the decoy key, check and replace real credentials in the same location, preserve evidence, contact your IT partner or insurer), and ask for missing facts instead of inventing them.",
    "agentPrompt.activity.reference":
      "Incident guidance: https://honingbee.com/guides/incident-guidance.md",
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
    "status.open": "Open",
    "status.investigating": "Investigating",
    "status.resolved": "Resolved",
    "status.dismissed": "Dismissed",
    "placement.git_repository": "Git repository",
    "placement.ci_cd_environment": "CI/CD environment",
    "placement.configuration_file": "Configuration file",
    "placement.developer_documentation": "Developer docs",
    "placement.shared_storage": "Shared storage",
    "placement.internal_application": "Internal app",
    "placement.other": "Other",
    "placement.hint.git_repository":
      "Place it in a `.env` or config file in a private repository. Do not use public repos, and do not name files or variables 'decoy' or 'honeypot'.",
    "placement.hint.ci_cd_environment":
      "Use a protected CI/CD environment secret (for example GitHub Environment `staging`) with access limited to trusted workflows.",
    "placement.hint.configuration_file":
      "Add it to a realistic `.env` or app config on a developer machine or internal service.",
    "placement.hint.developer_documentation":
      "Put a realistic config example in private developer setup notes or a README; keep secrets out of public docs.",
    "placement.hint.shared_storage":
      "Store a credentials file in a shared drive or backup folder that an intruder or malware might search.",
    "placement.hint.internal_application":
      "Use it in an internal app or integration config with a believable service name.",
    "placement.hint.other":
      "Place it where an attacker might look, record the location here, and keep the name innocuous.",
    "placement.suggestedNames": "Suggested names",
    "placement.examplesTitle": "Where to plant it",
    "placement.examplesDesc":
      "Copy a snippet using the one-time values above. Honingbee never commits or injects keys into your systems.",
    "placement.snippet.profile.title": "Local AWS profile (`~/.aws/credentials`)",
    "placement.snippet.profile.note":
      "Add a separate profile with an innocuous name; keep it distinct from real profiles and record the placement in Honingbee.",
    "placement.snippet.dotenv.title": "Private repo `.env`",
    "placement.snippet.dotenv.note":
      "Use a private repository and a realistic filename; do not commit decoy keys to public repositories.",
    "placement.snippet.ci.title": "GitHub Environment / CI secret",
    "placement.snippet.ci.note":
      "Store the values as environment secrets in a protected environment with restricted reviewers; do not label the environment or secrets as decoys.",
    "placement.snippet.config.title": "Private config / developer setup example",
    "placement.snippet.config.note":
      "For a private config file or developer setup notes; keep it out of public documentation.",
    "placement.rotationNote":
      "Replace or revoke this key in Honingbee if the location is exposed or looks suspicious, then plant the new key in the same place.",
    "placement.secretScanningCaveat":
      "GitHub secret scanning or push protection may block or flag AWS-looking keys in public repositories.",
    "decoys.title": "Decoys",
    "decoys.description": "Select a decoy to manage its AWS key and details.",
    "decoys.new": "New decoy",
    "decoys.emptyTitle": "No decoys yet.",
    "decoys.emptyDesc": "Create a decoy and get its first AWS key right away.",
    "decoys.emptyCta": "Create your first decoy",
    "decoys.limitReached": "You've reached the limit of {{limit}} decoys.",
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
    "decoys.namePlaceholder": "reporting-sync",
    "decoys.nameHint":
      "Use a realistic project-style name — avoid words like decoy or honeypot.",
    "decoys.suggestedNames": "Suggested names",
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
    "activity.export": "Export CSV",
    "activity.exporting": "Exporting…",
    "activity.search": "Search action, decoy, key, IP…",
    "activity.searchLabel": "Search activity",
    "activity.result": "Result",
    "activity.allResults": "All results",
    "activity.succeeded": "Succeeded",
    "activity.failed": "Failed",
    "activity.unknown": "Unknown",
    "activity.count": "{{filtered}} of {{total}}",
    "investigation.title": "Investigations",
    "investigation.description":
      "Review grouped decoy activity, track response status and keep notes.",
    "investigation.listTitle": "Cases",
    "investigation.listDesc": "A case opens automatically when a decoy key is used.",
    "investigation.filter": "Status filter",
    "investigation.allStatuses": "All statuses",
    "investigation.emptyTitle": "No investigations yet.",
    "investigation.emptyDesc":
      "When a decoy key is used, an investigation will open here automatically.",
    "investigation.emptyFiltered": "No investigations match this status filter.",
    "investigation.upgradeTitle": "Investigations are part of Essential",
    "investigation.upgradeDesc":
      "Upgrade to Essential to group decoy-key activity into cases and track response notes.",
    "investigation.upgradeCta": "View plans",
    "investigation.selectTitle": "Select an investigation",
    "investigation.selectDesc": "Choose a case to see its timeline and response notes.",
    "investigation.loading": "Loading investigations",
    "investigation.loadingDetail": "Loading investigation",
    "investigation.eventsCount": "{{count}} events",
    "investigation.lastActivity": "Last activity {{date}}",
    "investigation.severity": "Severity",
    "investigation.confidence": "Confidence",
    "investigation.opened": "Opened",
    "investigation.resolved": "Resolved",
    "investigation.status": "Status",
    "investigation.classification": "Classification",
    "investigation.classification.none": "Not classified",
    "investigation.classification.credential_exposure": "Credential exposure",
    "investigation.classification.test": "Test",
    "investigation.classification.false_positive": "False positive",
    "investigation.classification.other": "Other",
    "investigation.notes": "Notes",
    "investigation.notesPlaceholder":
      "Record what you checked, which credentials were rotated and any next steps…",
    "investigation.saveNotes": "Save notes",
    "investigation.saving": "Saving…",
    "investigation.updated": "Updated {{date}}",
    "investigation.readOnly":
      "Only organization owners and admins can update investigations.",
    "investigation.saved": "Investigation updated.",
    "investigation.timelineTitle": "Linked events",
    "investigation.timelineDesc": "Decoy activity grouped into this case.",
    "investigation.timelineTruncated":
      "Showing the latest {{shown}} of {{total}} events.",
    "investigation.noEvents": "No linked events are still within your activity history.",
    "investigation.triggered": "Triggered",
    "investigation.related": "Related",
    "severity.low": "Low",
    "severity.medium": "Medium",
    "severity.high": "High",
    "severity.critical": "Critical",
    "confidence.low": "Low",
    "confidence.medium": "Medium",
    "confidence.high": "High",
    "error.investigation_active_exists":
      "An active investigation already exists for this decoy.",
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
    "activity.action": "Action",
    "activity.decoy": "Decoy",
    "activity.occurred": "Occurred",
    "activity.received": "Received",
    "activity.details": "Details",
    "activity.viewDetails": "View details for {{action}}",
    "activity.detailTitle": "Event details",
    "activity.detailDesc": "Safe event context stored for this decoy activity.",
    "activity.loadingDetail": "Loading event details",
    "activity.userAgent": "User agent",
    "activity.principalType": "Principal type",
    "activity.requestId": "Request ID",
    "activity.providerEventId": "Provider event ID",
    "activity.loadMore": "Load more",
    "activity.loadingMore": "Loading more…",
    "checklist.title": "Security checklist",
    "checklist.description":
      "A practical checklist of security basics for your organization. Answers are self-assessed and stored only for this organization.",
    "checklist.selfAttested": "Self-assessed",
    "checklist.basedOn": "Based on",
    "checklist.disclaimer":
      "This checklist is a self-assessment, not a certification or audit report. It is aligned with the NCSC basic principles, Cbw care-duty topics and CIS Controls v8.1, but does not cover every safeguard.",
    "checklist.sourcesTitle": "Sources and scope",
    "checklist.sourcesNote":
      "Mapped by Honingbee to public frameworks to give structure and credibility. This is not an official NCSC or CIS tool, and completing it does not make your organization compliant or certified.",
    "checklist.sourceNcsc": "NCSC five basic principles",
    "checklist.sourceCbw": "Cyberbeveiligingswet care duty (NIS2)",
    "checklist.sourceCis": "CIS Controls v8.1",
    "checklist.trademark":
      "CIS® is a registered trademark of Center for Internet Security, Inc. Framework names are used for reference only; no endorsement is implied.",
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
    "checklist.profile.title": "Tell us about your organization (optional)",
    "checklist.profile.open": "Organization profile",
    "checklist.profile.activeNote": "Organization profile saved.",
    "checklist.profile.emptyNote":
      "Add an optional organization profile to highlight items that may deserve attention first.",
    "checklist.focusLabel": "Suggested focus",
    "checklist.focusHint": "Highlighted items match your organization profile.",
    "checklist.focusCount": "{{count}} focus",
    "checklist.showFocusOnly": "Show focus only ({{count}})",
    "checklist.showAllItems": "Show all items",
    "checklist.focusEmpty":
      "No suggested focus items remain. All highlighted items are handled, or update your organization profile.",
    "checklist.categories": "Checklist categories",
    "checklist.profile.desc":
      "Used only to suggest which checklist items to tackle first. Answers are self-declared and can be changed anytime.",
    "checklist.profile.sector": "Sector",
    "checklist.profile.employeeBand": "Number of employees",
    "checklist.profile.tools": "Tools you use",
    "checklist.profile.toolsHint": "Select all that apply.",
    "checklist.profile.itSupport": "IT support",
    "checklist.profile.concerns": "Main concerns",
    "checklist.profile.concernsHint": "Optional. Select what worries you most.",
    "checklist.profile.cbwStatus": "Cyberbeveiligingswet (NIS2)",
    "checklist.profile.cbwHelp":
      "Not sure? Check the NCSC scope tool before answering. This checklist is not a compliance assessment.",
    "checklist.profile.crownJewels": "Most important data or systems (optional)",
    "checklist.profile.crownJewelsPlaceholder":
      "For example: customer database, webshop, Microsoft 365 mail",
    "checklist.profile.save": "Save profile",
    "checklist.profile.saving": "Saving…",
    "checklist.profile.saved": "Profile saved.",
    "checklist.profile.notSelected": "Not selected",
    "checklist.profile.unsure": "Not sure",
    "checklist.profile.sector.technology": "Technology",
    "checklist.profile.sector.professional_services": "Professional services",
    "checklist.profile.sector.retail_ecommerce": "Retail or e-commerce",
    "checklist.profile.sector.healthcare": "Healthcare",
    "checklist.profile.sector.manufacturing": "Manufacturing",
    "checklist.profile.sector.construction": "Construction",
    "checklist.profile.sector.hospitality": "Hospitality",
    "checklist.profile.sector.education": "Education",
    "checklist.profile.sector.financial": "Finance or insurance",
    "checklist.profile.sector.transport_logistics": "Transport or logistics",
    "checklist.profile.sector.other": "Other",
    "checklist.profile.sector.unsure": "Not sure",
    "checklist.profile.employee.1-9": "1–9",
    "checklist.profile.employee.10-49": "10–49",
    "checklist.profile.employee.50-249": "50–249",
    "checklist.profile.employee.250+": "250 or more",
    "checklist.profile.employee.unsure": "Not sure",
    "checklist.profile.tool.microsoft_365": "Microsoft 365",
    "checklist.profile.tool.google_workspace": "Google Workspace",
    "checklist.profile.tool.aws": "AWS",
    "checklist.profile.tool.developer_ci": "GitHub or CI/CD workflows",
    "checklist.profile.tool.ai_coding_agents": "AI coding agents",
    "checklist.profile.tool.website_or_shop": "Website or webshop",
    "checklist.profile.tool.remote_work_byod": "Remote work or own devices",
    "checklist.profile.itSupport.in_house": "In-house IT",
    "checklist.profile.itSupport.it_supplier": "External IT supplier or MSP",
    "checklist.profile.itSupport.none": "No IT support",
    "checklist.profile.itSupport.unsure": "Not sure",
    "checklist.profile.concern.phishing": "Phishing and fake email",
    "checklist.profile.concern.stolen_credentials": "Stolen passwords or keys",
    "checklist.profile.concern.ransomware_backups": "Ransomware and backups",
    "checklist.profile.concern.website_takeover": "Website takeover",
    "checklist.profile.concern.lost_devices": "Lost or stolen devices",
    "checklist.profile.cbw.in_scope": "Yes, or we think so",
    "checklist.profile.cbw.not_in_scope": "No",
    "checklist.profile.cbw.unsure": "Not sure",
    "checklist.suggestedTitle": "Suggested focus next",
    "checklist.suggestedDesc":
      "Based on your answers, these items may be most useful to tackle first. All checklist items remain available.",
    "checklist.reason.uses_microsoft_365": "You use Microsoft 365",
    "checklist.reason.uses_google_workspace": "You use Google Workspace",
    "checklist.reason.uses_aws": "You use AWS",
    "checklist.reason.uses_developer_ci": "You use GitHub or CI/CD workflows",
    "checklist.reason.uses_ai_coding_agents": "You use AI coding agents",
    "checklist.reason.has_website_or_shop": "You have a website or webshop",
    "checklist.reason.remote_work_byod": "People work remotely or use their own devices",
    "checklist.reason.no_it_support": "You have no IT support",
    "checklist.reason.uses_it_supplier": "You work with an IT supplier",
    "checklist.reason.concern_phishing": "Phishing is a concern for you",
    "checklist.reason.concern_stolen_credentials":
      "Stolen credentials are a concern for you",
    "checklist.reason.concern_ransomware_backups":
      "Ransomware or backups are a concern for you",
    "checklist.reason.concern_website_takeover":
      "Website takeover is a concern for you",
    "checklist.reason.concern_lost_devices": "Lost devices are a concern for you",
    "checklist.reason.cbw_may_apply":
      "The Cyberbeveiligingswet may apply to your organization",
    "checklist.section.assets.title": "Assets and risks",
    "checklist.section.assets.desc":
      "Know what you have, what matters most and what could go wrong.",
    "checklist.item.assets-inventory.title":
      "Keep a list of devices, software and key systems",
    "checklist.item.assets-inventory.why":
      "You cannot protect assets you do not know exist.",
    "checklist.item.assets-inventory.how":
      "Keep a simple list of laptops, phones, servers, cloud accounts, websites and main software, including who owns each item. Update it when something changes.",
    "checklist.item.assets-crown-jewels.title": "Know your most important data and systems",
    "checklist.item.assets-crown-jewels.why":
      "Focus first on the information and systems your business cannot run without.",
    "checklist.item.assets-crown-jewels.how":
      "Identify your crown jewels (for example customer data, finance, email, source code or production systems) and note where they are stored and who can access them.",
    "checklist.item.assets-risk-review.title":
      "Review risks and supplier dependencies every year",
    "checklist.item.assets-risk-review.why":
      "New tools, suppliers and ways of working change your risks.",
    "checklist.item.assets-risk-review.how":
      "At least once a year, review what could disrupt or expose your key systems, including your IT supplier, hosting and software vendors, and record what you will improve.",
    "checklist.item.assets-data-retention.title": "Delete data you no longer need",
    "checklist.item.assets-data-retention.why":
      "Keeping old data longer than necessary increases the impact of a leak.",
    "checklist.item.assets-data-retention.how":
      "Agree how long you keep customer, finance and HR data, delete what is no longer needed, and remove old backups or exports on a schedule.",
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
    "checklist.item.devices-default-settings.title":
      "Change default passwords and switch off unused features",
    "checklist.item.devices-default-settings.why":
      "Default settings and passwords are an easy way in.",
    "checklist.item.devices-default-settings.how":
      "Change default passwords on routers, printers, cameras and other internet-connected devices, disable services you do not use, and apply secure settings before connecting a device.",
    "checklist.item.devices-supported-software.title":
      "Only use supported software and browsers",
    "checklist.item.devices-supported-software.why":
      "Older software stops receiving security fixes.",
    "checklist.item.devices-supported-software.how":
      "Check that operating systems, browsers and key apps still receive vendor updates, remove unsupported or unused software, and replace end-of-life systems.",
    "checklist.item.network-firewall.title":
      "Protect your network with a firewall and secure remote access",
    "checklist.item.network-firewall.why":
      "Systems exposed directly to the internet are found and attacked quickly.",
    "checklist.item.network-firewall.how":
      "Keep a firewall between your office network and the internet, require MFA for remote access or VPN, and keep routers, firewalls and VPN software updated.",
    "checklist.item.devices-release-age.title":
      "Set a release-age cooldown for developer tools",
    "checklist.item.devices-release-age.why":
      "A brand-new release can be compromised or broken; a short waiting window gives the community time to catch it.",
    "checklist.item.devices-release-age.how":
      "Agree a release-age window (for example 3–7 days) for package managers, dependency bots, container images and developer tools where supported. Keep OS, browser and security updates on their normal quick schedule, and document how urgent security fixes bypass the wait.",
    "checklist.item.devices-auto-upgrades.title":
      "Disable automatic upgrades that bypass your update policy",
    "checklist.item.devices-auto-upgrades.why":
      "Auto-updating developer tools can install a new version before your release-age check or review.",
    "checklist.item.devices-auto-upgrades.how":
      "Turn off automatic upgrades for developer apps, IDE extensions, package managers and container tooling where needed so updates follow the policy. Leave operating system and browser security updates automatic.",
    "checklist.item.devices-auto-run-scripts.title":
      "Disable or review automatic script execution",
    "checklist.item.devices-auto-run-scripts.why":
      "Package managers, git hooks and AI coding agents can run scripts automatically, so a malicious dependency or agent hook can execute commands on a laptop or CI runner.",
    "checklist.item.devices-auto-run-scripts.how":
      "Disable automatic install/build scripts by default where supported (for example npm/pnpm/yarn ignore-scripts or explicit allowlists) and review before enabling lifecycle scripts. Require approval for AI coding agent hooks, shell commands and MCP tools (for example Claude Code hooks or auto-approved commands). Use isolated workspaces or devcontainers for untrusted repositories and keep CI tokens read-only.",
    "checklist.item.devices-ci-hardening.title":
      "Scan CI/CD workflows and pin permissions",
    "checklist.item.devices-ci-hardening.why":
      "CI workflows can be abused for script injection, credential theft or supply-chain compromise, especially when actions are unpinned or tokens are too broad.",
    "checklist.item.devices-ci-hardening.how":
      "For GitHub or similar CI, run workflow static analysis such as zizmor and actionlint and apply the findings: pin actions to full commit SHAs, set minimal GITHUB_TOKEN permissions, avoid pull_request_target with untrusted checkout, and do not interpolate untrusted input into shell scripts. Prefer OIDC over long-lived cloud keys, enable secret scanning and push protection, and use dependency update bots with release-age cooldowns.",
    "checklist.item.devices-checksums.title": "Verify checksums and pin dependencies",
    "checklist.item.devices-checksums.why":
      "Checksums, signatures and pinned hashes catch tampered downloads and unreviewed CI dependencies.",
    "checklist.item.devices-checksums.how":
      "Verify SHA-256 checksums or vendor signatures for installers and binaries, pin GitHub Actions to commit SHAs, use container digests, and check that your package lockfile is committed.",
    "checklist.item.devices-laptop-decoys.title":
      "Plant decoy keys on laptops and in developer configs",
    "checklist.item.devices-laptop-decoys.why":
      "Attackers who get onto a laptop often search developer folders and cloud config files for credentials.",
    "checklist.item.devices-laptop-decoys.how":
      "Add a Honingbee decoy AWS key as a separate local profile (for example in ~/.aws/credentials and ~/.aws/config) using a realistic innocuous name such as `work`, not `decoy-local`, or in a realistic .env/config file. Keep it clearly separate from real profiles, do not label the profile, file or variables as a decoy, and record the placement in Honingbee instead. Confirm that using it creates Activity (for example `aws sts get-caller-identity --profile work`). Honingbee detects AWS CloudTrail management API calls with the key, not local file access or S3 object/data-plane calls.",
    "checklist.item.devices-github-decoys.title":
      "Use decoy keys in GitHub environments and repositories",
    "checklist.item.devices-github-decoys.why":
      "A stolen repository or CI environment can expose deployment secrets; a decoy reveals that misuse.",
    "checklist.item.devices-github-decoys.how":
      "Create a realistic protected GitHub Environment (for example `staging` or `preview`, not `honeypot-prod`) with a Honingbee decoy AWS key as environment secrets or in a realistic private-repo .env file. Restrict access, do not label the environment, repository, workflow or secrets as a decoy, keep the placement record in Honingbee instead, rotate it after exposure, and avoid committing decoy keys to public repos because secret scanning or push protection may block or flag them. Honingbee detects AWS CloudTrail management API calls with the key; data-plane-only usage is not covered by the current trail.",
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
    "checklist.section.people.title": "People",
    "checklist.section.people.desc":
      "Help people recognise risks and make the safe choice easy.",
    "checklist.item.people-awareness.title": "Give everyone simple security training",
    "checklist.item.people-awareness.why":
      "Most incidents involve a person clicking, approving or sharing something.",
    "checklist.item.people-awareness.how":
      "Share short, practical guidance on phishing, payment fraud, passwords and reporting incidents when people join and at least once a year. Keep it short and relevant to their work.",
    "checklist.item.people-data-handling.title":
      "Agree how company data and devices are used",
    "checklist.item.people-data-handling.why":
      "Clear rules prevent accidental leaks and unsafe habits.",
    "checklist.item.people-data-handling.how":
      "Write down simple agreements for storing company files, using personal devices, sharing data with suppliers and handling lost devices, and make sure everyone can find them.",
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
    "checklist.section.credentials.title": "Credentials and API keys",
    "checklist.section.credentials.desc":
      "Keep API keys, tokens and secrets scoped, stored safely and under control.",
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
      "List access keys, tokens and app passwords in your main systems, delete what is unused, and rotate anything that was shared in a document or repository. Use separate, least-privilege credentials for each person, CI job or AI agent, prefer short-lived or OIDC tokens where supported, and rotate keys regularly.",
    "checklist.item.cloud-spend-limits.title":
      "Set spend limits and alerts on cloud and AI credentials",
    "checklist.item.cloud-spend-limits.why":
      "A stolen key or runaway automation can create expensive resources or use paid AI/API quotas before anyone notices.",
    "checklist.item.cloud-spend-limits.how":
      "On AWS, Azure, Google Cloud, Microsoft 365/API providers and AI services, set budgets and alerts at low thresholds, restrict or deny expensive services or regions for non-production keys, use scoped permissions, and give developer or automation credentials their own spend caps. Review billing and usage alerts after incidents or key exposure.",
    "checklist.item.cloud-decoy.title": "Plant decoy keys where attackers look",
    "checklist.item.cloud-decoy.why":
      "A decoy key that should never be used gives you an early warning of stolen credentials.",
    "checklist.item.cloud-decoy.how":
      "Create a decoy in Honingbee, plant its AWS key in a repo, config or secret store using realistic file, profile, variable and environment names (not `decoy`, `honeypot` or `canary`), keep the placement record in Honingbee, and connect Slack or Discord alerts to a channel your team watches.",
    "checklist.section.incident.title": "Incidents",
    "checklist.section.incident.desc": "Prepare what to do when something goes wrong.",
    "checklist.item.incident-plan.title": "Write a short incident response plan",
    "checklist.item.incident-plan.why":
      "A simple plan helps you act quickly instead of deciding from scratch under pressure.",
    "checklist.item.incident-plan.how":
      "Write one page covering who leads, how to contain a device or account, who to call and how to communicate. Keep a copy offline and review it annually.",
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
    "notif.limitReached":
      "Your {{plan}} plan includes up to {{limit}} notification channel(s). Remove one or upgrade to add another.",
    "notif.addTitle": "Add notification channel",
    "notif.addDesc":
      "Get alerted in Slack, Discord or by email when a decoy key is used. Webhook URLs are stored encrypted and never shown again.",
    "notif.name": "Channel name",
    "notif.namePlaceholder": "Security alerts",
    "notif.provider": "Provider",
    "notif.selectProvider": "Select a provider",
    "notif.webhook": "Webhook URL",
    "notif.email": "Email address",
    "notif.emailPlaceholder": "security@yourcompany.nl",
    "notif.add": "Add channel",
    "notif.adding": "Adding…",
    "notif.manageNote":
      "Only organization owners and admins can add or manage notification channels.",
    "notif.emailUpgrade": "Email alerts are available on the Essential plan.",
    "notif.emailNeedsEssential": "Email alerts require the Essential plan.",
    "notif.channelsTitle": "Notification channels",
    "notif.channelsDesc": "Enabled channels receive an alert whenever a decoy key is used.",
    "notif.loadingChannels": "Loading notification channels",
    "notif.emptyTitle": "No notification channels yet.",
    "notif.emptyDesc": "Add Slack, Discord or email to get alerted when a decoy key is used.",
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
    "admin.organizationsTitle": "Organizations and plans",
    "admin.organizationsDesc":
      "Assign Free or Essential to each customer organization. Limits apply on the organization's next action.",
    "admin.organizationsLoading": "Loading organizations",
    "admin.organizationsEmpty": "No organizations yet.",
    "admin.organizationPlan": "Plan",
    "admin.savePlan": "Save plan",
    "admin.savingPlan": "Saving…",
    "admin.planSaved": "Plan updated.",
    "admin.planLimits":
      "Limits: {{decoys}} decoys · {{channels}} channels · {{days}}-day activity history",
    "admin.planUsage": "In use: {{decoys}} decoys · {{channels}} channels",
    "plan.free.name": "Free",
    "plan.essential.name": "Essential",
    "plan.title": "Plan and billing",
    "plan.description": "Your current plan, usage, and upgrade options.",
    "plan.loading": "Loading plan",
    "plan.current": "Current plan",
    "plan.limitsTitle": "Included in your plan",
    "plan.decoysTitle": "Decoys",
    "plan.channelsTitle": "Notification channels",
    "plan.historyTitle": "Activity history",
    "plan.decoysUsage": "{{used}} of {{limit}} decoys",
    "plan.channelsUsage": "{{used}} of {{limit}} notification channels",
    "plan.historyDays": "{{days}} days of activity history",
    "plan.exportCsv": "CSV export of activity",
    "plan.emailAlertsTitle": "Email alerts",
    "plan.investigationsTitle": "Investigations",
    "plan.included": "Included",
    "plan.notIncluded": "Not included",
    "plan.upgradeTitle": "Upgrade to Essential",
    "plan.upgradeKicker": "More protection",
    "plan.upgradeBadge": "Best value",
    "plan.upgradeDesc":
      "Get more room to plant decoys, keep activity longer and share proof with your team.",
    "plan.upgradeDecoyBenefit": "10 decoys (up from {{from}})",
    "plan.upgradeChannelsBenefit": "3 notification channels including email alerts",
    "plan.upgradeHistoryBenefit": "90-day activity history",
    "plan.upgradeExportBenefit": "CSV export of activity",
    "plan.upgradeInvestigationsBenefit": "Investigations workflow",
    "plan.upgradeYearlySavings": "Save {{amount}} with yearly billing",
    "plan.upgradeMonthly": "Upgrade monthly",
    "plan.upgradeYearly": "Upgrade yearly",
    "plan.manageBilling": "Manage billing",
    "plan.adminAssigned": "This plan was assigned by a platform administrator.",
    "plan.readOnly": "Only organization owners and admins can change the plan.",
    "plan.billingUnavailable":
      "Billing is not configured yet. Contact the platform administrator to change plans.",
    "plan.priceMonthly": "{{price}} / month",
    "plan.priceYearly": "{{price}} / year",
    "plan.returnSuccess":
      "Payment received. Your plan will update as soon as Stripe confirms the subscription.",
    "plan.returnCancelled": "Checkout cancelled. Your plan was not changed.",
    "plan.returnPortal": "Returned from the billing portal.",
    "plan.status.active": "Active",
    "plan.status.trialing": "Trialing",
    "plan.status.past_due": "Past due",
    "plan.status.canceled": "Canceled",
    "plan.renews": "Renews {{date}}",
    "plan.contactTitle": "Need more than Essential?",
    "plan.contactDesc":
      "Need more decoys, additional providers, or multi-client partner access? Contact us for a Business or partner plan.",
    "plan.contactCta": "Contact us",
    "plan.contactSubject": "Honingbee plan question",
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
    "error.honeytoken_limit_reached": "Your plan's decoy limit has been reached.",
    "error.notification_channel_limit_reached":
      "Your plan's notification channel limit has been reached.",
    "error.billing_not_configured": "Billing is not configured yet.",
    "error.billing_provider_error":
      "The billing provider could not complete the request. Try again later.",
    "error.billing_configuration_error":
      "The subscription plan is not configured correctly.",
    "error.plan_already_active":
      "This organization already has an active paid plan.",
    "error.billing_customer_missing":
      "No billing customer is linked to this organization yet.",
    "error.invalid_signature": "Invalid webhook signature.",
    "error.invalid_webhook_event": "Invalid webhook event.",
    "error.billing_webhook_unresolved":
      "The billing webhook could not be matched to an organization or plan.",
    "error.checkout_in_progress":
      "A checkout is already in progress. Please finish or wait a few minutes before trying again.",
    "error.plan_upgrade_required":
      "This feature is available on the Essential plan.",
    "error.billing_redirect_invalid":
      "The billing provider returned an invalid redirect.",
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
    "app.nav.manage": "Beheren",
    "app.nav.organization": "Organisatie",
    "app.nav.menu": "Menu",
    "app.nav.menuDesc": "Navigatie voor werkruimte en organisatie",
    "app.nav.admin": "Beheer",
    "app.tab.decoys": "Decoys",
    "app.tab.activity": "Activiteit",
    "app.tab.investigations": "Onderzoeken",
    "app.tab.notifications": "Meldingen",
    "app.tab.checklist": "Checklist",
    "app.tab.plan": "Plan",
    "app.createOrgTitle": "Maak je eerste organisatie aan",
    "app.createOrgDesc":
      "Maak een organisatie aan om decoys te plaatsen en AWS-sleutels te genereren.",
    "app.createOrg": "Organisatie aanmaken",
    "app.language": "Taal",
    "landing.nav.signIn": "Inloggen",
    "landing.openDashboard": "Dashboard openen",
    "landing.eyebrow": "Decoy-sleutels en beveiligingschecklist",
    "landing.heroDesc":
      "Plaats geloofwaardige decoy-sleutels waar aanvallers kijken en werk een praktische beveiligingschecklist door. Zodra iemand een sleutel gebruikt, zie je het snel en krijg je een melding waar je team werkt.",
    "landing.ctaPrimary": "Aan de slag met Google",
    "landing.ctaSecondary": "Bekijk hoe het werkt",
    "landing.mock.title": "Decoy-sleutel gebruikt",
    "landing.mock.detail": "ListUsers · Cloud-API · AccessDenied",
    "landing.mock.meta": "203.0.113.10 · zojuist",
    "landing.mock.badge": "Gevangen",
    "landing.featuresTitle": "Alles om de beveiligingsbasis op orde te krijgen",
    "landing.featuresDesc":
      "Vang gebruik van geplaatste sleutels, houd de basis in de gaten en weet wat je daarna doet.",
    "landing.feature1Title": "Geplaatste decoy-sleutels",
    "landing.feature1Desc":
      "Maak een decoy aan en krijg een toegangssleutel om te plaatsen in een repo, CI-configuratie, README of geheime opslag. Eén actieve sleutel per decoy.",
    "landing.feature2Title": "Activiteit waar je iets mee kunt",
    "landing.feature2Desc":
      "Zie wie een sleutel gebruikte, welke actie werd geprobeerd, vanaf waar en wanneer — ook mislukte pogingen met AccessDenied.",
    "landing.feature3Title": "Meldingen in Slack, Discord of e-mail",
    "landing.feature3Desc":
      "Stuur meldingen naar de kanalen waar je team al kijkt of naar een e-mailadres. Webhook-URL's voor chat worden versleuteld opgeslagen.",
    "landing.feature4Title": "Een praktische beveiligingschecklist",
    "landing.feature4Desc":
      "Werk de basis door voor assets, accounts, apparaten, back-ups, e-mail, mensen, toegang, cloud, incidenten en websites. Houd voortgang bij en bewaar korte notities in het Nederlands of Engels.",
    "landing.stepsTitle": "Hoe het werkt",
    "landing.step1Title": "Maak een decoy",
    "landing.step1Desc": "Geef het een naam en noteer waar je het gaat plaatsen.",
    "landing.step2Title": "Plaats de sleutel",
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
    "landing.footerPrivacy": "Privacyverklaring",
    "landing.footerTerms": "Algemene voorwaarden",
    "landing.footerAgents": "AI-assistenten",
    "landing.footerContact": "Contact",
    "landing.agentsTitle": "Werkt met je AI-assistent",
    "landing.agentsDesc":
      "Open of installeer onze gratis Agent Skills, kopieer kant-en-klare prompts of wijs je assistent naar llms.txt. Die kan de beveiligingsbasis uitleggen, helpen bepalen waar je decoys plaatst en incidentsamenvattingen voorbereiden — zonder koppeling met je account.",
    "landing.agentsCta": "Bekijk AI-assistentbronnen",
    "landing.agentsLlms": "Open llms.txt",
    "landing.pricingTitle": "Eenvoudige prijzen",
    "landing.pricingDesc":
      "Start gratis, upgrade naar Essential als je meer nodig hebt, of neem contact op voor grotere en partnerbehoeften.",
    "landing.businessName": "Business en partners",
    "landing.planFreePrice": "€0",
    "landing.planEssentialPrice": "€39 / maand",
    "landing.planEssentialYearly": "of €390 / jaar",
    "landing.planBusinessPrice": "Op maat",
    "landing.planFreeFeature1": "Volledige beveiligingschecklist",
    "landing.planFreeFeature2": "3 decoys",
    "landing.planFreeFeature3": "1 chatmeldingskanaal",
    "landing.planFreeFeature4": "7 dagen activiteitsgeschiedenis",
    "landing.planEssentialFeature1": "Alles uit Free",
    "landing.planEssentialFeature2": "10 decoys",
    "landing.planEssentialFeature3": "3 meldingskanalen incl. e-mailmeldingen",
    "landing.planEssentialFeature4": "90 dagen geschiedenis + CSV-export",
    "landing.planEssentialFeature5": "Onderzoeksworkflow",
    "landing.planBusinessFeature1": "Meer decoys en kanalen",
    "landing.planBusinessFeature2": "Extra providers (Microsoft 365, Google Workspace)",
    "landing.planBusinessFeature3": "Beheer van meerdere klanten en rapportages",
    "landing.planFreeCta": "Aan de slag",
    "landing.planEssentialCta": "Aan de slag",
    "landing.planBusinessCta": "Neem contact op",
    "common.cancel": "Annuleren",
    "common.working": "Bezig…",
    "common.dismiss": "Sluiten",
    "common.copy": "Kopiëren",
    "common.copied": "Gekopieerd",
    "common.done": "Klaar",
    "common.loading": "Laden…",
    "agentPrompt.copy": "Kopieer AI-prompt",
    "agentPrompt.note": "Notitie",
    "agentPrompt.references": "Verwijzingen",
    "agentPrompt.checklist.intro":
      "Help me mijn Honingbee-beveiligingschecklist te bekijken en geef me de drie belangrijkste praktische verbeterpunten.",
    "agentPrompt.checklist.context":
      "Context: dit is een zelf beoordeelde checklist, geen certificering of auditresultaat. Gebruik begrijpelijke taal voor een Nederlands mkb-bedrijf. Vraag om ontbrekende feiten in plaats van ze te verzinnen en beweer niet dat Honingbee iets heeft geverifieerd of gecertificeerd.",
    "agentPrompt.checklist.progress":
      "Voortgang: {{done}} van {{total}} afgehandeld ({{notApplicable}} niet van toepassing).",
    "agentPrompt.checklist.focus": "Voorgestelde focus:",
    "agentPrompt.checklist.items": "Checklistcontext:",
    "agentPrompt.checklist.reference":
      "Volledige checklist: https://honingbee.com/guides/security-checklist.md",
    "agentPrompt.activity.intro":
      "Help me deze Honingbee-decoyactiviteit te begrijpen en te bepalen wat ik nu moet doen.",
    "agentPrompt.activity.context":
      "Context: Honingbee detecteert AWS CloudTrail-management-API-calls met een geplante decoy-sleutel. Het detecteert geen lokale bestandstoegang, S3-object-/dataplane-calls of activiteit die geen AWS-management-API-call is. Mislukte of geweigerde calls zijn nog steeds relevant.",
    "agentPrompt.activity.list": "Activiteit ({{count}} weergegeven):",
    "agentPrompt.activity.columns":
      "Tijd (UTC) | Service | Bewerking | Regio | Uitkomst | Fout | Decoy",
    "agentPrompt.activity.truncated":
      "De nieuwste {{shown}} van {{total}} gebeurtenissen worden weergegeven.",
    "agentPrompt.activity.instructions":
      "Leg uit wat de calls betekenen, noem de eerste stappen (bijvoorbeeld de decoy-sleutel vervangen, echte inloggegevens op dezelfde locatie controleren en vervangen, bewijs bewaren, contact opnemen met je IT-leverancier of verzekeraar) en vraag om ontbrekende feiten in plaats van ze te verzinnen.",
    "agentPrompt.activity.reference":
      "Incidentrichtlijnen: https://honingbee.com/guides/incident-guidance.md",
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
    "status.open": "Open",
    "status.investigating": "In onderzoek",
    "status.resolved": "Afgehandeld",
    "status.dismissed": "Afgewezen",
    "placement.git_repository": "Git-repository",
    "placement.ci_cd_environment": "CI/CD-omgeving",
    "placement.configuration_file": "Configuratiebestand",
    "placement.developer_documentation": "Ontwikkelaarsdocumentatie",
    "placement.shared_storage": "Gedeelde opslag",
    "placement.internal_application": "Interne applicatie",
    "placement.other": "Overig",
    "placement.hint.git_repository":
      "Plaats de sleutel in een `.env`- of configuratiebestand in een privé-repository. Gebruik geen openbare repository en noem bestanden of variabelen niet 'decoy' of 'honeypot'.",
    "placement.hint.ci_cd_environment":
      "Gebruik een beschermd CI/CD-environment-secret (bijvoorbeeld GitHub Environment `staging`) met toegang voor alleen vertrouwde workflows.",
    "placement.hint.configuration_file":
      "Zet de sleutel in een realistisch `.env`- of appconfiguratiebestand op een laptop van een ontwikkelaar of een interne dienst.",
    "placement.hint.developer_documentation":
      "Zet een realistisch voorbeeldconfiguratiebestand in privé-developer-notities of een README; houd sleutels uit openbare documentatie.",
    "placement.hint.shared_storage":
      "Bewaar een credentialsbestand in een gedeelde schijf of back-upmap waar een indringer of malware zou zoeken.",
    "placement.hint.internal_application":
      "Gebruik de sleutel in de configuratie van een interne app of integratie met een geloofwaardige servicenaam.",
    "placement.hint.other":
      "Plaats de sleutel waar een aanvaller zou kijken, leg de locatie hier vast en houd de naam onopvallend.",
    "placement.suggestedNames": "Voorgestelde namen",
    "placement.examplesTitle": "Waar je de sleutel kunt plaatsen",
    "placement.examplesDesc":
      "Kopieer een voorbeeld met de eenmalige waarden hierboven. Honingbee plaatst of commit nooit sleutels in je systemen.",
    "placement.snippet.profile.title": "Lokaal AWS-profiel (`~/.aws/credentials`)",
    "placement.snippet.profile.note":
      "Voeg een apart profiel toe met een onopvallende naam; houd het gescheiden van echte profielen en leg de plaatsing vast in Honingbee.",
    "placement.snippet.dotenv.title": "`.env` in een privé-repository",
    "placement.snippet.dotenv.note":
      "Gebruik een privé-repository en een realistische bestandsnaam; commit decoy-sleutels niet naar openbare repositories.",
    "placement.snippet.ci.title": "GitHub Environment / CI-secret",
    "placement.snippet.ci.note":
      "Bewaar de waarden als environment secrets in een beschermde omgeving met beperkte reviewers; noem de omgeving of secrets niet decoy.",
    "placement.snippet.config.title": "Privéconfiguratie / developer-setupvoorbeeld",
    "placement.snippet.config.note":
      "Voor een privéconfiguratiebestand of developer-installatienotities; houd het buiten openbare documentatie.",
    "placement.rotationNote":
      "Vervang of verwijder deze sleutel in Honingbee als de locatie is blootgesteld of verdacht lijkt en plaats de nieuwe sleutel op dezelfde plek.",
    "placement.secretScanningCaveat":
      "GitHub secret scanning of push protection kan AWS-achtige sleutels in openbare repositories blokkeren of markeren.",
    "decoys.title": "Decoys",
    "decoys.description": "Selecteer een decoy om de AWS-sleutel en details te beheren.",
    "decoys.new": "Nieuwe decoy",
    "decoys.emptyTitle": "Nog geen decoys.",
    "decoys.emptyDesc": "Maak een decoy aan en krijg direct de eerste AWS-sleutel.",
    "decoys.emptyCta": "Maak je eerste decoy aan",
    "decoys.limitReached": "Je hebt de limiet van {{limit}} decoys bereikt.",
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
    "decoys.namePlaceholder": "reporting-sync",
    "decoys.nameHint":
      "Gebruik een realistische projectnaam — vermijd woorden zoals decoy of honeypot.",
    "decoys.suggestedNames": "Voorgestelde namen",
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
    "activity.export": "CSV exporteren",
    "activity.exporting": "Exporteren…",
    "activity.search": "Zoek op actie, decoy, sleutel, IP…",
    "activity.searchLabel": "Activiteit zoeken",
    "activity.result": "Resultaat",
    "activity.allResults": "Alle resultaten",
    "activity.succeeded": "Gelukt",
    "activity.failed": "Mislukt",
    "activity.unknown": "Onbekend",
    "activity.count": "{{filtered}} van {{total}}",
    "investigation.title": "Onderzoeken",
    "investigation.description":
      "Bekijk gegroepeerde decoyactiviteit, houd de afhandeling bij en bewaar notities.",
    "investigation.listTitle": "Dossiers",
    "investigation.listDesc":
      "Een dossier wordt automatisch geopend wanneer een decoy-sleutel wordt gebruikt.",
    "investigation.filter": "Statusfilter",
    "investigation.allStatuses": "Alle statussen",
    "investigation.emptyTitle": "Nog geen onderzoeken.",
    "investigation.emptyDesc":
      "Wanneer een decoy-sleutel wordt gebruikt, verschijnt hier automatisch een onderzoek.",
    "investigation.emptyFiltered": "Geen onderzoeken voor dit statusfilter.",
    "investigation.upgradeTitle": "Onderzoeken zijn onderdeel van Essential",
    "investigation.upgradeDesc":
      "Upgrade naar Essential om decoyactiviteit in dossiers te groeperen en notities bij te houden.",
    "investigation.upgradeCta": "Bekijk plannen",
    "investigation.selectTitle": "Selecteer een onderzoek",
    "investigation.selectDesc": "Kies een dossier om de tijdlijn en notities te zien.",
    "investigation.loading": "Onderzoeken laden",
    "investigation.loadingDetail": "Onderzoek laden",
    "investigation.eventsCount": "{{count}} gebeurtenissen",
    "investigation.lastActivity": "Laatste activiteit {{date}}",
    "investigation.severity": "Ernst",
    "investigation.confidence": "Zekerheid",
    "investigation.opened": "Geopend",
    "investigation.resolved": "Afgehandeld",
    "investigation.status": "Status",
    "investigation.classification": "Classificatie",
    "investigation.classification.none": "Niet geclassificeerd",
    "investigation.classification.credential_exposure": "Inloggegevens blootgesteld",
    "investigation.classification.test": "Test",
    "investigation.classification.false_positive": "Vals alarm",
    "investigation.classification.other": "Anders",
    "investigation.notes": "Notities",
    "investigation.notesPlaceholder":
      "Leg vast wat je hebt gecontroleerd, welke inloggegevens je hebt vervangen en vervolgstappen…",
    "investigation.saveNotes": "Notities opslaan",
    "investigation.saving": "Opslaan…",
    "investigation.updated": "Bijgewerkt {{date}}",
    "investigation.readOnly":
      "Alleen organisatie-eigenaren en beheerders kunnen onderzoeken bijwerken.",
    "investigation.saved": "Onderzoek bijgewerkt.",
    "investigation.timelineTitle": "Gekoppelde gebeurtenissen",
    "investigation.timelineDesc": "Decoyactiviteit die bij dit dossier hoort.",
    "investigation.timelineTruncated":
      "De nieuwste {{shown}} van {{total}} gebeurtenissen worden getoond.",
    "investigation.noEvents":
      "Geen gekoppelde gebeurtenissen meer binnen je activiteitsgeschiedenis.",
    "investigation.triggered": "Gestart",
    "investigation.related": "Gerelateerd",
    "severity.low": "Laag",
    "severity.medium": "Gemiddeld",
    "severity.high": "Hoog",
    "severity.critical": "Kritiek",
    "confidence.low": "Laag",
    "confidence.medium": "Gemiddeld",
    "confidence.high": "Hoog",
    "error.investigation_active_exists":
      "Er bestaat al een actief onderzoek voor deze decoy.",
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
    "activity.action": "Actie",
    "activity.decoy": "Decoy",
    "activity.occurred": "Gebeurd",
    "activity.received": "Ontvangen",
    "activity.details": "Details",
    "activity.viewDetails": "Details bekijken voor {{action}}",
    "activity.detailTitle": "Gebeurtenisdetails",
    "activity.detailDesc": "Veilige context die voor deze decoyactiviteit is opgeslagen.",
    "activity.loadingDetail": "Gebeurtenisdetails laden",
    "activity.userAgent": "User-agent",
    "activity.principalType": "Principaltype",
    "activity.requestId": "Aanvraag-ID",
    "activity.providerEventId": "Provider-gebeurtenis-ID",
    "activity.loadMore": "Meer laden",
    "activity.loadingMore": "Meer laden…",
    "checklist.title": "Beveiligingschecklist",
    "checklist.description":
      "Een praktische checklist met beveiligingsbasis voor je organisatie. De antwoorden zijn zelf beoordeeld en worden alleen voor deze organisatie opgeslagen.",
    "checklist.selfAttested": "Zelf beoordeeld",
    "checklist.basedOn": "Gebaseerd op",
    "checklist.disclaimer":
      "Deze checklist is een zelfbeoordeling, geen certificering of auditrapport. Hij sluit aan op de NCSC-basisprincipes, de zorgplichtonderwerpen van de Cbw en CIS Controls v8.1, maar dekt niet elke maatregel.",
    "checklist.sourcesTitle": "Bronnen en reikwijdte",
    "checklist.sourcesNote":
      "Door Honingbee gekoppeld aan publieke frameworks om structuur en geloofwaardigheid te geven. Dit is geen officieel NCSC- of CIS-instrument en het invullen maakt je organisatie niet compliant of gecertificeerd.",
    "checklist.sourceNcsc": "NCSC vijf basisprincipes",
    "checklist.sourceCbw": "Cyberbeveiligingswet zorgplicht (NIS2)",
    "checklist.sourceCis": "CIS Controls v8.1",
    "checklist.trademark":
      "CIS® is een geregistreerd handelsmerk van Center for Internet Security, Inc. Frameworksnamen worden alleen ter verwijzing gebruikt; er is geen goedkeuring of samenwerking geïmpliceerd.",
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
    "checklist.profile.title": "Vertel iets over je organisatie (optioneel)",
    "checklist.profile.open": "Organisatieprofiel",
    "checklist.profile.activeNote": "Organisatieprofiel opgeslagen.",
    "checklist.profile.emptyNote":
      "Voeg optioneel een organisatieprofiel toe om items te markeren die extra aandacht verdienen.",
    "checklist.focusLabel": "Voorgestelde focus",
    "checklist.focusHint": "Gemarkeerde items passen bij je organisatieprofiel.",
    "checklist.focusCount": "{{count}} focus",
    "checklist.showFocusOnly": "Alleen focus tonen ({{count}})",
    "checklist.showAllItems": "Alle items tonen",
    "checklist.focusEmpty":
      "Er zijn geen voorgestelde focusitems meer. Alle gemarkeerde items zijn afgehandeld, of werk je organisatieprofiel bij.",
    "checklist.categories": "Checklistcategorieën",
    "checklist.profile.desc":
      "Wordt alleen gebruikt om te adviseren welke checklistitems je het eerst kunt oppakken. Antwoorden zijn zelf verklaard en kun je altijd wijzigen.",
    "checklist.profile.sector": "Sector",
    "checklist.profile.employeeBand": "Aantal medewerkers",
    "checklist.profile.tools": "Tools die je gebruikt",
    "checklist.profile.toolsHint": "Selecteer alles wat van toepassing is.",
    "checklist.profile.itSupport": "IT-ondersteuning",
    "checklist.profile.concerns": "Belangrijkste zorgen",
    "checklist.profile.concernsHint": "Optioneel. Selecteer waar je je het meeste zorgen over maakt.",
    "checklist.profile.cbwStatus": "Cyberbeveiligingswet (NIS2)",
    "checklist.profile.cbwHelp":
      "Twijfel je? Controleer eerst de NCSC-scopetool voordat je antwoordt. Deze checklist is geen compliance-beoordeling.",
    "checklist.profile.crownJewels": "Belangrijkste gegevens of systemen (optioneel)",
    "checklist.profile.crownJewelsPlaceholder":
      "Bijv. klantdatabase, webshop, Microsoft 365-mail",
    "checklist.profile.save": "Profiel opslaan",
    "checklist.profile.saving": "Opslaan…",
    "checklist.profile.saved": "Profiel opgeslagen.",
    "checklist.profile.notSelected": "Niet gekozen",
    "checklist.profile.unsure": "Weet ik niet",
    "checklist.profile.sector.technology": "Technologie",
    "checklist.profile.sector.professional_services": "Zakelijke dienstverlening",
    "checklist.profile.sector.retail_ecommerce": "Retail of e-commerce",
    "checklist.profile.sector.healthcare": "Zorg",
    "checklist.profile.sector.manufacturing": "Productie",
    "checklist.profile.sector.construction": "Bouw",
    "checklist.profile.sector.hospitality": "Horeca",
    "checklist.profile.sector.education": "Onderwijs",
    "checklist.profile.sector.financial": "Financiën of verzekeringen",
    "checklist.profile.sector.transport_logistics": "Transport of logistiek",
    "checklist.profile.sector.other": "Overig",
    "checklist.profile.sector.unsure": "Weet ik niet",
    "checklist.profile.employee.1-9": "1–9",
    "checklist.profile.employee.10-49": "10–49",
    "checklist.profile.employee.50-249": "50–249",
    "checklist.profile.employee.250+": "250 of meer",
    "checklist.profile.employee.unsure": "Weet ik niet",
    "checklist.profile.tool.microsoft_365": "Microsoft 365",
    "checklist.profile.tool.google_workspace": "Google Workspace",
    "checklist.profile.tool.aws": "AWS",
    "checklist.profile.tool.developer_ci": "GitHub of CI/CD-workflows",
    "checklist.profile.tool.ai_coding_agents": "AI-codeeragents",
    "checklist.profile.tool.website_or_shop": "Website of webshop",
    "checklist.profile.tool.remote_work_byod": "Thuiswerken of eigen apparaten",
    "checklist.profile.itSupport.in_house": "IT in eigen huis",
    "checklist.profile.itSupport.it_supplier": "Externe IT-leverancier of MSP",
    "checklist.profile.itSupport.none": "Geen IT-ondersteuning",
    "checklist.profile.itSupport.unsure": "Weet ik niet",
    "checklist.profile.concern.phishing": "Phishing en nep-e-mail",
    "checklist.profile.concern.stolen_credentials":
      "Gestolen wachtwoorden of sleutels",
    "checklist.profile.concern.ransomware_backups": "Ransomware en back-ups",
    "checklist.profile.concern.website_takeover": "Overname van je website",
    "checklist.profile.concern.lost_devices":
      "Kwijtgeraakte of gestolen apparaten",
    "checklist.profile.cbw.in_scope": "Ja, of dat denken we",
    "checklist.profile.cbw.not_in_scope": "Nee",
    "checklist.profile.cbw.unsure": "Weet ik niet",
    "checklist.suggestedTitle": "Voorgestelde focus",
    "checklist.suggestedDesc":
      "Op basis van je antwoorden zijn deze items misschien het nuttigst om als eerste op te pakken. Alle checklistitems blijven beschikbaar.",
    "checklist.reason.uses_microsoft_365": "Je gebruikt Microsoft 365",
    "checklist.reason.uses_google_workspace": "Je gebruikt Google Workspace",
    "checklist.reason.uses_aws": "Je gebruikt AWS",
    "checklist.reason.uses_developer_ci": "Je gebruikt GitHub of CI/CD-workflows",
    "checklist.reason.uses_ai_coding_agents": "Je gebruikt AI-codeeragents",
    "checklist.reason.has_website_or_shop": "Je hebt een website of webshop",
    "checklist.reason.remote_work_byod":
      "Er wordt thuisgewerkt of met eigen apparaten gewerkt",
    "checklist.reason.no_it_support": "Je hebt geen IT-ondersteuning",
    "checklist.reason.uses_it_supplier": "Je werkt met een IT-leverancier",
    "checklist.reason.concern_phishing": "Phishing is een zorg voor je",
    "checklist.reason.concern_stolen_credentials":
      "Gestolen inloggegevens zijn een zorg voor je",
    "checklist.reason.concern_ransomware_backups":
      "Ransomware of back-ups zijn een zorg voor je",
    "checklist.reason.concern_website_takeover":
      "Overname van je website is een zorg voor je",
    "checklist.reason.concern_lost_devices":
      "Kwijtgeraakte apparaten zijn een zorg voor je",
    "checklist.reason.cbw_may_apply":
      "De Cyberbeveiligingswet kan op je organisatie van toepassing zijn",
    "checklist.section.assets.title": "Assets en risico's",
    "checklist.section.assets.desc":
      "Weet wat je hebt, wat het belangrijkst is en wat er mis kan gaan.",
    "checklist.item.assets-inventory.title":
      "Houd een lijst bij van apparaten, software en belangrijke systemen",
    "checklist.item.assets-inventory.why":
      "Je kunt geen assets beschermen waarvan je niet weet dat ze bestaan.",
    "checklist.item.assets-inventory.how":
      "Houd een eenvoudige lijst bij van laptops, telefoons, servers, cloudaccounts, websites en belangrijke software, met per item een eigenaar. Werk de lijst bij als er iets verandert.",
    "checklist.item.assets-crown-jewels.title":
      "Ken je belangrijkste gegevens en systemen",
    "checklist.item.assets-crown-jewels.why":
      "Richt je als eerste op de informatie en systemen zonder welke je bedrijf niet kan werken.",
    "checklist.item.assets-crown-jewels.how":
      "Bepaal je kroonjuwelen (bijvoorbeeld klantgegevens, financiën, e-mail, broncode of productiesystemen) en noteer waar ze staan en wie er toegang toe heeft.",
    "checklist.item.assets-risk-review.title":
      "Beoordeel elk jaar je risico's en leveranciersafhankelijkheden",
    "checklist.item.assets-risk-review.why":
      "Nieuwe tools, leveranciers en manieren van werken veranderen je risico's.",
    "checklist.item.assets-risk-review.how":
      "Loop minstens één keer per jaar na wat je belangrijke systemen kan verstoren of blootleggen, inclusief je IT-leverancier, hosting en softwareleveranciers, en noteer wat je gaat verbeteren.",
    "checklist.item.assets-data-retention.title":
      "Verwijder gegevens die je niet meer nodig hebt",
    "checklist.item.assets-data-retention.why":
      "Oude gegevens langer bewaren dan nodig vergroot de impact van een datalek.",
    "checklist.item.assets-data-retention.how":
      "Spreek af hoe lang je klant-, financiële en HR-gegevens bewaart, verwijder wat niet meer nodig is en ruim oude back-ups of exports volgens een schema op.",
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
    "checklist.item.devices-default-settings.title":
      "Wijzig standaardwachtwoorden en zet ongebruikte functies uit",
    "checklist.item.devices-default-settings.why":
      "Standaardinstellingen en -wachtwoorden zijn een makkelijke ingang.",
    "checklist.item.devices-default-settings.how":
      "Wijzig standaardwachtwoorden op routers, printers, camera's en andere apparaten met internet, schakel diensten uit die je niet gebruikt en pas veilige instellingen toe voordat je een apparaat aansluit.",
    "checklist.item.devices-supported-software.title":
      "Gebruik alleen ondersteunde software en browsers",
    "checklist.item.devices-supported-software.why":
      "Oudere software krijgt geen beveiligingsupdates meer.",
    "checklist.item.devices-supported-software.how":
      "Controleer dat besturingssystemen, browsers en belangrijke apps nog updates krijgen, verwijder ongebruikte of niet-ondersteunde software en vervang systemen die aan het einde van hun levensduur zijn.",
    "checklist.item.network-firewall.title":
      "Bescherm je netwerk met een firewall en veilige toegang op afstand",
    "checklist.item.network-firewall.why":
      "Systemen die direct openstaan op internet worden snel gevonden en aangevallen.",
    "checklist.item.network-firewall.how":
      "Houd een firewall tussen je kantoornetwerk en internet, eis MFA voor toegang op afstand of VPN en houd routers, firewalls en VPN-software bijgewerkt.",
    "checklist.item.devices-release-age.title":
      "Stel een release-age-cooldown in voor developer-tools",
    "checklist.item.devices-release-age.why":
      "Een gloednieuwe release kan gecompromitteerd of kapot zijn; een korte wachttijd geeft de community tijd om dat te zien.",
    "checklist.item.devices-release-age.how":
      "Spreek een release-age-venster af (bijvoorbeeld 3–7 dagen) voor pakketbeheerders, dependencybots, containerimages en developer-tools waar dat wordt ondersteund. Houd OS-, browser- en beveiligingsupdates op hun normale snelle schema en leg vast hoe dringende beveiligingsfixes de wachttijd overslaan.",
    "checklist.item.devices-auto-upgrades.title":
      "Schakel automatische upgrades uit die je updatebeleid omzeilen",
    "checklist.item.devices-auto-upgrades.why":
      "Automatisch bijwerkende developer-tools kunnen een nieuwe versie installeren voordat je release-age-controle of review heeft plaatsgevonden.",
    "checklist.item.devices-auto-upgrades.how":
      "Schakel automatische upgrades uit voor developer-apps, IDE-extensies, pakketbeheerders en containertools waar nodig, zodat updates je beleid volgen. Laat beveiligingsupdates van besturingssystemen en browsers automatisch staan.",
    "checklist.item.devices-auto-run-scripts.title":
      "Schakel automatisch uitvoeren van scripts uit of beoordeel het",
    "checklist.item.devices-auto-run-scripts.why":
      "Pakketbeheerders, git-hooks en AI-codeeragents kunnen scripts automatisch uitvoeren, waardoor een kwaadaardige dependency of agenthook commando's op een laptop of CI-runner kan starten.",
    "checklist.item.devices-auto-run-scripts.how":
      "Schakel automatische installatie-/buildscripts standaard uit waar dat kan (bijvoorbeeld npm/pnpm/yarn ignore-scripts of expliciete allowlists) en beoordeel ze voordat je lifecycle-scripts inschakelt. Vraag goedkeuring voor AI-codeeragenthooks, shellcommando's en MCP-tools (bijvoorbeeld Claude Code-hooks of automatisch goedgekeurde commando's). Gebruik geïsoleerde werkruimtes of devcontainers voor niet-vertrouwde repositories en houd CI-tokens alleen-lezen.",
    "checklist.item.devices-ci-hardening.title":
      "Scan CI/CD-workflows en beperk rechten",
    "checklist.item.devices-ci-hardening.why":
      "CI-workflows kunnen worden misbruikt voor scriptinjectie, diefstal van inloggegevens of compromittering van de supply chain, vooral als acties niet zijn gepind of tokens te ruim zijn.",
    "checklist.item.devices-ci-hardening.how":
      "Gebruik voor GitHub of vergelijkbare CI statische analyse van workflows zoals zizmor en actionlint en verwerk de bevindingen: pin acties op volledige commit-SHA's, stel minimale GITHUB_TOKEN-rechten in, vermijd pull_request_target met niet-vertrouwde checkout en zet geen niet-vertrouwde invoer direct in shellscripts. Gebruik liever OIDC dan langlevende cloudsleutels, schakel secret scanning en push protection in en gebruik dependency-updatebots met release-age-cooldowns.",
    "checklist.item.devices-checksums.title": "Controleer checksums en pin dependencies",
    "checklist.item.devices-checksums.why":
      "Checksums, handtekeningen en gepinde hashes vangen gemanipuleerde downloads en niet-beoordeelde CI-dependencies.",
    "checklist.item.devices-checksums.how":
      "Controleer SHA-256-checksums of leveranciershandtekeningen voor installers en binaries, pin GitHub Actions op commit-SHA's, gebruik containerdigests en controleer dat je lockfile in de repository staat.",
    "checklist.item.devices-laptop-decoys.title":
      "Plaats decoy-sleutels op laptops en in developerconfiguraties",
    "checklist.item.devices-laptop-decoys.why":
      "Aanvallers die toegang krijgen tot een laptop zoeken vaak in developer-mappen en cloudconfiguraties naar inloggegevens.",
    "checklist.item.devices-laptop-decoys.how":
      "Voeg een Honingbee-decoy-AWS-sleutel toe als apart lokaal profiel (bijvoorbeeld in ~/.aws/credentials en ~/.aws/config) met een realistische onopvallende naam zoals `work`, niet `decoy-local`, of in een realistisch .env-/configbestand. Houd deze duidelijk gescheiden van echte profielen, noem het profiel, bestand of de variabelen niet 'decoy' en leg de plaatsing vast in Honingbee. Controleer dat gebruik Activity oplevert (bijvoorbeeld `aws sts get-caller-identity --profile work`). Honingbee detecteert AWS CloudTrail-management-API-calls met de sleutel, niet lokale bestandstoegang of S3-object-/dataplane-calls.",
    "checklist.item.devices-github-decoys.title":
      "Gebruik decoy-sleutels in GitHub-omgevingen en repositories",
    "checklist.item.devices-github-decoys.why":
      "Een gestolen repository of CI-omgeving kan deploymentgeheimen blootleggen; een decoy maakt misbruik zichtbaar.",
    "checklist.item.devices-github-decoys.how":
      "Maak een realistische beschermde GitHub Environment (bijvoorbeeld `staging` of `preview`, niet `honeypot-prod`) met een Honingbee-decoy-AWS-sleutel als environment secret of in een realistisch .env-bestand in een privé-repository. Beperk de toegang, noem de environment, repository, workflow of secrets niet 'decoy', leg de plaatsing vast in Honingbee, vervang hem na blootstelling en vermijd decoy-sleutels in openbare repositories omdat secret scanning of push protection ze kan blokkeren of markeren. Honingbee detecteert AWS CloudTrail-management-API-calls met de sleutel; alleen dataplane-gebruik wordt niet gedekt door de huidige trail.",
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
    "checklist.section.people.title": "Mensen",
    "checklist.section.people.desc":
      "Help mensen risico's te herkennen en maak de veilige keuze makkelijk.",
    "checklist.item.people-awareness.title":
      "Geef iedereen korte, praktische beveiligingstraining",
    "checklist.item.people-awareness.why":
      "Bij de meeste incidenten klikt, keurt of deelt iemand iets.",
    "checklist.item.people-awareness.how":
      "Deel korte, praktische uitleg over phishing, factuurfraude, wachtwoorden en het melden van incidenten bij indiensttreding en minstens één keer per jaar. Houd het kort en relevant voor het werk.",
    "checklist.item.people-data-handling.title":
      "Spreek af hoe je met bedrijfsgegevens en apparaten omgaat",
    "checklist.item.people-data-handling.why":
      "Duidelijke afspraken voorkomen ongelukken en onveilige gewoontes.",
    "checklist.item.people-data-handling.how":
      "Leg kort vast hoe je bedrijfsbestanden opslaat, of persoonlijke apparaten mogen worden gebruikt, hoe je gegevens deelt met leveranciers en wat je doet bij een verloren apparaat. Zorg dat iedereen het kan vinden.",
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
    "checklist.section.credentials.title": "Inloggegevens en API-sleutels",
    "checklist.section.credentials.desc":
      "Houd API-sleutels, tokens en geheimen beperkt, veilig opgeslagen en onder controle.",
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
      "Maak een lijst van toegangssleutels, tokens en app-wachtwoorden in je belangrijkste systemen, verwijder wat ongebruikt is en vervang alles wat in een document of repository is gedeeld. Gebruik aparte inloggegevens met minimale rechten voor elke persoon, CI-job of AI-agent, gebruik waar mogelijk kortlevende of OIDC-tokens en roteer sleutels regelmatig.",
    "checklist.item.cloud-spend-limits.title":
      "Stel uitgavenlimieten en waarschuwingen in voor cloud- en AI-inloggegevens",
    "checklist.item.cloud-spend-limits.why":
      "Een gestolen sleutel of losgeslagen automatisering kan dure resources aanmaken of betaalde AI-/API-quota verbruiken voordat iemand het merkt.",
    "checklist.item.cloud-spend-limits.how":
      "Stel op AWS, Azure, Google Cloud, Microsoft 365/API-providers en AI-diensten budgetten en waarschuwingen in bij lage drempels, beperk of blokkeer dure diensten of regio's voor niet-productiesleutels, gebruik beperkte rechten en geef ontwikkelaars- of automatiseringssleutels eigen uitgavenlimieten. Controleer facturatie- en gebruiksalertes na incidenten of blootstelling van sleutels.",
    "checklist.item.cloud-decoy.title": "Plaats decoy-sleutels waar aanvallers kijken",
    "checklist.item.cloud-decoy.why":
      "Een decoy-sleutel die nooit gebruikt hoort te worden, geeft je een vroege waarschuwing bij gestolen inloggegevens.",
    "checklist.item.cloud-decoy.how":
      "Maak een decoy aan in Honingbee, plaats de AWS-sleutel in een repo, configuratie of geheime opslag met realistische bestands-, profiel-, variabele- en omgevingsnamen (niet `decoy`, `honeypot` of `canary`), leg de plaatsing vast in Honingbee en koppel Slack- of Discord-meldingen aan een kanaal dat je team volgt.",
    "checklist.section.incident.title": "Incidenten",
    "checklist.section.incident.desc":
      "Bereid je voor op wat je doet als er iets misgaat.",
    "checklist.item.incident-plan.title": "Schrijf een kort incidentresponsplan",
    "checklist.item.incident-plan.why":
      "Een eenvoudig plan helpt je snel te handelen in plaats van onder druk nog keuzes te moeten maken.",
    "checklist.item.incident-plan.how":
      "Schrijf één pagina over wie de leiding heeft, hoe je een apparaat of account isoleert, wie je belt en hoe je communiceert. Bewaar een kopie offline en loop het plan jaarlijks na.",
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
    "notif.limitReached":
      "Je {{plan}}-plan bevat maximaal {{limit}} meldingskanaal. Verwijder er een of upgrade om er nog een toe te voegen.",
    "notif.addTitle": "Meldingskanaal toevoegen",
    "notif.addDesc":
      "Ontvang meldingen in Slack, Discord of per e-mail wanneer een decoy-sleutel wordt gebruikt. Webhook-URL's worden versleuteld opgeslagen en nooit meer getoond.",
    "notif.name": "Kanaalnaam",
    "notif.namePlaceholder": "Beveiligingsmeldingen",
    "notif.provider": "Aanbieder",
    "notif.selectProvider": "Selecteer een aanbieder",
    "notif.webhook": "Webhook-URL",
    "notif.email": "E-mailadres",
    "notif.emailPlaceholder": "beveiliging@jouwbedrijf.nl",
    "notif.add": "Kanaal toevoegen",
    "notif.adding": "Toevoegen…",
    "notif.manageNote":
      "Alleen organisatie-eigenaren en beheerders kunnen meldingskanalen toevoegen of beheren.",
    "notif.emailUpgrade": "E-mailmeldingen zijn beschikbaar in het Essential-plan.",
    "notif.emailNeedsEssential": "E-mailmeldingen vereisen het Essential-plan.",
    "notif.channelsTitle": "Meldingskanalen",
    "notif.channelsDesc": "Ingeschakelde kanalen ontvangen een melding wanneer een decoy-sleutel wordt gebruikt.",
    "notif.loadingChannels": "Meldingskanalen laden",
    "notif.emptyTitle": "Nog geen meldingskanalen.",
    "notif.emptyDesc": "Voeg Slack, Discord of e-mail toe om meldingen te ontvangen wanneer een decoy-sleutel wordt gebruikt.",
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
    "admin.organizationsTitle": "Organisaties en plannen",
    "admin.organizationsDesc":
      "Wijs Free of Essential toe aan elke klantorganisatie. Limieten gelden bij de volgende actie van de organisatie.",
    "admin.organizationsLoading": "Organisaties laden",
    "admin.organizationsEmpty": "Nog geen organisaties.",
    "admin.organizationPlan": "Plan",
    "admin.savePlan": "Plan opslaan",
    "admin.savingPlan": "Opslaan…",
    "admin.planSaved": "Plan bijgewerkt.",
    "admin.planLimits":
      "Limieten: {{decoys}} decoys · {{channels}} kanalen · {{days}} dagen activiteitsgeschiedenis",
    "admin.planUsage": "In gebruik: {{decoys}} decoys · {{channels}} kanalen",
    "plan.free.name": "Free",
    "plan.essential.name": "Essential",
    "plan.title": "Plan en facturering",
    "plan.description": "Je huidige plan, gebruik en upgrade-opties.",
    "plan.loading": "Plan laden",
    "plan.current": "Huidig plan",
    "plan.limitsTitle": "Inbegrepen in je plan",
    "plan.decoysTitle": "Decoys",
    "plan.channelsTitle": "Meldingskanalen",
    "plan.historyTitle": "Activiteitsgeschiedenis",
    "plan.decoysUsage": "{{used}} van {{limit}} decoys",
    "plan.channelsUsage": "{{used}} van {{limit}} meldingskanalen",
    "plan.historyDays": "{{days}} dagen activiteitsgeschiedenis",
    "plan.exportCsv": "CSV-export van activiteit",
    "plan.emailAlertsTitle": "E-mailmeldingen",
    "plan.investigationsTitle": "Onderzoeken",
    "plan.included": "Inbegrepen",
    "plan.notIncluded": "Niet inbegrepen",
    "plan.upgradeTitle": "Upgrade naar Essential",
    "plan.upgradeKicker": "Meer bescherming",
    "plan.upgradeBadge": "Beste keuze",
    "plan.upgradeDesc":
      "Krijg meer ruimte voor decoys, bewaar activiteit langer en deel bewijs met je team.",
    "plan.upgradeDecoyBenefit": "10 decoys (in plaats van {{from}})",
    "plan.upgradeChannelsBenefit": "3 meldingskanalen inclusief e-mailmeldingen",
    "plan.upgradeHistoryBenefit": "90 dagen activiteitsgeschiedenis",
    "plan.upgradeExportBenefit": "CSV-export van activiteit",
    "plan.upgradeInvestigationsBenefit": "Onderzoeksworkflow",
    "plan.upgradeYearlySavings": "Bespaar {{amount}} bij jaarlijkse betaling",
    "plan.upgradeMonthly": "Maandelijks upgraden",
    "plan.upgradeYearly": "Jaarlijks upgraden",
    "plan.manageBilling": "Facturering beheren",
    "plan.adminAssigned": "Dit plan is toegewezen door een platformbeheerder.",
    "plan.readOnly":
      "Alleen organisatie-eigenaren en beheerders kunnen het plan wijzigen.",
    "plan.billingUnavailable":
      "Facturering is nog niet geconfigureerd. Neem contact op met de platformbeheerder om van plan te wisselen.",
    "plan.priceMonthly": "{{price}} / maand",
    "plan.priceYearly": "{{price}} / jaar",
    "plan.returnSuccess":
      "Betaling ontvangen. Je plan wordt bijgewerkt zodra Stripe het abonnement bevestigt.",
    "plan.returnCancelled": "Afrekening geannuleerd. Je plan is niet gewijzigd.",
    "plan.returnPortal": "Teruggekeerd uit het factureringsportaal.",
    "plan.status.active": "Actief",
    "plan.status.trialing": "Proefperiode",
    "plan.status.past_due": "Achterstallig",
    "plan.status.canceled": "Geannuleerd",
    "plan.renews": "Verlengt {{date}}",
    "plan.contactTitle": "Meer nodig dan Essential?",
    "plan.contactDesc":
      "Meer decoys, extra providers of toegang voor meerdere klanten? Neem contact op voor een Business- of partnerplan.",
    "plan.contactCta": "Neem contact op",
    "plan.contactSubject": "Vraag over Honingbee-plan",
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
    "error.honeytoken_limit_reached": "De decoylimiet van je plan is bereikt.",
    "error.notification_channel_limit_reached":
      "De limiet voor meldingskanalen van je plan is bereikt.",
    "error.billing_not_configured": "Facturering is nog niet geconfigureerd.",
    "error.billing_provider_error":
      "De factureringsprovider kon het verzoek niet voltooien. Probeer het later opnieuw.",
    "error.billing_configuration_error":
      "Het abonnementsplan is niet correct geconfigureerd.",
    "error.plan_already_active":
      "Deze organisatie heeft al een actief betaald plan.",
    "error.billing_customer_missing":
      "Er is nog geen factureringsklant aan deze organisatie gekoppeld.",
    "error.invalid_signature": "Ongeldige webhook-handtekening.",
    "error.invalid_webhook_event": "Ongeldige webhook-gebeurtenis.",
    "error.billing_webhook_unresolved":
      "De factureringswebhook kon niet aan een organisatie of plan worden gekoppeld.",
    "error.checkout_in_progress":
      "Er loopt al een afrekening. Rond deze af of wacht een paar minuten voordat je het opnieuw probeert.",
    "error.plan_upgrade_required":
      "Deze functie is beschikbaar in het Essential-plan.",
    "error.billing_redirect_invalid":
      "De factureringsprovider gaf een ongeldige doorverwijzing terug.",
  },
} as const;

export type MessageKey = keyof (typeof messages)["en"];
export type Locale = keyof typeof messages;
export type TranslateParams = Record<string, string | number>;
