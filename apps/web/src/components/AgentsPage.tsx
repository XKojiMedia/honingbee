import { CopyButton } from "./Common";
import { PublicFooter } from "./PublicFooter";
import { PublicHeader } from "./PublicHeader";
import { useI18n } from "../i18n";
import { AppLink } from "../lib/navigation";

const LLMS_URL = "https://honingbee.com/llms.txt";

const AGENTS_CONTENT = {
  en: {
    title: "Honingbee for AI assistants",
    backHome: "Back to home",
    intro:
      "Honingbee publishes plain-language guides, prompts and versioned Agent Skills so Dutch SMEs and their AI assistants can explain security basics, plan decoy placements and prepare incident summaries using accurate product information.",
    quickStartTitle: "Start with llms.txt",
    quickStartDesc:
      "Point your AI assistant at the public Honingbee map. It explains what Honingbee does, what it does not detect, and links to the guides, skills and prompt pack.",
    copyLink: "Copy link",
    skillsTitle: "Agent Skills",
    skillsDesc:
      "Download or open a skill file for assistants that support Agent Skills, or use the prompt pack for any chat assistant. All skills are public, versioned and work without access to your Honingbee account.",
    skills: [
      {
        name: "honingbee-setup",
        desc: "Plan where to plant decoy AWS keys, verify detection and connect Slack/Discord alerts.",
      },
      {
        name: "sme-security-baseline",
        desc: "Explain and prioritize the 49-item self-assessed security checklist.",
      },
      {
        name: "endpoint-security-guidebook",
        desc: "Practical device and developer-environment security guidance.",
      },
      {
        name: "incident-helper",
        desc: "Interpret a decoy alert and draft an incident summary for an insurer, accountant or IT partner.",
      },
    ],
    resourcesTitle: "Guides and prompts",
    resources: [
      { label: "Prompt pack", href: "/prompts.md", desc: "Ready-to-copy prompts and safety rules for any AI assistant." },
      { label: "Expanded agent context", href: "/llms-full.txt", desc: "All guides, checklist content and prompts in one file." },
      { label: "Product overview", href: "/guides/product-overview.md", desc: "Plans, scope and current detection limits." },
      { label: "Security checklist", href: "/guides/security-checklist.md", desc: "All 49 items in English and Dutch with framework references." },
      { label: "Endpoint security guidebook", href: "/guides/endpoint-security-guidebook.md", desc: "Device basics, release-age guidance, auto-run scripts, spend limits, CI checks and realistic decoy placement." },
      { label: "Incident guidance", href: "/guides/incident-guidance.md", desc: "First steps and an incident summary template." },
    ],
    limitsTitle: "Important limits",
    limits: [
      "These public resources can explain and draft, but they cannot read or change your Honingbee organization. Use the dashboard at honingbee.com/dashboard to manage decoys, alerts or checklist answers.",
      "There is no public authenticated API or MCP connection yet. Never paste real passwords, private keys or full AWS secret access keys into an AI assistant.",
      "Honingbee alerts when a decoy AWS key is used for AWS CloudTrail management API calls; it does not detect local file access or every possible data-plane call. A quiet Activity view does not prove a key was not used.",
      "The checklist and incident summaries are self-assessed, not a certification, audit result or guarantee. MFA, payments, identity checks, physical device checks and containment need a human.",
    ],
  },
  nl: {
    title: "Honingbee voor AI-assistenten",
    backHome: "Terug naar home",
    intro:
      "Honingbee publiceert begrijpelijke handleidingen, prompts en versiebeheerde Agent Skills waarmee Nederlandse mkb-bedrijven en hun AI-assistenten veiligheidsbasis, decoy-plaatsing en incidentsamenvattingen kunnen uitleggen op basis van accurate productinformatie.",
    quickStartTitle: "Begin met llms.txt",
    quickStartDesc:
      "Wijs je AI-assistent naar de publieke Honingbee-kaart. Die legt uit wat Honingbee doet, wat het niet detecteert en verwijst naar de handleidingen, skills en promptbundel.",
    copyLink: "Link kopiëren",
    skillsTitle: "Agent Skills",
    skillsDesc:
      "Download of open een skillbestand voor assistenten die Agent Skills ondersteunen, of gebruik de promptbundel voor elke chatassistent. Alle skills zijn openbaar, versiebeheerd en werken zonder toegang tot je Honingbee-account.",
    skills: [
      {
        name: "honingbee-setup",
        desc: "Plan waar je decoy-AWS-sleutels plaatst, controleer detectie en koppel Slack/Discord-meldingen.",
      },
      {
        name: "sme-security-baseline",
        desc: "Leg de zelf beoordeelde beveiligingschecklist van 49 items uit en prioriteer deze.",
      },
      {
        name: "endpoint-security-guidebook",
        desc: "Praktische beveiligingsrichtlijnen voor apparaten en developeromgevingen.",
      },
      {
        name: "incident-helper",
        desc: "Interpreteer een decoymelding en stel een incidentsamenvatting op voor verzekeraar, accountant of IT-partner.",
      },
    ],
    resourcesTitle: "Handleidingen en prompts",
    resources: [
      { label: "Promptbundel", href: "/prompts.md", desc: "Kant-en-klare prompts en veiligheidsregels voor elke AI-assistent." },
      { label: "Uitgebreide agentcontext", href: "/llms-full.txt", desc: "Alle handleidingen, checklistinhoud en prompts in één bestand." },
      { label: "Productoverzicht", href: "/guides/product-overview.md", desc: "Plannen, reikwijdte en huidige detectiegrenzen." },
      { label: "Beveiligingschecklist", href: "/guides/security-checklist.md", desc: "Alle 49 items in het Engels en Nederlands met frameworkverwijzingen." },
      { label: "Endpoint-beveiligingsgids", href: "/guides/endpoint-security-guidebook.md", desc: "Apparaatbasis, release-age-richtlijnen, automatisch uitgevoerde scripts, uitgavenlimieten, CI-controles en realistische decoy-plaatsing." },
      { label: "Incidentrichtlijnen", href: "/guides/incident-guidance.md", desc: "Eerste stappen en een sjabloon voor een incidentsamenvatting." },
    ],
    limitsTitle: "Belangrijke grenzen",
    limits: [
      "Deze publieke bronnen kunnen uitleggen en opstellen, maar kunnen je Honingbee-organisatie niet lezen of wijzigen. Gebruik het dashboard op honingbee.com/dashboard om decoys, meldingen of checklistantwoorden te beheren.",
      "Er is nog geen publieke geauthenticeerde API of MCP-koppeling. Plak nooit echte wachtwoorden, privésleutels of volledige AWS-secret-access-keys in een AI-assistent.",
      "Honingbee waarschuwt wanneer een decoy-AWS-sleutel wordt gebruikt voor AWS CloudTrail-management-API-calls; het detecteert geen lokale bestandstoegang of elke mogelijke dataplane-call. Een stille Activiteit-weergave bewijst niet dat een sleutel niet is gebruikt.",
      "De checklist en incidentsamenvattingen zijn zelf beoordeeld, geen certificering, auditresultaat of garantie. MFA, betalingen, identiteitscontroles, fysieke apparaatcontroles en indamming vereisen een mens.",
    ],
  },
} as const;

export function AgentsPage() {
  const { locale } = useI18n();
  const content = AGENTS_CONTENT[locale];

  return (
    <div className="landing legal-page agents-page">
      <PublicHeader />
      <main className="landing-main legal-main">
        <AppLink href="/" className="legal-back">
          ← {content.backHome}
        </AppLink>
        <h1>{content.title}</h1>
        <p className="legal-intro">{content.intro}</p>

        <section className="legal-section">
          <h2>{content.quickStartTitle}</h2>
          <p>{content.quickStartDesc}</p>
          <div className="agents-link-row">
            <code>{LLMS_URL}</code>
            <CopyButton value={LLMS_URL} label={content.copyLink} />
          </div>
        </section>

        <section className="legal-section">
          <h2>{content.skillsTitle}</h2>
          <p>{content.skillsDesc}</p>
          <ul className="agents-link-list">
            {content.skills.map((skill) => (
              <li key={skill.name}>
                <a href={`/skills/${skill.name}/SKILL.md`}>
                  <code>{skill.name}</code>
                </a>{" "}
                — {skill.desc}
              </li>
            ))}
          </ul>
        </section>

        <section className="legal-section">
          <h2>{content.resourcesTitle}</h2>
          <ul className="agents-link-list">
            {content.resources.map((resource) => (
              <li key={resource.href}>
                <a href={resource.href}>{resource.label}</a> — {resource.desc}
              </li>
            ))}
          </ul>
        </section>

        <section className="legal-section">
          <h2>{content.limitsTitle}</h2>
          <ul>
            {content.limits.map((limit) => (
              <li key={limit}>{limit}</li>
            ))}
          </ul>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
