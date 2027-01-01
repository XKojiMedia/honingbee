import type { ReactNode } from "react";
import { AuthProvider } from "@/components/auth/auth-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { authLocalizationOverrides, dutchAuthLocale } from "@/i18n/auth-locale";
import { I18nProvider, useI18n } from "@/i18n";
import { organizationPlugin } from "@/lib/auth/organization-plugin";
import { authClient } from "@/lib/auth-client";
import { AppLink, navigate } from "@/lib/navigation";

function ConfiguredAuthProvider({ children }: { children: ReactNode }) {
  const { locale } = useI18n();
  return (
    <AuthProvider
      authClient={authClient}
      baseURL={typeof window !== "undefined" ? window.location.origin : ""}
      redirectTo="/dashboard"
      navigate={({ to, replace }) => navigate(to, { replace })}
      Link={AppLink}
      locale={locale === "nl" ? dutchAuthLocale : undefined}
      localization={{
        auth: authLocalizationOverrides[locale],
      }}
      socialProviders={["google"]}
      emailAndPassword={{
        enabled: false,
        forgotPassword: false,
        requireEmailVerification: false,
        rememberMe: false,
        strengthMeter: false,
      }}
      plugins={[
          organizationPlugin({
            hideSlug: true,
            allowMultipleRoles: false,
            logo: { enabled: false },
          }),
        ]}
      >
        {children}
        <Toaster />
      </AuthProvider>
  );
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider>
      <I18nProvider>
        <ConfiguredAuthProvider>{children}</ConfiguredAuthProvider>
      </I18nProvider>
    </TooltipProvider>
  );
}
