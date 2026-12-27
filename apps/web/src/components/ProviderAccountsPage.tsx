import { useEffect, useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import {
  api,
  ApiError,
  type ProviderAccount,
  type ProviderAccountStatus,
} from "../api";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { errorMessage, ErrorBanner, StatusBadge } from "./Common";

const STATUSES: ProviderAccountStatus[] = ["active", "disabled", "maintenance", "unavailable"];
const STATUS_LABELS: Record<ProviderAccountStatus, string> = {
  active: "Active",
  disabled: "Disabled",
  maintenance: "Maintenance",
  unavailable: "Unavailable",
};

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
      <Card className="empty-card">
        <CardContent>
          <h2 className="text-lg font-semibold">This section is unavailable.</h2>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="page-grid">
      <div className="column">
        <Card>
          <CardHeader>
            <CardTitle role="heading" aria-level={2}>
              Add a cloud account
            </CardTitle>
            <CardDescription>
              Add one record for each cloud account that hosts decoys. Honingbee uses its
              provisioning role to manage decoy credentials.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="flex flex-col gap-4" onSubmit={(event) => void register(event)}>
              <div className="grid gap-1.5">
                <Label htmlFor="provider-account-id">AWS account ID</Label>
                <Input
                  id="provider-account-id"
                  required
                  pattern="[0-9]{12}"
                  value={externalId}
                  onChange={(event) => setExternalId(event.target.value)}
                  placeholder="123456789012"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="provider-account-name">Display name</Label>
                <Input
                  id="provider-account-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Decoy account 1"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="provider-account-capacity">Decoy capacity</Label>
                <Input
                  id="provider-account-capacity"
                  required
                  type="number"
                  min={1}
                  max={5000}
                  value={capacityLimit}
                  onChange={(event) => setCapacityLimit(event.target.value)}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="provider-account-role">Provisioning role ARN</Label>
                <Input
                  id="provider-account-role"
                  value={roleArn}
                  onChange={(event) => setRoleArn(event.target.value)}
                  placeholder="arn:aws:iam::123456789012:role/ProvisioningRole"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="provider-account-external-id">External ID</Label>
                <Input
                  id="provider-account-external-id"
                  value={assumeExternalId}
                  onChange={(event) => setAssumeExternalId(event.target.value)}
                  placeholder="Per-account external ID"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="provider-account-region">Region</Label>
                <Input
                  id="provider-account-region"
                  value={region}
                  onChange={(event) => setRegion(event.target.value)}
                />
              </div>
              <Button className="w-full" type="submit" disabled={busy !== null}>
                {busy === "register" ? <Spinner /> : <Plus />}
                {busy === "register" ? "Adding…" : "Add account"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="column">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle role="heading" aria-level={2}>
                Cloud accounts
              </CardTitle>
              <span className="text-sm font-medium text-muted-foreground">{accounts.length}</span>
            </div>
          </CardHeader>
          <CardContent>
            <ErrorBanner message={error} onDismiss={() => setError(null)} />
            {loading ? (
              <div className="flex flex-col gap-3" aria-label="Loading cloud accounts">
                {[0, 1].map((index) => (
                  <div key={index} className="rounded-xl border border-border bg-background p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-col gap-2">
                        <Skeleton className="h-4 w-40" />
                        <Skeleton className="h-3 w-48" />
                      </div>
                      <Skeleton className="h-5 w-16 rounded-full" />
                    </div>
                    <Skeleton className="mt-4 h-2 w-full rounded-full" />
                    <div className="mt-4 flex gap-3">
                      <Skeleton className="h-8 w-24" />
                      <Skeleton className="h-8 w-24" />
                    </div>
                  </div>
                ))}
              </div>
            ) : accounts.length === 0 ? (
              <div className="empty-card">
                <p className="text-sm text-muted-foreground">No cloud accounts added yet.</p>
              </div>
            ) : (
              <div className="item-list">
                {accounts.map((account) => {
                  const pct =
                    account.capacity_limit > 0
                      ? Math.min(100, (account.allocated_count / account.capacity_limit) * 100)
                      : 0;
                  const metadata = account.metadata ?? {};
                  return (
                    <div
                      className="rounded-xl border border-border bg-background p-4"
                      key={account.id}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <strong className="font-heading text-sm font-semibold">
                            {account.name || account.external_id}
                          </strong>
                          <div className="text-xs text-muted-foreground">
                            {account.provider_name ?? account.provider_code.toUpperCase()} ·{" "}
                            {account.external_id}
                          </div>
                        </div>
                        <StatusBadge status={account.status} />
                      </div>
                      <div className="capacity-row">
                        <span>
                          {account.allocated_count} of {account.capacity_limit} in use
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
                              {typeof metadata.externalId === "string" &&
                              metadata.externalId.length > 0
                                ? `${metadata.externalId.slice(0, 6)}…`
                                : "—"}
                            </code>
                          </dd>
                        </div>
                      </dl>
                      <div className="mt-3 flex items-center gap-2">
                        <Label
                          htmlFor={`provider-account-status-${account.id}`}
                          className="text-xs font-medium text-muted-foreground"
                        >
                          Status
                        </Label>
                        <Select
                          value={account.status}
                          onValueChange={(value) =>
                            void setStatus(account, value as ProviderAccountStatus)
                          }
                        >
                          <SelectTrigger
                            id={`provider-account-status-${account.id}`}
                            size="sm"
                            disabled={busy !== null}
                            className="w-36"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {STATUSES.map((status) => (
                              <SelectItem key={status} value={status}>
                                {STATUS_LABELS[status]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {busy === `status-${account.id}` && <Spinner className="size-4" />}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
