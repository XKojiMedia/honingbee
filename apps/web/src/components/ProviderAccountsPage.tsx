import { useEffect, useState, type FormEvent } from "react";
import {
  api,
  ApiError,
  type ProviderAccount,
  type ProviderAccountStatus,
} from "../api";
import { errorMessage, ErrorBanner, LoadingBlock, StatusBadge } from "./Common";

const STATUSES: ProviderAccountStatus[] = ["active", "disabled", "maintenance", "unavailable"];

export function ProviderAccountsPage() {
  const [accounts, setAccounts] = useState<ProviderAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const [externalId, setExternalId] = useState("");
  const [name, setName] = useState("");
  const [capacityLimit, setCapacityLimit] = useState("3750");
  const [roleArn, setRoleArn] = useState("");
  const [assumeExternalId, setAssumeExternalId] = useState("");
  const [region, setRegion] = useState("us-east-1");

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setAccounts(await api.listProviderAccounts());
      setForbidden(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setForbidden(true);
        setError(null);
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function register(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy("register");
    try {
      const capacity = Number(capacityLimit);
      const account = await api.registerProviderAccount({
        providerCode: "aws",
        externalId: externalId.trim(),
        name: name.trim() || null,
        capacityLimit: capacity,
        metadata: {
          roleArn: roleArn.trim() || undefined,
          externalId: assumeExternalId.trim() || undefined,
          region: region.trim() || undefined,
        },
      });
      setAccounts((current) => [...current, account]);
      setExternalId("");
      setName("");
      setRoleArn("");
      setAssumeExternalId("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function setStatus(account: ProviderAccount, status: ProviderAccountStatus) {
    setError(null);
    setBusy(`status-${account.id}`);
    try {
      const updated = await api.updateProviderAccount(account.id, { status });
      setAccounts((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  if (forbidden) {
    return (
      <section className="card empty-card">
        <h2>Platform administration required</h2>
        <p className="muted">
          This section is only available to users listed in <code>PLATFORM_ADMIN_USER_IDS</code>.
        </p>
      </section>
    );
  }

  return (
    <div className="page-grid">
      <div className="column">
        <section className="card">
          <h2>Register AWS provider account</h2>
          <p className="muted">
            One record per platform-owned honeytoken AWS account. The platform assumes its
            provisioning role to create IAM users/access keys.
          </p>
          <form className="stack" onSubmit={(event) => void register(event)}>
            <label className="field">
              <span>AWS account ID</span>
              <input
                required
                pattern="[0-9]{12}"
                value={externalId}
                onChange={(event) => setExternalId(event.target.value)}
                placeholder="123456789012"
              />
            </label>
            <label className="field">
              <span>Display name</span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Honeytoken account 1"
              />
            </label>
            <label className="field">
              <span>Capacity limit (IAM users)</span>
              <input
                required
                type="number"
                min={1}
                max={5000}
                value={capacityLimit}
                onChange={(event) => setCapacityLimit(event.target.value)}
              />
            </label>
            <label className="field">
              <span>Assume role ARN</span>
              <input
                value={roleArn}
                onChange={(event) => setRoleArn(event.target.value)}
                placeholder="arn:aws:iam::123456789012:role/HoneytokenProvisioningRole"
              />
            </label>
            <label className="field">
              <span>Assume role External ID</span>
              <input
                value={assumeExternalId}
                onChange={(event) => setAssumeExternalId(event.target.value)}
                placeholder="Per-account external ID"
              />
            </label>
            <label className="field">
              <span>Region</span>
              <input value={region} onChange={(event) => setRegion(event.target.value)} />
            </label>
            <button className="button button-primary" type="submit" disabled={busy !== null}>
              {busy === "register" ? "Registering…" : "Register account"}
            </button>
          </form>
        </section>
      </div>

      <div className="column">
        <section className="card">
          <div className="card-header">
            <h2>Provider accounts</h2>
            <span className="muted">{accounts.length}</span>
          </div>
          <ErrorBanner message={error} onDismiss={() => setError(null)} />
          {loading ? (
            <LoadingBlock />
          ) : accounts.length === 0 ? (
            <p className="muted">No provider accounts registered yet.</p>
          ) : (
            <div className="item-list">
              {accounts.map((account) => {
                const pct =
                  account.capacity_limit > 0
                    ? Math.min(100, (account.allocated_count / account.capacity_limit) * 100)
                    : 0;
                const metadata = account.metadata ?? {};
                return (
                  <div className="account-card" key={account.id}>
                    <div className="card-header">
                      <div>
                        <strong>{account.name || account.external_id}</strong>
                        <div className="muted small">
                          {account.provider_code} · account {account.external_id}
                        </div>
                      </div>
                      <StatusBadge status={account.status} />
                    </div>
                    <div className="capacity-row">
                      <span>
                        {account.allocated_count} / {account.capacity_limit} allocated
                      </span>
                      <div className="progress">
                        <div className="progress-bar" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <dl className="meta-grid compact">
                      <div>
                        <dt>Role ARN</dt>
                        <dd className="break">{String(metadata.roleArn ?? "—")}</dd>
                      </div>
                      <div>
                        <dt>Region</dt>
                        <dd>{String(metadata.region ?? "—")}</dd>
                      </div>
                      <div>
                        <dt>External ID</dt>
                        <dd>
                          <code>
                            {typeof metadata.externalId === "string" && metadata.externalId.length > 0
                              ? `${metadata.externalId.slice(0, 6)}…`
                              : "—"}
                          </code>
                        </dd>
                      </div>
                    </dl>
                    <div className="button-row">
                      <label className="inline-field">
                        <span>Status</span>
                        <select
                          value={account.status}
                          disabled={busy !== null}
                          onChange={(event) =>
                            void setStatus(account, event.target.value as ProviderAccountStatus)
                          }
                        >
                          {STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
