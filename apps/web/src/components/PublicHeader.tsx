import { Button } from "@/components/ui/button";
import { AppLink } from "../lib/navigation";
import { useSignedIn } from "../lib/use-signed-in";
import { useI18n } from "../i18n";
import { LanguageSwitcher } from "./LanguageSwitcher";

export function PublicHeader() {
  const { t } = useI18n();
  const signedIn = useSignedIn();
  return (
    <header className="landing-header">
      <AppLink href="/" className="brand" aria-label="Honingbee home">
        <img src="/brand/logo-horizontal.svg" alt="Honingbee" className="brand-logo" />
      </AppLink>
      <div className="landing-header-actions">
        <LanguageSwitcher />
        <Button asChild variant="outline" size="sm">
          <AppLink href={signedIn ? "/dashboard" : "/auth/sign-in"}>
            {signedIn ? t("landing.openDashboard") : t("landing.nav.signIn")}
          </AppLink>
        </Button>
      </div>
    </header>
  );
}
