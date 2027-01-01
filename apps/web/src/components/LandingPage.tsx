import { Activity, BellRing, Check, ClipboardCheck, KeyRound, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { useI18n } from "../i18n";
import { AppLink } from "../lib/navigation";

export function LandingPage() {
  const { t } = useI18n();
  const features = [
    { icon: KeyRound, title: t("landing.feature1Title"), desc: t("landing.feature1Desc") },
    { icon: Activity, title: t("landing.feature2Title"), desc: t("landing.feature2Desc") },
    { icon: BellRing, title: t("landing.feature3Title"), desc: t("landing.feature3Desc") },
    {
      icon: ClipboardCheck,
      title: t("landing.feature4Title"),
      desc: t("landing.feature4Desc"),
    },
  ];
  const steps = [
    { title: t("landing.step1Title"), desc: t("landing.step1Desc") },
    { title: t("landing.step2Title"), desc: t("landing.step2Desc") },
    { title: t("landing.step3Title"), desc: t("landing.step3Desc") },
    { title: t("landing.step4Title"), desc: t("landing.step4Desc") },
  ];

  return (
    <div className="landing">
      <header className="landing-header">
        <AppLink href="/" className="brand" aria-label="Honingbee home">
          <img src="/brand/logo-horizontal.svg" alt="Honingbee" className="brand-logo" />
        </AppLink>
        <div className="landing-header-actions">
          <LanguageSwitcher />
          <Button asChild variant="outline" size="sm">
            <AppLink href="/auth/sign-in">{t("landing.nav.signIn")}</AppLink>
          </Button>
        </div>
      </header>

      <main className="landing-main">
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <span className="landing-eyebrow">{t("landing.eyebrow")}</span>
            <h1>{t("app.tagline")}</h1>
            <p className="landing-hero-desc">{t("landing.heroDesc")}</p>
            <div className="landing-cta-row">
              <Button asChild>
                <AppLink href="/auth/sign-in">{t("landing.ctaPrimary")}</AppLink>
              </Button>
              <Button asChild variant="outline">
                <a href="#how-it-works">{t("landing.ctaSecondary")}</a>
              </Button>
            </div>
          </div>

          <div className="landing-hero-visual" aria-hidden="true">
            <div className="landing-glow" />
            <div className="landing-alert-card">
              <div className="landing-alert-head">
                <span className="landing-alert-icon">
                  <ShieldCheck className="size-4" />
                </span>
                <div>
                  <strong>{t("landing.mock.title")}</strong>
                  <span>{t("landing.mock.meta")}</span>
                </div>
                <span className="landing-alert-badge">{t("landing.mock.badge")}</span>
              </div>
              <div className="landing-alert-detail">{t("landing.mock.detail")}</div>
              <div className="landing-alert-dots">
                <span />
                <span />
                <span />
              </div>
            </div>
            <div className="landing-hero-mark">
              <img src="/brand/mark.svg" alt="" />
            </div>
          </div>
        </section>

        <section className="landing-section">
          <div className="landing-section-heading">
            <h2>{t("landing.featuresTitle")}</h2>
            <p>{t("landing.featuresDesc")}</p>
          </div>
          <div className="landing-feature-grid">
            {features.map(({ icon: Icon, title, desc }) => (
              <article className="landing-feature-card" key={title}>
                <span className="landing-feature-icon">
                  <Icon className="size-5" />
                </span>
                <h3>{title}</h3>
                <p>{desc}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-section" id="how-it-works">
          <div className="landing-section-heading">
            <h2>{t("landing.stepsTitle")}</h2>
          </div>
          <ol className="landing-steps">
            {steps.map((step, index) => (
              <li key={step.title}>
                <span className="landing-step-number">{index + 1}</span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="landing-bottom-cta">
          <div>
            <h2>{t("landing.bottomTitle")}</h2>
            <p>{t("landing.bottomDesc")}</p>
          </div>
          <Button asChild>
            <AppLink href="/auth/sign-in">
              <Check className="size-4" />
              {t("landing.bottomCta")}
            </AppLink>
          </Button>
        </section>
      </main>

      <footer className="landing-footer">
        <span>{t("landing.footer")}</span>
        <div className="landing-footer-links">
          <AppLink href="/auth/sign-in">{t("landing.nav.signIn")}</AppLink>
        </div>
      </footer>
    </div>
  );
}
