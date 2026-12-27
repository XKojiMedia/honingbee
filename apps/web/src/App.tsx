import { useEffect, useRef, useState } from "react";
import { viewPaths } from "@better-auth-ui/core";
import { useSession } from "@better-auth-ui/react";
import {
  useActiveOrganization,
  useListOrganizations,
  useSetActiveOrganization,
} from "@better-auth-ui/react/plugins/organization";
import { Shield } from "lucide-react";
import { api } from "./api";
import { Auth } from "./components/auth/auth";
import { Organization } from "./components/auth/organization/organization";
import { OrganizationSwitcher } from "./components/auth/organization/organization-switcher";
import { CreateOrganizationDialog } from "./components/auth/organization/create-organization-dialog";
import { Settings } from "./components/auth/settings/settings";
import { UserButton } from "./components/auth/user/user-button";
import { EventsPanel } from "./components/EventsPanel";
import { errorMessage, ErrorBanner, LoadingBlock } from "./components/Common";
import { HoneytokensPage } from "./components/HoneytokensPage";
import { ProviderAccountsPage } from "./components/ProviderAccountsPage";
import { authClient } from "./lib/auth-client";
import { AppLink, navigate, usePathname } from "./lib/navigation";

type Route =
  | { kind: "workspace" }
  | { kind: "admin" }
  | { kind: "auth"; segment: string }
  | { kind: "settings"; segment: string }
  | { kind: "organization"; segment: string }
  | { kind: "notFound" };

const AUTH_SEGMENTS = new Set([...Object.values(viewPaths.auth), "accept-invitation"]);
const SETTINGS_SEGMENTS = new Set([...Object.values(viewPaths.settings), "organizations"]);
const ORGANIZATION_SEGMENTS = new Set(["settings", "people"]);

function parseRoute(pathname: string): Route {
  const segments = pathname
    .split("/")
    .filter(Boolean)
    .map((segment) => decodeURIComponent(segment));
  if (segments.length === 0) return { kind: "workspace" };
  if (segments[0] === "admin") return { kind: "admin" };
  if (segments[0] === "auth" && segments[1] && segments.length === 2) {
    return AUTH_SEGMENTS.has(segments[1]) ? { kind: "auth", segment: segments[1] } : { kind: "notFound" };
  }
  if (segments[0] === "settings" && segments[1] && segments.length === 2) {
    return SETTINGS_SEGMENTS.has(segments[1])
      ? { kind: "settings", segment: segments[1] }
      : { kind: "notFound" };
  }
  if (segments[0] === "organization" && segments[1] && segments.length === 2) {
    return ORGANIZATION_SEGMENTS.has(segments[1])
      ? { kind: "organization", segment: segments[1] }
      : { kind: "notFound" };
  }
  return { kind: "notFound" };
}

function AuthPage({ segment }: { segment: string }) {
  return (
    <div className="auth-page">
      <div className="auth-brand">
        <div className="brand-mark">H</div>
        <div>
          <h1>Honingbee</h1>
          <p className="muted">Honeytoken management platform</p>
        </div>
      </div>
      <Auth path={segment} />
    </div>
  );
}

function NotFound() {
  return (
    <section className="card empty-card">
      <h2>Page not found</h2>
      <p className="muted">The page you requested could not be found.</p>
    </section>
  );
}

function Topbar({
  admin = false,
  pathname,
  isPlatformAdmin,
  showOrganization = false,
}: {
  admin?: boolean;
  pathname: string;
  isPlatformAdmin: boolean;
  showOrganization?: boolean;
}) {
  const adminLinks = isPlatformAdmin
    ? [
        {
          label: "Platform admin",
          href: "/admin",
          icon: <Shield className="size-4" />,
        },
      ]
    : undefined;

  return (
    <header className="topbar">
      <div className="topbar-left">
        <AppLink href="/" className="brand">
          <span className="brand-mark small">H</span>
          <span>Honingbee</span>
        </AppLink>
        {admin ? (
          isPlatformAdmin ? (
            <span className="muted small">Platform administration</span>
          ) : null
        ) : (
          <OrganizationSwitcher align="start" />
        )}
      </div>
      <div className="topbar-right">
        {admin ? (
          <AppLink href="/" className="button button-small button-ghost">
            Workspace
          </AppLink>
        ) : (
          <nav className="topnav" aria-label="Primary">
            <AppLink
              href="/"
              className={`topnav-link ${pathname === "/" ? "active" : ""}`}
              aria-current={pathname === "/" ? "page" : undefined}
            >
              Workspace
            </AppLink>
            <AppLink
              href="/settings/account"
              className={`topnav-link ${pathname.startsWith("/settings") ? "active" : ""}`}
              aria-current={pathname.startsWith("/settings") ? "page" : undefined}
            >
              Settings
            </AppLink>
            {showOrganization && (
              <AppLink
                href="/organization/people"
                className={`topnav-link ${pathname.startsWith("/organization") ? "active" : ""}`}
                aria-current={pathname.startsWith("/organization") ? "page" : undefined}
              >
                People
              </AppLink>
            )}
          </nav>
        )}
        <UserButton size="icon" align="end" links={adminLinks} />
      </div>
    </header>
  );
}

function SignedOutApp({ route, pathname }: { route: Route; pathname: string }) {
  useEffect(() => {
    if (route.kind === "auth") return;
    const target = `${pathname}${window.location.search}`;
    navigate(
      target && target !== "/"
        ? `/auth/sign-in?redirectTo=${encodeURIComponent(target)}`
        : "/auth/sign-in",
      { replace: true },
    );
  }, [route.kind, pathname]);

  if (route.kind !== "auth") {
    return (
      <div className="auth-page">
        <LoadingBlock label="Redirecting…" />
      </div>
    );
  }

  return <AuthPage segment={route.segment} />;
}

function SignedInApp({ route, pathname }: { route: Route; pathname: string }) {
  const { data: session } = useSession(authClient);
  const { data: organizations, isPending: organizationsPending } =
    useListOrganizations(authClient);
  const { data: activeOrganization } = useActiveOrganization(authClient);
  const { mutate: setActiveOrganization } = useSetActiveOrganization(authClient);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  const [adminLoading, setAdminLoading] = useState(true);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [workspaceTab, setWorkspaceTab] = useState<"honeytokens" | "events">("honeytokens");
  const [showCreateOrg, setShowCreateOrg] = useState(false);
  const autoSelectedOrgRef = useRef<string | null>(null);

  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setAdminLoading(true);
    api
      .getMe()
      .then((me) => {
        if (!cancelled) setIsPlatformAdmin(me.isPlatformAdmin);
      })
      .catch((err) => {
        if (!cancelled) {
          setIsPlatformAdmin(false);
          setWorkspaceError(errorMessage(err));
        }
      })
      .finally(() => {
        if (!cancelled) setAdminLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    if (route.kind === "auth" && route.segment !== "accept-invitation" && route.segment !== "sign-out") {
      navigate("/", { replace: true });
    }
  }, [route]);

  useEffect(() => {
    if (activeOrganization || !organizations?.length) return;
    const first = organizations[0]!;
    if (autoSelectedOrgRef.current === first.id) return;
    autoSelectedOrgRef.current = first.id;
    setActiveOrganization({ organizationId: first.id });
  }, [activeOrganization, organizations, setActiveOrganization]);

  const activeOrg = activeOrganization ?? organizations?.[0] ?? null;
  useEffect(() => {
    setWorkspaceTab("honeytokens");
  }, [activeOrg?.id]);

  if (route.kind === "auth") {
    if (route.segment === "accept-invitation" || route.segment === "sign-out") {
      return <AuthPage segment={route.segment} />;
    }
    return (
      <div className="auth-page">
        <LoadingBlock label="Redirecting…" />
      </div>
    );
  }

  if (route.kind === "admin") {
    if (adminLoading) {
      return (
        <div className="auth-page">
          <LoadingBlock />
        </div>
      );
    }
    return (
      <div className="app-shell">
        <Topbar admin pathname={pathname} isPlatformAdmin={isPlatformAdmin} />
        <main className="content">
          <ErrorBanner message={workspaceError} onDismiss={() => setWorkspaceError(null)} />
          {isPlatformAdmin ? (
            <>
              <div className="org-heading">
                <h1>Provider accounts</h1>
              </div>
              <ProviderAccountsPage />
            </>
          ) : (
            <NotFound />
          )}
        </main>
      </div>
    );
  }

  if (route.kind === "settings") {
    return (
      <div className="app-shell">
        <Topbar pathname={pathname} isPlatformAdmin={isPlatformAdmin} showOrganization={!!activeOrg} />
        <main className="content">
          <div className="page-narrow">
            <Settings path={route.segment} />
          </div>
        </main>
      </div>
    );
  }

  if (route.kind === "organization") {
    return (
      <div className="app-shell">
        <Topbar pathname={pathname} isPlatformAdmin={isPlatformAdmin} showOrganization={!!activeOrg} />
        <main className="content">
          <div className="page-narrow">
            <Organization path={route.segment} />
          </div>
        </main>
      </div>
    );
  }

  if (route.kind === "notFound") {
    return (
      <div className="app-shell">
        <Topbar pathname={pathname} isPlatformAdmin={isPlatformAdmin} showOrganization={!!activeOrg} />
        <main className="content">
          <NotFound />
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <Topbar pathname={pathname} isPlatformAdmin={isPlatformAdmin} showOrganization={!!activeOrg} />
      <main className="content">
        <ErrorBanner message={workspaceError} onDismiss={() => setWorkspaceError(null)} />
        {organizationsPending ? (
          <LoadingBlock />
        ) : activeOrg ? (
          <>
            <div className="org-heading">
              <div>
                <h1>{activeOrg.name}</h1>
                <span className="muted small">Signed in as {session?.user.email}</span>
              </div>
              <div className="header-actions">
                <AppLink href="/settings/organizations" className="button button-small button-ghost">
                  Organizations
                </AppLink>
                <AppLink href="/organization/people" className="button button-small button-ghost">
                  Members &amp; invitations
                </AppLink>
              </div>
            </div>
            <div className="workspace-tabs tabs" role="tablist" aria-label="Organization workspace views">
              <button
                type="button"
                role="tab"
                aria-selected={workspaceTab === "honeytokens"}
                className={workspaceTab === "honeytokens" ? "active" : ""}
                onClick={() => setWorkspaceTab("honeytokens")}
              >
                Honeytokens
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={workspaceTab === "events"}
                className={workspaceTab === "events" ? "active" : ""}
                onClick={() => setWorkspaceTab("events")}
              >
                Detection events
              </button>
            </div>
            {workspaceTab === "honeytokens" ? (
              <HoneytokensPage key={activeOrg.id} organizationId={activeOrg.id} />
            ) : (
              <EventsPanel key={`events-${activeOrg.id}`} organizationId={activeOrg.id} />
            )}
          </>
        ) : (
          <>
            <section className="card narrow-card">
              <h2>Create your first organization</h2>
              <p className="muted">
                Honeytokens and credentials belong to an organization; create one to get started.
              </p>
              <button
                type="button"
                className="button button-primary"
                onClick={() => setShowCreateOrg(true)}
              >
                Create organization
              </button>
            </section>
            <CreateOrganizationDialog open={showCreateOrg} onOpenChange={setShowCreateOrg} />
          </>
        )}
      </main>
    </div>
  );
}

export function App() {
  const pathname = usePathname();
  const route = parseRoute(pathname);
  const { data: session, isPending } = useSession(authClient);

  if (isPending) {
    return (
      <div className="auth-page">
        <div className="auth-brand">
          <div className="brand-mark">H</div>
          <div>
            <h1>Honingbee</h1>
            <p className="muted">Loading your workspace…</p>
          </div>
        </div>
        <LoadingBlock />
      </div>
    );
  }

  if (!session) {
    return <SignedOutApp route={route} pathname={pathname} />;
  }

  return <SignedInApp route={route} pathname={pathname} />;
}
