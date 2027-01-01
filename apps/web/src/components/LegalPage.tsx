import { LEGAL_CONTENT, type LegalPageId } from "../legalContent";
import { useI18n } from "../i18n";
import { AppLink } from "../lib/navigation";
import { PublicFooter } from "./PublicFooter";
import { PublicHeader } from "./PublicHeader";

export function LegalPage({ page }: { page: LegalPageId }) {
  const { locale } = useI18n();
  const document = LEGAL_CONTENT[locale][page];

  return (
    <div className="landing legal-page">
      <PublicHeader />

      <main className="landing-main legal-main">
        <AppLink href="/" className="legal-back">
          ← {document.backHome}
        </AppLink>
        <h1>{document.title}</h1>
        <p className="muted small">{document.updated}</p>
        {document.intro && <p className="legal-intro">{document.intro}</p>}
        {document.sections.map((section) => (
          <section key={section.title} className="legal-section">
            <h2>{section.title}</h2>
            {section.paragraphs?.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            {section.bullets && (
              <ul>
                {section.bullets.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </main>

      <PublicFooter />
    </div>
  );
}
