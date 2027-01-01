import { Activity, BellRing, Check, ClipboardCheck, KeyRound, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PublicFooter } from "./PublicFooter";
import { PublicHeader } from "./PublicHeader";
import { useI18n } from "../i18n";
import { AppLink } from "../lib/navigation";
import { useSignedIn } from "../lib/use-signed-in";

export function LandingPage() {
  const { t } = useI18n();
  const signedIn = useSignedIn();
  const actionHref = signedIn ? "/dashboard" : "/auth/sign-in";
  const actionLabel = signedIn ? t("landing.openDashboard") : t("landing.ctaPrimary");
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
      <PublicHeader />

      <main className="landing-main">
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <span className="landing-eyebrow">{t("landing.eyebrow")}</span>
            <h1>{t("app.tagline")}</h1>
            <p className="landing-hero-desc">{t("landing.heroDesc")}</p>
            <div className="landing-cta-row">
              <Button asChild>
                <AppLink href={actionHref}>{actionLabel}</AppLink>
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

        <section className="landing-section" id="pricing">
          <div className="landing-section-heading">
            <h2>{t("landing.pricingTitle")}</h2>
            <p>{t("landing.pricingDesc")}</p>
          </div>
          <div className="landing-feature-grid">
            <article className="landing-feature-card flex flex-col">
              <h3>{t("plan.free.name")}</h3>
              <div className="mt-1 font-heading text-2xl font-semibold">
                {t("landing.planFreePrice")}
              </div>
              <ul className="mt-3 flex flex-1 flex-col gap-2 text-sm text-muted-foreground">
                {[
                  t("landing.planFreeFeature1"),
                  t("landing.planFreeFeature2"),
                  t("landing.planFreeFeature3"),
                  t("landing.planFreeFeature4"),
                ].map((feature) => (
                  <li key={feature} className="flex items-start gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-[var(--hb-success)]" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
              <Button asChild className="mt-4 w-full">
                <AppLink href={actionHref}>
                  {signedIn ? t("landing.openDashboard") : t("landing.planFreeCta")}
                </AppLink>
              </Button>
            </article>
            <article className="landing-feature-card flex flex-col">
              <h3>{t("plan.essential.name")}</h3>
              <div className="mt-1 font-heading text-2xl font-semibold">
                {t("landing.planEssentialPrice")}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("landing.planEssentialYearly")}
              </p>
              <ul className="mt-3 flex flex-1 flex-col gap-2 text-sm text-muted-foreground">
                {[
                  t("landing.planEssentialFeature1"),
                  t("landing.planEssentialFeature2"),
                  t("landing.planEssentialFeature3"),
                  t("landing.planEssentialFeature4"),
                  t("landing.planEssentialFeature5"),
                ].map((feature) => (
                  <li key={feature} className="flex items-start gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-[var(--hb-success)]" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
              <Button asChild className="mt-4 w-full">
                <AppLink href={actionHref}>
                  {signedIn ? t("landing.openDashboard") : t("landing.planEssentialCta")}
                </AppLink>
              </Button>
            </article>
            <article className="landing-feature-card flex flex-col">
              <h3>{t("landing.businessName")}</h3>
              <div className="mt-1 font-heading text-2xl font-semibold">
                {t("landing.planBusinessPrice")}
              </div>
              <ul className="mt-3 flex flex-1 flex-col gap-2 text-sm text-muted-foreground">
                {[
                  t("landing.planBusinessFeature1"),
                  t("landing.planBusinessFeature2"),
                  t("landing.planBusinessFeature3"),
                ].map((feature) => (
                  <li key={feature} className="flex items-start gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-[var(--hb-success)]" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
              <Button asChild variant="outline" className="mt-4 w-full">
                <a
                  href={`mailto:info@honingbee.com?subject=${encodeURIComponent(t("plan.contactSubject"))}`}
                >
                  {t("landing.planBusinessCta")}
                </a>
              </Button>
            </article>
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

        <section className="landing-section" id="ai-assistants">
          <div className="landing-agent-card">
            <div>
              <h2>{t("landing.agentsTitle")}</h2>
              <p>{t("landing.agentsDesc")}</p>
            </div>
            <div className="landing-agent-actions">
              <Button asChild>
                <AppLink href="/agents">{t("landing.agentsCta")}</AppLink>
              </Button>
              <Button asChild variant="outline">
                <a href="/llms.txt">{t("landing.agentsLlms")}</a>
              </Button>
            </div>
          </div>
        </section>

        <section className="landing-bottom-cta">
          <div>
            <h2>{t("landing.bottomTitle")}</h2>
            <p>{t("landing.bottomDesc")}</p>
          </div>
          <Button asChild>
            <AppLink href={actionHref}>
              <Check className="size-4" />
              {signedIn ? t("landing.openDashboard") : t("landing.bottomCta")}
            </AppLink>
          </Button>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
