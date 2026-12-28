import { Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";

export function LanguageSwitcher() {
  const { locale, setLocale, t } = useI18n();
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-label={t("app.language")}
      title={t("app.language")}
      onClick={() => setLocale(locale === "en" ? "nl" : "en")}
    >
      <Languages />
      {locale.toUpperCase()}
    </Button>
  );
}
