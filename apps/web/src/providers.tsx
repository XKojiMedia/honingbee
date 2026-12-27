import type { ReactNode } from "react";
import { ThemeProvider } from "next-themes";
import { AuthProvider } from "@/components/auth/auth-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { organizationPlugin } from "@/lib/auth/organization-plugin";
import { authClient } from "@/lib/auth-client";
import { AppLink, navigate } from "@/lib/navigation";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <TooltipProvider>
        <AuthProvider
          authClient={authClient}
          redirectTo="/"
          navigate={({ to, replace }) => navigate(to, { replace })}
          Link={AppLink}
          emailAndPassword={{
            enabled: true,
            forgotPassword: false,
            requireEmailVerification: false,
            rememberMe: true,
            strengthMeter: true,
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
      </TooltipProvider>
    </ThemeProvider>
  );
}
