import type { ReactNode } from "react";
import { AuthProvider } from "@/components/auth/auth-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { organizationPlugin } from "@/lib/auth/organization-plugin";
import { authClient } from "@/lib/auth-client";
import { AppLink, navigate } from "@/lib/navigation";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider>
      <AuthProvider
        authClient={authClient}
        redirectTo="/"
        navigate={({ to, replace }) => navigate(to, { replace })}
        Link={AppLink}
        localization={{
          auth: {
            signIn: "Sign in",
            signUp: "Sign up",
            signOut: "Sign out",
            forgotPassword: "Forgot password",
            forgotPasswordLink: "Forgot password?",
            verifyEmail: "Verify email",
            resetPassword: "Reset password",
            needToCreateAnAccount: "New to Honingbee?",
            alreadyHaveAnAccount: "Already have an account?",
            or: "or",
          },
        }}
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
  );
}
