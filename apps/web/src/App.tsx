import { useEffect, useRef, useState } from "react";
import { viewPaths } from "@better-auth-ui/core";
import { useSession } from "@better-auth-ui/react";
import {
  useActiveOrganization,
  useListOrganizations,
  useSetActiveOrganization,
} from "@better-auth-ui/react/plugins/organization";
import {
  Activity,
  BellRing,
  Building2,
  ClipboardCheck,
  CreditCard,
  KeyRound,
  Menu,
  Shield,
  ShieldAlert,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, type OrganizationPlan } from "./api";
import { AgentsPage } from "./components/AgentsPage";
import { Auth } from "./components/auth/auth";
import { Organization } from "./components/auth/organization/organization";
import { OrganizationSwitcher } from "./components/auth/organization/organization-switcher";
import { CreateOrganizationDialog } from "./components/auth/organization/create-organization-dialog";
import { Settings } from "./components/auth/settings/settings";
import { UserButton } from "./components/auth/user/user-button";
import { EventsPanel } from "./components/EventsPanel";
import { ChecklistPanel } from "./components/ChecklistPanel";
import { errorMessage, ErrorBanner, LoadingBlock } from "./components/Common";
import { HoneytokensPage } from "./components/HoneytokensPage";
import { InvestigationsPanel } from "./components/InvestigationsPanel";
import { LandingPage } from "./components/LandingPage";
import { LanguageSwitcher } from "./components/LanguageSwitcher";
import { LegalPage } from "./components/LegalPage";
import { NotificationsPanel } from "./components/NotificationsPanel";
import { OrganizationsPlansPanel } from "./components/OrganizationsPlansPanel";
import { PlanPanel } from "./components/PlanPanel";
import { ProviderAccountsPage } from "./components/ProviderAccountsPage";
import { useI18n } from "./i18n";
import type { LegalPageId } from "./legalContent";
import { authClient } from "./lib/auth-client";
import { AppLink, navigate, usePathname } from "./lib/navigation";

type WorkspaceTab =
  | "honeytokens"
  | "events"
  | "investigations"
  | "notifications"
  | "checklist"
  | "plan";

type Route =
  | { kind: "landing" }
  | { kind: "legal"; page: LegalPageId }
  | { kind: "agents" }
  | { kind: "workspace"; tab: WorkspaceTab }
  | { kind: "admin" }
  | { kind: "auth"; segment: string }
  | { kind: "settings"; segment: string }
  | { kind: "organization"; segment: string }
  | { kind: "notFound" };

type SignedInRoute = Exclude<
  Route,
  { kind: "landing" } | { kind: "legal" } | { kind: "agents" }
>;

const AUTH_SEGMENTS = new Set([...Object.values(viewPaths.auth), "accept-invitation"]);
const SETTINGS_SEGMENTS = new Set([...Object.values(viewPaths.settings), "organizations"]);
const ORGANIZATION_SEGMENTS = new Set(["settings", "people"]);
const WORKSPACE_TAB_PATHS: Record<WorkspaceTab, string> = {
  honeytokens: "/dashboard",
  events: "/dashboard/activity",
  investigations: "/dashboard/investigations",
  notifications: "/dashboard/notifications",
  checklist: "/dashboard/checklist",
  plan: "/dashboard/plan",
};
const WORKSPACE_SEGMENT_TABS = new Map<string, WorkspaceTab>([
  ["activity", "events"],
  ["investigations", "investigations"],
  ["notifications", "notifications"],
  ["checklist", "checklist"],
  ["plan", "plan"],
]);

function parseRoute(pathname: string): Route {
  const segments = pathname
    .split("/")
    .filter(Boolean)
    .map((segment) => decodeURIComponent(segment));
  if (segments.length === 0) return { kind: "landing" };
  if (segments[0] === "dashboard") {
    if (segments.length === 1) return { kind: "workspace", tab: "honeytokens" };
    if (segments.length === 2) {
      const tab = WORKSPACE_SEGMENT_TABS.get(segments[1]!);
      if (tab) return { kind: "workspace", tab };
    }
    return { kind: "notFound" };
  }
  if (segments.length === 1 && (segments[0] === "privacy" || segments[0] === "terms")) {
    return { kind: "legal", page: segments[0] };
  }
  if (segments.length === 1 && segments[0] === "agents") return { kind: "agents" };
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
  const { t } = useI18n();
  return (
    <div className="auth-page">
      <LanguageSwitcher />
      <div className="auth-brand">
        <img src="/brand/logo-horizontal.svg" alt="Honingbee" className="brand-logo-auth" />
        <p className="muted">{t("app.tagline")}</p>
      </div>
      <Auth path={segment} />
    </div>
  );
}

function NotFound() {
  const { t } = useI18n();
  return (
    <section className="card empty-card">
      <h2>{t("app.notFoundTitle")}</h2>
      <p className="muted">{t("app.notFoundDesc")}</p>
    </section>
  );
}

function WorkspaceSkeleton() {
  const { t } = useI18n();
  return (
    <div className="page-grid" aria-label={t("app.loadingWorkspace")}>
      <div className="column">
        <div className="card flex flex-col gap-4">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-4 w-64" />
          <div className="flex flex-col gap-3">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
          <Skeleton className="h-9 w-full" />
        </div>
        <div className="card flex flex-col gap-3">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      </div>
      <div className="column">
        <div className="card flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col gap-2">
              <Skeleton className="h-6 w-44" />
              <Skeleton className="h-4 w-56" />
            </div>
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="flex flex-col gap-1.5">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-4 w-24" />
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-8 w-24" />
          </div>
        </div>
      </div>
    </div>
  );
}

function Topbar({
  admin = false,
  pathname,
  isPlatformAdmin,
  showOrganization = false,
  showTopnav = true,
  showOrganizationSwitcher = true,
  onOpenMenu,
}: {
  admin?: boolean;
  pathname: string;
  isPlatformAdmin: boolean;
  showOrganization?: boolean;
  showTopnav?: boolean;
  showOrganizationSwitcher?: boolean;
  onOpenMenu?: () => void;
}) {
  const { t } = useI18n();
  const homeHref = admin ? "/admin" : "/dashboard";
  const adminLinks = isPlatformAdmin
    ? [
        {
          label: t("app.nav.admin"),
          href: "/admin",
          icon: <Shield className="size-4" />,
        },
      ]
    : undefined;

  return (
    <header className={`topbar${showTopnav ? "" : " topbar-compact"}`}>
      <div className="topbar-left">
        {onOpenMenu && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="workspace-menu-button"
            aria-label={t("app.nav.menu")}
            onClick={onOpenMenu}
          >
            <Menu />
          </Button>
        )}
        <AppLink href={homeHref} className="brand" aria-label="Honingbee home">
          <img src="/brand/logo-horizontal.svg" alt="Honingbee" className="brand-logo" />
          <img src="/brand/mark.svg" alt="" className="brand-mark" />
        </AppLink>
        {admin ? (
          isPlatformAdmin ? (
            <span className="muted small">{t("app.nav.admin")}</span>
          ) : null
        ) : showOrganizationSwitcher ? (
          <OrganizationSwitcher
            align="start"
            sideOffset={8}
            hidePersonal
            className="h-9 gap-2 rounded-lg px-2.5"
          />
        ) : null}
      </div>
      <div className="topbar-right">
        {admin ? (
          <Button variant="ghost" size="sm" asChild>
            <AppLink href="/dashboard">{t("app.nav.workspace")}</AppLink>
          </Button>
        ) : showTopnav ? (
          <nav className="topnav" aria-label="Primary">
            <AppLink
              href="/dashboard"
              className={`topnav-link ${pathname === "/dashboard" ? "active" : ""}`}
              aria-current={pathname === "/dashboard" ? "page" : undefined}
            >
              {t("app.nav.workspace")}
            </AppLink>
            <AppLink
              href="/settings/account"
              className={`topnav-link ${pathname.startsWith("/settings") ? "active" : ""}`}
              aria-current={pathname.startsWith("/settings") ? "page" : undefined}
            >
              {t("app.nav.settings")}
            </AppLink>
            {showOrganization && (
              <AppLink
                href="/organization/people"
                className={`topnav-link ${pathname.startsWith("/organization") ? "active" : ""}`}
                aria-current={pathname.startsWith("/organization") ? "page" : undefined}
              >
                {t("app.nav.people")}
              </AppLink>
            )}
          </nav>
        ) : null}
        <LanguageSwitcher />
        <UserButton
          size="icon"
          align="end"
          className="size-9 rounded-lg"
          links={adminLinks}
        />
      </div>
    </header>
  );
}

function SignedOutApp({ route, pathname }: { route: SignedInRoute; pathname: string }) {
  const { t } = useI18n();
  useEffect(() => {
    if (route.kind === "auth" && route.segment !== "accept-invitation") return;
    // Guard against StrictMode's double effect after the first redirect updates
    // window.location before the route state re-renders.
    if (window.location.pathname === "/auth/sign-in") return;
    const target = `${pathname}${window.location.search}`;
    navigate(`/auth/sign-in?redirectTo=${encodeURIComponent(target)}`, { replace: true });
  }, [route, pathname]);

  if (route.kind !== "auth") {
    return (
      <div className="auth-page">
        <LoadingBlock label={t("app.redirecting")} />
      </div>
    );
  }

  return <AuthPage segment={route.segment} />;
}

function WorkspaceOrganizationPanel() {
  const { t } = useI18n();
  return (
    <div className="sidebar-panel">
      <span className="sidebar-label">{t("app.nav.organization")}</span>
      <OrganizationSwitcher
        align="start"
        sideOffset={8}
        hidePersonal
        className="workspace-org-switcher"
      />
    </div>
  );
}

function WorkspaceNavigation({
  onNavigate,
  investigationsLocked = false,
}: {
  onNavigate?: () => void;
  investigationsLocked?: boolean;
}) {
  const { t } = useI18n();
  return (
    <>
      <div className="sidebar-panel">
        <span className="sidebar-label">{t("app.nav.workspace")}</span>
        <TabsList className="workspace-tablist" aria-label={t("app.nav.workspace")}>
          <TabsTrigger value="honeytokens">
            <KeyRound />
            {t("app.tab.decoys")}
          </TabsTrigger>
          <TabsTrigger value="events">
            <Activity />
            {t("app.tab.activity")}
          </TabsTrigger>
          {investigationsLocked ? (
            <AppLink
              href="/dashboard/plan"
              className="workspace-upgrade-link"
              onClick={onNavigate}
            >
              <ShieldAlert />
              {t("app.tab.investigations")}
              <Badge
                variant="secondary"
                className="ml-auto border-transparent bg-[var(--hb-wax)] px-1.5 py-0 text-[10px] font-semibold text-[var(--hb-link)]"
              >
                {t("plan.essential.name")}
              </Badge>
            </AppLink>
          ) : (
            <TabsTrigger value="investigations">
              <ShieldAlert />
              {t("app.tab.investigations")}
            </TabsTrigger>
          )}
          <TabsTrigger value="notifications">
            <BellRing />
            {t("app.tab.notifications")}
          </TabsTrigger>
          <TabsTrigger value="checklist">
            <ClipboardCheck />
            {t("app.tab.checklist")}
          </TabsTrigger>
          <TabsTrigger value="plan">
            <CreditCard />
            {t("app.tab.plan")}
          </TabsTrigger>
        </TabsList>
      </div>
      <div className="sidebar-panel">
        <span className="sidebar-label">{t("app.nav.manage")}</span>
        <nav className="sidebar-links" aria-label={t("app.nav.manage")}>
          <AppLink
            href="/organization/people"
            className="sidebar-link"
            onClick={onNavigate}
          >
            <Users />
            {t("app.nav.people")}
          </AppLink>
          <AppLink
            href="/settings/organizations"
            className="sidebar-link"
            onClick={onNavigate}
          >
            <Building2 />
            {t("app.organizations")}
          </AppLink>
          <AppLink href="/settings/account" className="sidebar-link" onClick={onNavigate}>
            <SlidersHorizontal />
            {t("app.nav.settings")}
          </AppLink>
        </nav>
      </div>
    </>
  );
}

function SignedInApp({ route, pathname }: { route: SignedInRoute; pathname: string }) {
  const { t } = useI18n();
  const { data: session } = useSession(authClient);
  const { data: organizations, isPending: organizationsPending } =
    useListOrganizations(authClient);
  const { data: activeOrganization } = useActiveOrganization(authClient);
  const { mutate: setActiveOrganization } = useSetActiveOrganization(authClient);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  const [adminLoading, setAdminLoading] = useState(true);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [workspacePlan, setWorkspacePlan] = useState<OrganizationPlan | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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
      navigate("/dashboard", { replace: true });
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
  const investigationsLocked = workspacePlan?.features.investigations === false;
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [activeOrg?.id]);
  useEffect(() => {
    if (!activeOrg?.id) {
      setWorkspacePlan(null);
      return;
    }
    let cancelled = false;
    api
      .getPlan(activeOrg.id)
      .then((next) => {
        if (!cancelled) setWorkspacePlan(next);
      })
      .catch(() => {
        if (!cancelled) setWorkspacePlan(null);
      });
    return () => {
      cancelled = true;
    };
  }, [activeOrg?.id]);

  if (route.kind === "auth") {
    if (route.segment === "accept-invitation" || route.segment === "sign-out") {
      return <AuthPage segment={route.segment} />;
    }
    return (
      <div className="auth-page">
        <LoadingBlock label={t("app.redirecting")} />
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
                <h1>{t("admin.accountsTitle")}</h1>
              </div>
              <ProviderAccountsPage />
              <div className="mt-6">
                <OrganizationsPlansPanel />
              </div>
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
    <Tabs
      value={route.tab}
      onValueChange={(value) => {
        const path = WORKSPACE_TAB_PATHS[value as WorkspaceTab];
        if (path) navigate(path);
        setMobileMenuOpen(false);
      }}
      orientation="vertical"
      className="workspace-tabs-root"
    >
      <div className="app-shell">
        <Topbar
          pathname={pathname}
          isPlatformAdmin={isPlatformAdmin}
          showOrganization={!!activeOrg}
          showTopnav={false}
          showOrganizationSwitcher={false}
          onOpenMenu={activeOrg ? () => setMobileMenuOpen(true) : undefined}
        />
        <div className="app-body">
          {activeOrg && (
            <aside className="workspace-sidebar">
              <WorkspaceOrganizationPanel />
              <WorkspaceNavigation investigationsLocked={investigationsLocked} />
            </aside>
          )}
          {activeOrg && (
            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetContent side="left" className="workspace-sheet gap-0 p-0">
                <SheetHeader className="workspace-sheet-header">
                  <SheetTitle>{t("app.nav.menu")}</SheetTitle>
                  <SheetDescription>{t("app.nav.menuDesc")}</SheetDescription>
                </SheetHeader>
                <div className="workspace-sheet-nav">
                  <WorkspaceOrganizationPanel />
                  <WorkspaceNavigation
                    onNavigate={() => setMobileMenuOpen(false)}
                    investigationsLocked={investigationsLocked}
                  />
                </div>
              </SheetContent>
            </Sheet>
          )}
          <main className="content workspace-content">
            <ErrorBanner message={workspaceError} onDismiss={() => setWorkspaceError(null)} />
            {organizationsPending ? (
              <WorkspaceSkeleton />
            ) : activeOrg ? (
              <>
                <div className="org-heading">
                  <div>
                    <h1>{activeOrg.name}</h1>
                    <span className="muted small">
                      {t("app.signedInAs", { email: session?.user.email ?? "" })}
                    </span>
                  </div>
                </div>
                <TabsContent value="honeytokens" className="mt-0">
                  <HoneytokensPage key={activeOrg.id} organizationId={activeOrg.id} />
                </TabsContent>
                <TabsContent value="events" className="mt-0">
                  <EventsPanel key={`events-${activeOrg.id}`} organizationId={activeOrg.id} />
                </TabsContent>
                <TabsContent value="investigations" className="mt-0">
                  <InvestigationsPanel
                    key={`investigations-${activeOrg.id}`}
                    organizationId={activeOrg.id}
                  />
                </TabsContent>
                <TabsContent value="notifications" className="mt-0">
                  <NotificationsPanel
                    key={`notifications-${activeOrg.id}`}
                    organizationId={activeOrg.id}
                  />
                </TabsContent>
                <TabsContent value="checklist" className="mt-0">
                  <ChecklistPanel
                    key={`checklist-${activeOrg.id}`}
                    organizationId={activeOrg.id}
                  />
                </TabsContent>
                <TabsContent value="plan" className="mt-0">
                  <PlanPanel key={`plan-${activeOrg.id}`} organizationId={activeOrg.id} />
                </TabsContent>
              </>
            ) : (
              <>
                <div className="card narrow-card">
                  <h2>{t("app.createOrgTitle")}</h2>
                  <p className="muted">{t("app.createOrgDesc")}</p>
                  <Button type="button" onClick={() => setShowCreateOrg(true)}>
                    {t("app.createOrg")}
                  </Button>
                </div>
                <CreateOrganizationDialog open={showCreateOrg} onOpenChange={setShowCreateOrg} />
              </>
            )}
          </main>
        </div>
      </div>
    </Tabs>
  );
}

function AuthenticatedApp({
  route,
  pathname,
}: {
  route: SignedInRoute;
  pathname: string;
}) {
  const { t } = useI18n();
  const { data: session, isPending } = useSession(authClient);

  if (isPending) {
    return (
      <div className="auth-page">
        <div className="auth-brand">
          <img src="/brand/logo-horizontal.svg" alt="Honingbee" className="brand-logo-auth" />
          <p className="muted">{t("app.loadingWorkspace")}</p>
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

export function App() {
  const pathname = usePathname();
  const route = parseRoute(pathname);

  if (route.kind === "landing") {
    return <LandingPage />;
  }
  if (route.kind === "legal") {
    return <LegalPage page={route.page} />;
  }
  if (route.kind === "agents") {
    return <AgentsPage />;
  }

  return <AuthenticatedApp route={route} pathname={pathname} />;
}
