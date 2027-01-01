import { AppLink } from "../lib/navigation";
import { useSignedIn } from "../lib/use-signed-in";
import { useI18n } from "../i18n";

export function PublicFooter() {
  const { t } = useI18n();
  const signedIn = useSignedIn();
  return (
    <footer className="landing-footer">
      <span>{t("landing.footer")}</span>
      <div className="landing-footer-links">
        <AppLink href="/privacy">{t("landing.footerPrivacy")}</AppLink>
        <AppLink href="/terms">{t("landing.footerTerms")}</AppLink>
        <AppLink href="/agents">{t("landing.footerAgents")}</AppLink>
        <a href="mailto:info@honingbee.com">{t("landing.footerContact")}</a>
        <AppLink href={signedIn ? "/dashboard" : "/auth/sign-in"}>
          {signedIn ? t("landing.openDashboard") : t("landing.nav.signIn")}
        </AppLink>
      </div>
    </footer>
  );
}
