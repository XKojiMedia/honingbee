import { useEffect, useState, type FormEvent } from "react";
import { api, type AuthSession, type Organization } from "./api";
import { AuthScreen } from "./components/AuthScreen";
import { errorMessage, ErrorBanner, LoadingBlock } from "./components/Common";
import { HoneytokensPage } from "./components/HoneytokensPage";
import { ProviderAccountsPage } from "./components/ProviderAccountsPage";

type Tab = "honeytokens" | "provider-accounts";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function OrganizationForm({
  onCreated,
  onCancel,
}: {
  onCreated: (organization: Organization) => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const organization = await api.createOrganization({
        name: name.trim(),
        slug: (slug.trim() || slugify(name)),
      });
      setName("");
      setSlug("");
      onCreated(organization);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack" onSubmit={(event) => void submit(event)}>
      <ErrorBanner message={error} onDismiss={() => setError(null)} />
      <label className="field">
        <span>Organization name</span>
        <input
          required
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (!slug) setSlug(slugify(event.target.value));
          }}
          placeholder="Acme Inc"
        />
      </label>
      <label className="field">
        <span>Slug</span>
        <input
          required
          value={slug}
          onChange={(event) => setSlug(event.target.value)}
          placeholder="acme-inc"
        />
      </label>
      <div className="button-row">
        <button className="button button-primary" type="submit" disabled={busy}>
          {busy ? "Creating…" : "Create organization"}
        </button>
        {onCancel && (
          <button className="button button-ghost" type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

export function App() {
  const [session, setSession] = useState<AuthSession | null | undefined>(undefined);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [activeOrgId, setActiveOrgId] = useState<string | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("honeytokens");
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  const [showNewOrg, setShowNewOrg] = useState(false);
  const [switchingOrg, setSwitchingOrg] = useState(false);

  async function loadWorkspace(nextSession: AuthSession) {
    setLoadingWorkspace(true);
    setWorkspaceError(null);
    try {
      const orgs = await api.listOrganizations();
      setOrganizations(orgs);
      const active = nextSession.session.activeOrganizationId ?? null;
      if (active && orgs.some((org) => org.id === active)) {
        setActiveOrgId(active);
      } else if (orgs.length > 0) {
        await api.setActiveOrganization(orgs[0]!.id);
        setActiveOrgId(orgs[0]!.id);
      } else {
        setActiveOrgId(null);
      }
    } catch (err) {
      setWorkspaceError(errorMessage(err));
    } finally {
      setLoadingWorkspace(false);
    }
  }

  async function refreshSession() {
    setLoadingWorkspace(true);
    try {
      const next = await api.getSession();
      setSession(next);
      if (next) {
        const me = await api.getMe();
        setIsPlatformAdmin(me.isPlatformAdmin);
        if (!me.isPlatformAdmin) setTab("honeytokens");
        await loadWorkspace(next);
      } else {
        setIsPlatformAdmin(false);
        setOrganizations([]);
        setActiveOrgId(null);
      }
    } catch (err) {
      setSession(null);
      setWorkspaceError(errorMessage(err));
    } finally {
      setLoadingWorkspace(false);
    }
  }

  useEffect(() => {
    void refreshSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function signOut() {
    try {
      await api.signOut();
    } finally {
      setSession(null);
      setIsPlatformAdmin(false);
      setOrganizations([]);
      setActiveOrgId(null);
      setWorkspaceError(null);
      setTab("honeytokens");
    }
  }

  async function switchOrganization(id: string) {
    if (id === activeOrgId) return;
    setSwitchingOrg(true);
    setWorkspaceError(null);
    try {
      await api.setActiveOrganization(id);
      setActiveOrgId(id);
    } catch (err) {
      setWorkspaceError(errorMessage(err));
    } finally {
      setSwitchingOrg(false);
    }
  }

  if (session === undefined) {
    return (
      <div className="auth-page">
        <LoadingBlock label="Loading Honingbee…" />
      </div>
    );
  }

  if (session === null) {
    return <AuthScreen onAuthenticated={refreshSession} />;
  }

  const activeOrg = organizations.find((org) => org.id === activeOrgId) ?? null;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-left">
          <div className="brand">
            <span className="brand-mark small">H</span>
            <span>Honingbee</span>
          </div>
          {organizations.length > 0 && (
            <label className="org-switcher">
              <span>Organization</span>
              <select
                value={activeOrgId ?? ""}
                disabled={switchingOrg}
                onChange={(event) => void switchOrganization(event.target.value)}
              >
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            type="button"
            className="button button-small button-ghost"
            onClick={() => setShowNewOrg((value) => !value)}
          >
            {showNewOrg ? "Close" : "New organization"}
          </button>
        </div>
        <div className="topbar-right">
          <span className="user-chip" title={`User ID: ${session.user.id}`}>
            <strong>{session.user.name}</strong>
            <span className="muted">{session.user.email}</span>
            <span className="muted small">ID: {session.user.id}</span>
          </span>
          <button type="button" className="button button-small" onClick={() => void signOut()}>
            Sign out
          </button>
        </div>
      </header>

      <main className="content">
        <ErrorBanner message={workspaceError} onDismiss={() => setWorkspaceError(null)} />

        {showNewOrg && (
          <section className="card narrow-card">
            <h2>Create organization</h2>
            <OrganizationForm
              onCreated={(organization) => {
                setOrganizations((current) => [...current, organization]);
                setActiveOrgId(organization.id);
                setShowNewOrg(false);
              }}
              onCancel={() => setShowNewOrg(false)}
            />
          </section>
        )}

        <div className="tabs">
          <button
            type="button"
            className={tab === "honeytokens" ? "active" : ""}
            onClick={() => setTab("honeytokens")}
          >
            Honeytokens
          </button>
          {isPlatformAdmin && (
            <button
              type="button"
              className={tab === "provider-accounts" ? "active" : ""}
              onClick={() => setTab("provider-accounts")}
            >
              Provider accounts
            </button>
          )}
        </div>

        {loadingWorkspace ? (
          <LoadingBlock />
        ) : tab === "honeytokens" ? (
          activeOrgId ? (
            <>
              <div className="org-heading">
                <h1>{activeOrg?.name ?? "Organization"}</h1>
                <span className="muted">Signed in as {session.user.email}</span>
              </div>
              <HoneytokensPage key={activeOrgId} organizationId={activeOrgId} />
            </>
          ) : (
            <section className="card narrow-card">
              <h2>Create your first organization</h2>
              <p className="muted">
                Honeytokens and credentials belong to an organization; create one to get started.
              </p>
              <OrganizationForm
                onCreated={(organization) => {
                  setOrganizations((current) => [...current, organization]);
                  setActiveOrgId(organization.id);
                }}
              />
            </section>
          )
        ) : (
          <ProviderAccountsPage />
        )}
      </main>
    </div>
  );
}
