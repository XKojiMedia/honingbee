export type LegalPageId = "privacy" | "terms";

export interface LegalSection {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface LegalDocument {
  title: string;
  updated: string;
  backHome: string;
  intro?: string;
  sections: LegalSection[];
}

const CONTACT_EMAIL = "info@honingbee.com";

export const LEGAL_CONTENT: Record<"en" | "nl", Record<LegalPageId, LegalDocument>> = {
  en: {
    privacy: {
      title: "Privacy policy",
      updated: "Last updated: 1 January 2027",
      backHome: "Back to home",
      intro:
        "This policy explains how Honingbee handles personal data when you visit our website, create an account, use our decoy and checklist service, or contact us.",
      sections: [
        {
          title: "1. Who we are",
          paragraphs: [
            `Honingbee is a security service for Dutch SMEs, reachable at ${CONTACT_EMAIL}. Honingbee is established in the Netherlands and is responsible for the personal data described in this policy unless stated otherwise below.`,
          ],
        },
        {
          title: "2. Personal data we process",
          bullets: [
            "Account and organization data: your name, email address, Google sign-in identifier, organization name, membership and role, and invitation details.",
            "Service data: decoy names, placement notes and tags, checklist statuses, notes and optional organization profile answers.",
            "Detection data: AWS CloudTrail activity associated with your decoy keys, such as time, service, operation, region, outcome, source IP address, user agent, error code and limited sanitized request context, plus notification delivery records.",
            "Billing data: plan and subscription status and billing identifiers handled through our payment provider. We do not store full card details.",
            "Audit and technical data: audit log entries, IP address, browser/device information, error and security logs needed to operate and protect the service.",
          ],
        },
        {
          title: "3. Why we use personal data and our legal bases",
          bullets: [
            "To provide, secure and administer the service and organization accounts (performance of a contract).",
            "To send operational notifications and service messages you configure (performance of a contract).",
            "To prevent abuse, investigate incidents, maintain audit logs and protect our service and users (legitimate interests and legal obligations).",
            "To manage subscriptions, invoices and payments (performance of a contract and legal obligations).",
            "To answer your questions or contact requests (legitimate interests or consent where required).",
            "To comply with legal obligations, including tax, accounting and security requirements.",
          ],
        },
        {
          title: "4. Organization content: controller and processor roles",
          paragraphs: [
            "For content that an organization stores in its workspace (such as checklist answers and notes, decoy metadata and activity events), the organization is the controller and Honingbee acts as its processor in accordance with the organization's instructions. The organization is responsible for having a lawful basis and informing its members and staff.",
            "Honingbee acts as controller for website visits, account management, billing, platform security and our own legal obligations. A data processing agreement can be requested at " +
              CONTACT_EMAIL +
              ".",
          ],
        },
        {
          title: "5. Sharing and subprocessors",
          paragraphs: [
            "We do not sell personal data. We share data only as needed to operate the service, with appropriate safeguards, with:",
          ],
          bullets: [
            "Cloud and infrastructure providers used to host the service, store encrypted secrets and receive AWS CloudTrail logs (currently AWS and our hosting infrastructure).",
            "Google for sign-in (Google OAuth).",
            "Resend for transactional email delivery (notification alerts and organization invitations).",
            "Stripe for payment and subscription processing.",
            "Slack or Discord if your organization configures those notification channels; delivery content goes to the webhook destination you choose.",
            "Professional advisers, auditors or authorities where required by law or necessary to establish, exercise or defend legal claims.",
          ],
        },
        {
          title: "6. International transfers",
          paragraphs: [
            "We aim to store data within the European Economic Area where possible. If a provider processes data outside the EEA, we use an appropriate transfer mechanism such as the European Commission's Standard Contractual Clauses or an adequacy decision.",
          ],
        },
        {
          title: "7. Retention",
          bullets: [
            "Account and organization data is kept while the account is active and for as long as needed to provide the service or meet legal obligations.",
            "Activity events and notification records follow the retention of the organization's plan (currently 7 days on Free and 90 days on Essential unless configured otherwise).",
            "Audit logs are kept for 365 days by default. Billing webhook records are kept for 30 days by default. Temporary AWS CloudTrail log copies are retained for 30 days.",
            "We may keep limited records longer where required by law, for dispute resolution, or for security and backup purposes, and then delete or anonymize them.",
          ],
        },
        {
          title: "8. Security",
          paragraphs: [
            "We use technical and organizational measures appropriate to the risk, including encryption of secret material, access controls, tenant isolation, audit logging and retention limits. No system is completely secure; please use strong access controls on your Google account and limit organization roles carefully.",
          ],
        },
        {
          title: "9. Your rights and complaints",
          paragraphs: [
            `You may request access, rectification, deletion, restriction, portability or objection to processing, or withdraw consent where processing is based on consent, by contacting ${CONTACT_EMAIL}. We may ask you to verify your identity and normally respond within one month. If your request concerns organization content, we may refer you to your organization administrator.`,
            "You have the right to complain to the Dutch Data Protection Authority (Autoriteit Persoonsgegevens) or your local supervisory authority.",
          ],
        },
        {
          title: "10. Cookies and local storage",
          paragraphs: [
            "We currently use only cookies and local storage needed for the service, such as authentication/session cookies and your language preference. We do not currently use third-party advertising or analytics cookies. If we add optional analytics in the future, we will update this policy and ask for consent where required.",
          ],
        },
        {
          title: "11. Changes and contact",
          paragraphs: [
            `We may update this policy as the service changes. We will post the updated version with a new date and, for material changes, provide reasonable notice. Questions about this policy or your data can be sent to ${CONTACT_EMAIL}.`,
          ],
        },
      ],
    },
    terms: {
      title: "Terms of service",
      updated: "Last updated: 1 January 2027",
      backHome: "Back to home",
      intro:
        "These terms apply to your use of Honingbee's website, decoy detection service, security checklist and related guides. By using the service you agree to these terms; if you use it for an organization, you confirm you are authorized to act for that organization.",
      sections: [
        {
          title: "1. The service",
          paragraphs: [
            "Honingbee provides AWS decoy access keys, activity detection and Slack/Discord alerting, plus an optional self-assessed security checklist, endpoint security guidebook and incident guidance for Dutch SMEs. The service is a practical security aid, not a managed security service, legal advice, insurance or a guarantee that misuse or a security incident will be detected or prevented.",
          ],
        },
        {
          title: "2. Accounts and organizations",
          bullets: [
            "Sign-in is currently Google-only. You must provide accurate account information and keep your Google account secure.",
            "Organization owners and admins manage members, roles, decoy limits and notification channels. You are responsible for actions taken under accounts and roles you control.",
            "Notify us promptly at " + CONTACT_EMAIL + " if you suspect unauthorized access to your account or organization.",
          ],
        },
        {
          title: "3. Plans, billing and cancellation",
          bullets: [
            "Free and Essential plans have the limits and features shown on the website or in the workspace. Business and partner arrangements are agreed separately.",
            "Paid subscriptions are billed through Stripe on the monthly or yearly interval selected at checkout. Prices and applicable taxes are shown at checkout.",
            "Subscriptions renew automatically until cancelled. You can manage or cancel through the billing portal; cancellation takes effect at the end of the current billing period unless applicable law requires otherwise.",
            "We may change plan features or prices with reasonable notice. If limits are exceeded or payment fails, we may restrict paid features or suspend the affected service in accordance with applicable law.",
          ],
        },
        {
          title: "4. Customer responsibilities and acceptable use",
          bullets: [
            "You are responsible for where you plant decoy keys and for protecting real credentials, systems and data. Do not place decoys in production configs or password managers where they could be mistaken for real credentials or break tooling.",
            "Do not use the service unlawfully, attempt to access another organization's data, bypass tenant isolation, abuse rate limits, probe or disrupt our platform, or infringe third-party rights.",
            "Do not enter real passwords, private keys or other secrets in checklist notes or decoy descriptions. If a real credential is exposed, rotate it immediately in the relevant system.",
            "You may not resell or white-label the service without a written partnership agreement.",
          ],
        },
        {
          title: "5. Decoy keys and detection limits",
          paragraphs: [
            "Honingbee detects AWS CloudTrail management API activity associated with planted decoy keys and shows it in Activity; failed or denied management calls can still be recorded. The service does not detect local file access, GitHub scanning, canary-token touches, endpoint activity or data-plane calls outside the configured trail, and a quiet Activity view does not prove a key was not used. Decoy keys are intended to have no real permissions and must not be used to access systems or data you are not authorized to access.",
          ],
        },
        {
          title: "6. Third-party services",
          paragraphs: [
            "The service relies on third-party providers such as AWS, Google, Stripe, and optionally Slack or Discord. Their own terms and availability apply. We are not responsible for third-party services, outages or changes that affect the service.",
          ],
        },
        {
          title: "7. Intellectual property",
          paragraphs: [
            "Honingbee and its licensors retain all rights to the platform, brand, guides, skills, prompts and templates. We grant you a limited, non-exclusive right to use the service and to print or share checklist and incident outputs for your organization's internal security, insurer, accountant or IT-partner purposes. You retain ownership of the content and data your organization submits.",
          ],
        },
        {
          title: "8. Availability and changes",
          paragraphs: [
            "We work to keep the service available and secure but do not guarantee uninterrupted or error-free operation. We may perform maintenance, change or discontinue features, and will provide reasonable notice of material changes where practical.",
          ],
        },
        {
          title: "9. Liability",
          paragraphs: [
            "To the maximum extent permitted by Dutch law, Honingbee is not liable for indirect or consequential damages, lost profits, lost data or business interruption, or for acts or omissions of third parties. Our total liability for a claim arising under these terms is limited to the fees paid by the organization for the service in the twelve months before the event giving rise to the claim, or €100 if no fees were paid.",
            "Nothing in these terms limits liability that cannot be limited by law, including liability for intent or gross negligence, death or personal injury, or mandatory rights of consumers.",
          ],
        },
        {
          title: "10. Term and termination",
          paragraphs: [
            "These terms apply for as long as you use the service. You may stop using the service and request deletion of your organization at any time. We may suspend or terminate access for material breach, unlawful use, non-payment or security risk. On termination, we handle organization data according to our privacy policy and applicable retention obligations.",
          ],
        },
        {
          title: "11. Governing law and disputes",
          paragraphs: [
            "These terms are governed by Dutch law. Disputes will be submitted to the competent court in the Netherlands, unless mandatory law requires another forum. If any provision is invalid, the remaining provisions remain in effect.",
          ],
        },
        {
          title: "12. Changes and contact",
          paragraphs: [
            `We may update these terms from time to time. We will post the updated version with a new date and provide reasonable notice of material changes. Questions about these terms can be sent to ${CONTACT_EMAIL}.`,
          ],
        },
      ],
    },
  },
  nl: {
    privacy: {
      title: "Privacyverklaring",
      updated: "Laatst bijgewerkt: 1 januari 2027",
      backHome: "Terug naar home",
      intro:
        "Deze verklaring legt uit hoe Honingbee persoonsgegevens verwerkt wanneer je onze website bezoekt, een account aanmaakt, onze decoy- en checklistdienst gebruikt of contact met ons opneemt.",
      sections: [
        {
          title: "1. Wie wij zijn",
          paragraphs: [
            `Honingbee is een beveiligingsdienst voor Nederlandse mkb-bedrijven en is bereikbaar via ${CONTACT_EMAIL}. Honingbee is gevestigd in Nederland en is verantwoordelijk voor de persoonsgegevens die in deze verklaring worden beschreven, tenzij hieronder anders vermeld.`,
          ],
        },
        {
          title: "2. Welke persoonsgegevens wij verwerken",
          bullets: [
            "Account- en organisatiegegevens: je naam, e-mailadres, Google-aanmeldidentiteit, organisatienaam, lidmaatschap en rol, en uitnodigingsgegevens.",
            "Dienstgegevens: namen van decoys, plaatsingsnotities en tags, checkliststatussen, notities en optionele antwoorden in het organisatieprofiel.",
            "Detectiegegevens: AWS CloudTrail-activiteit die aan je decoy-sleutels is gekoppeld, zoals tijd, service, bewerking, regio, uitkomst, bron-IP-adres, user agent, foutcode en beperkte gesaneerde requestcontext, plus bezorggegevens van meldingen.",
            "Factureringsgegevens: plan- en abonnementsstatus en factureringsidentificaties via onze betaalprovider. Wij slaan geen volledige kaartgegevens op.",
            "Audit- en technische gegevens: auditlogregels, IP-adres, browser- en apparaatinformatie, fout- en beveiligingslogs die nodig zijn om de dienst te beheren en te beveiligen.",
          ],
        },
        {
          title: "3. Waarom wij persoonsgegevens gebruiken en onze grondslagen",
          bullets: [
            "Om de dienst en organisatieaccounts te leveren, te beveiligen en te beheren (uitvoering van een overeenkomst).",
            "Om operationele meldingen en dienstberichten te sturen die je configureert (uitvoering van een overeenkomst).",
            "Om misbruik te voorkomen, incidenten te onderzoeken, auditlogs bij te houden en onze dienst en gebruikers te beschermen (gerechtvaardigde belangen en wettelijke verplichtingen).",
            "Om abonnementen, facturen en betalingen te beheren (uitvoering van een overeenkomst en wettelijke verplichtingen).",
            "Om je vragen of contactverzoeken te beantwoorden (gerechtvaardigde belangen of toestemming waar vereist).",
            "Om te voldoen aan wettelijke verplichtingen, waaronder fiscale, administratieve en beveiligingsverplichtingen.",
          ],
        },
        {
          title: "4. Organisatie-inhoud: verwerkingsverantwoordelijke en verwerker",
          paragraphs: [
            "Voor inhoud die een organisatie in haar werkruimte opslaat (zoals checklistantwoorden en notities, decoy-metadata en activiteitsgebeurtenissen) is de organisatie de verwerkingsverantwoordelijke en treedt Honingbee op als verwerker volgens de instructies van de organisatie. De organisatie is verantwoordelijk voor een rechtmatige grondslag en voor het informeren van haar leden en medewerkers.",
            "Honingbee treedt op als verwerkingsverantwoordelijke voor websitebezoeken, accountbeheer, facturering, platformbeveiliging en onze eigen wettelijke verplichtingen. Een verwerkersovereenkomst kun je aanvragen via " +
              CONTACT_EMAIL +
              ".",
          ],
        },
        {
          title: "5. Delen en subverwerkers",
          paragraphs: [
            "Wij verkopen geen persoonsgegevens. Wij delen gegevens alleen voor zover nodig om de dienst te leveren, met passende waarborgen, met:",
          ],
          bullets: [
            "Cloud- en infrastructuurproviders voor het hosten van de dienst, het opslaan van versleutelde geheimen en het ontvangen van AWS CloudTrail-logs (momenteel AWS en onze hostinginfrastructuur).",
            "Google voor aanmelding (Google OAuth).",
            "Resend voor transactionele e-mailbezorging (meldingsalerts en organisatie-uitnodigingen).",
            "Stripe voor betalings- en abonnementsverwerking.",
            "Slack of Discord als jouw organisatie die meldingskanalen configureert; de bezorginhoud gaat naar het webhookadres dat je kiest.",
            "Professionele adviseurs, accountants of autoriteiten wanneer dit wettelijk vereist is of nodig is om rechtsvorderingen vast te stellen, uit te oefenen of te verdedigen.",
          ],
        },
        {
          title: "6. Doorgifte buiten de EER",
          paragraphs: [
            "Waar mogelijk streven wij ernaar gegevens binnen de Europese Economische Ruimte op te slaan. Als een provider gegevens buiten de EER verwerkt, gebruiken wij een passend doorgiftemechanisme zoals de Standaardcontractbepalingen van de Europese Commissie of een adequaatheidsbesluit.",
          ],
        },
        {
          title: "7. Bewaartermijnen",
          bullets: [
            "Account- en organisatiegegevens worden bewaard zolang het account actief is en voor zover nodig om de dienst te leveren of aan wettelijke verplichtingen te voldoen.",
            "Activiteitsgebeurtenissen en meldingsgegevens volgen de bewaartermijn van het plan van de organisatie (momenteel 7 dagen op Free en 90 dagen op Essential, tenzij anders geconfigureerd).",
            "Auditlogs worden standaard 365 dagen bewaard. Factureringswebhookgegevens worden standaard 30 dagen bewaard. Tijdelijke AWS CloudTrail-logkopieën worden 30 dagen bewaard.",
            "Wij kunnen beperkte gegevens langer bewaren wanneer dit wettelijk vereist is, voor geschillenbeslechting of voor beveiligings- en back-updoeleinden, en verwijderen of anonimiseren deze daarna.",
          ],
        },
        {
          title: "8. Beveiliging",
          paragraphs: [
            "Wij gebruiken technische en organisatorische maatregelen die passen bij het risico, waaronder versleuteling van geheime gegevens, toegangscontrole, tenant-isolatie, auditlogging en bewaartermijnen. Geen enkel systeem is volledig veilig; gebruik sterke beveiliging op je Google-account en beperk rollen binnen de organisatie zorgvuldig.",
          ],
        },
        {
          title: "9. Jouw rechten en klachten",
          paragraphs: [
            `Je kunt om inzage, rectificatie, verwijdering, beperking, overdraagbaarheid of bezwaar tegen verwerking vragen, of toestemming intrekken wanneer de verwerking op toestemming is gebaseerd, door contact op te nemen via ${CONTACT_EMAIL}. Wij kunnen je vragen je identiteit te verifiëren en reageren normaal binnen één maand. Als je verzoek organisatie-inhoud betreft, kunnen wij je doorverwijzen naar de beheerder van je organisatie.`,
            "Je hebt het recht een klacht in te dienen bij de Autoriteit Persoonsgegevens of je lokale toezichthouder.",
          ],
        },
        {
          title: "10. Cookies en lokale opslag",
          paragraphs: [
            "Wij gebruiken momenteel alleen cookies en lokale opslag die nodig zijn voor de dienst, zoals authenticatie- en sessiecookies en je taalvoorkeur. Wij gebruiken momenteel geen cookies van derden voor advertenties of analytics. Als wij in de toekomst optionele analytics toevoegen, passen wij deze verklaring aan en vragen wij om toestemming waar dat vereist is.",
          ],
        },
        {
          title: "11. Wijzigingen en contact",
          paragraphs: [
            `Wij kunnen deze verklaring aanpassen wanneer de dienst verandert. Wij publiceren de bijgewerkte versie met een nieuwe datum en geven bij materiële wijzigingen redelijke kennisgeving. Vragen over deze verklaring of je gegevens kun je sturen naar ${CONTACT_EMAIL}.`,
          ],
        },
      ],
    },
    terms: {
      title: "Algemene voorwaarden",
      updated: "Laatst bijgewerkt: 1 januari 2027",
      backHome: "Terug naar home",
      intro:
        "Deze voorwaarden gelden voor je gebruik van de website, de decoydetectiedienst, de beveiligingschecklist en de gerelateerde handleidingen van Honingbee. Door de dienst te gebruiken ga je akkoord met deze voorwaarden; gebruik je de dienst voor een organisatie, dan bevestig je dat je bevoegd bent namens die organisatie te handelen.",
      sections: [
        {
          title: "1. De dienst",
          paragraphs: [
            "Honingbee levert AWS decoy-toegangssleutels, activiteitsdetectie en Slack/Discord-meldingen, plus een optionele zelf beoordeelde beveiligingschecklist, endpoint-beveiligingsgids en incidentbegeleiding voor Nederlandse mkb-bedrijven. De dienst is een praktisch beveiligingshulpmiddel, geen managed security service, juridisch advies, verzekering of garantie dat misbruik of een beveiligingsincident wordt gedetecteerd of voorkomen.",
          ],
        },
        {
          title: "2. Accounts en organisaties",
          bullets: [
            "Aanmelden gaat momenteel uitsluitend via Google. Je moet juiste accountgegevens verstrekken en je Google-account veilig houden.",
            "Eigenaren en beheerders van een organisatie beheren leden, rollen, decoylimieten en meldingskanalen. Je bent verantwoordelijk voor acties onder accounts en rollen die je beheert.",
            "Meld vermoedelijke onbevoegde toegang tot je account of organisatie direct via " + CONTACT_EMAIL + ".",
          ],
        },
        {
          title: "3. Plannen, facturering en opzegging",
          bullets: [
            "De Free- en Essential-plannen hebben de limieten en functies zoals getoond op de website of in de werkruimte. Business- en partnerafspraken worden afzonderlijk overeengekomen.",
            "Betaalde abonnementen worden via Stripe gefactureerd op de maandelijkse of jaarlijkse termijn die je bij het afrekenen kiest. Prijzen en toepasselijke belastingen worden bij het afrekenen getoond.",
            "Abonnementen worden automatisch verlengd tot je opzegt. Je kunt je abonnement beheren of opzeggen via het factureringsportaal; opzegging gaat in aan het einde van de huidige factureringsperiode, tenzij toepasselijk recht anders vereist.",
            "Wij kunnen planfuncties of prijzen met redelijke kennisgeving wijzigen. Bij overschrijding van limieten of mislukte betaling kunnen wij betaalde functies beperken of de betreffende dienst opschorten in overeenstemming met toepasselijk recht.",
          ],
        },
        {
          title: "4. Verantwoordelijkheden van de klant en acceptabel gebruik",
          bullets: [
            "Je bent verantwoordelijk voor waar je decoy-sleutels plaatst en voor de bescherming van echte inloggegevens, systemen en gegevens. Plaats geen decoys in productieconfiguraties of wachtwoordmanagers waar ze voor echte inloggegevens kunnen worden aangezien of tooling kunnen verstoren.",
            "Gebruik de dienst niet onrechtmatig, probeer geen toegang te krijgen tot gegevens van een andere organisatie, omzeil geen tenant-isolatie of ratelimieten, verstoor ons platform niet en maak geen inbreuk op rechten van derden.",
            "Vul geen echte wachtwoorden, privésleutels of andere geheimen in checklistnotities of decoy-beschrijvingen. Als een echt geheim is blootgesteld, vervang het dan direct in het betreffende systeem.",
            "Je mag de dienst niet doorverkopen of white-labelen zonder schriftelijke partnerovereenkomst.",
          ],
        },
        {
          title: "5. Decoy-sleutels en detectiegrenzen",
          paragraphs: [
            "Honingbee detecteert AWS CloudTrail-management-API-activiteit die aan geplante decoy-sleutels is gekoppeld en toont deze in Activiteit; mislukte of geweigerde management-calls kunnen nog steeds worden vastgelegd. De dienst detecteert geen lokale bestandstoegang, GitHub-scanning, canary-token-aanrakingen, endpointactiviteit of dataplane-calls buiten de geconfigureerde trail, en een stille Activiteit-weergave bewijst niet dat een sleutel niet is gebruikt. Decoy-sleutels zijn bedoeld om geen echte rechten te hebben en mogen niet worden gebruikt om toegang te krijgen tot systemen of gegevens waartoe je niet bevoegd bent.",
          ],
        },
        {
          title: "6. Diensten van derden",
          paragraphs: [
            "De dienst maakt gebruik van externe providers zoals AWS, Google, Stripe en optioneel Slack of Discord. Hun eigen voorwaarden en beschikbaarheid zijn van toepassing. Wij zijn niet verantwoordelijk voor diensten, storingen of wijzigingen van derden die de dienst beïnvloeden.",
          ],
        },
        {
          title: "7. Intellectueel eigendom",
          paragraphs: [
            "Honingbee en haar licentiegevers behouden alle rechten op het platform, merk, handleidingen, skills, prompts en templates. Wij verlenen je een beperkt, niet-exclusief recht om de dienst te gebruiken en checklist- en incidentuitvoer te printen of te delen voor interne beveiligings-, verzekerings-, accountants- of IT-partnerdoeleinden van je organisatie. Je behoudt eigenaarschap over de inhoud en gegevens die je organisatie aanlevert.",
          ],
        },
        {
          title: "8. Beschikbaarheid en wijzigingen",
          paragraphs: [
            "Wij doen ons best de dienst beschikbaar en veilig te houden, maar garanderen geen ononderbroken of foutloze werking. Wij kunnen onderhoud uitvoeren en functies wijzigen of stopzetten, en geven waar praktisch mogelijk redelijke kennisgeving van materiële wijzigingen.",
          ],
        },
        {
          title: "9. Aansprakelijkheid",
          paragraphs: [
            "Voor zover maximaal toegestaan onder Nederlands recht is Honingbee niet aansprakelijk voor indirecte of gevolgschade, gederfde winst, verlies van gegevens of bedrijfsstilstand, of voor handelingen of nalatigheden van derden. Onze totale aansprakelijkheid voor een vordering onder deze voorwaarden is beperkt tot de bedragen die de organisatie in de twaalf maanden vóór de gebeurtenis die aanleiding gaf tot de vordering voor de dienst heeft betaald, of €100 als er geen bedragen zijn betaald.",
            "Niets in deze voorwaarden beperkt aansprakelijkheid die niet wettelijk kan worden beperkt, waaronder aansprakelijkheid voor opzet of grove nalatigheid, overlijden of persoonlijk letsel, of dwingende rechten van consumenten.",
          ],
        },
        {
          title: "10. Duur en beëindiging",
          paragraphs: [
            "Deze voorwaarden gelden zolang je de dienst gebruikt. Je kunt op elk moment stoppen met het gebruik van de dienst en verwijdering van je organisatie aanvragen. Wij kunnen toegang opschorten of beëindigen bij materiële wanprestatie, onrechtmatig gebruik, niet-betaling of beveiligingsrisico. Bij beëindiging verwerken wij organisatiegegevens volgens onze privacyverklaring en toepasselijke bewaarverplichtingen.",
          ],
        },
        {
          title: "11. Toepasselijk recht en geschillen",
          paragraphs: [
            "Deze voorwaarden worden beheerst door Nederlands recht. Geschillen worden voorgelegd aan de bevoegde rechter in Nederland, tenzij dwingend recht een ander forum vereist. Als een bepaling ongeldig is, blijven de overige bepalingen van kracht.",
          ],
        },
        {
          title: "12. Wijzigingen en contact",
          paragraphs: [
            `Wij kunnen deze voorwaarden van tijd tot tijd wijzigen. Wij publiceren de bijgewerkte versie met een nieuwe datum en geven redelijke kennisgeving van materiële wijzigingen. Vragen over deze voorwaarden kun je sturen naar ${CONTACT_EMAIL}.`,
          ],
        },
      ],
    },
  },
};
