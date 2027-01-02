import { useEffect, useState, type FormEvent } from "react";
import { Edit3, Eye, KeyRound, Plus, RefreshCw, Trash2 } from "lucide-react";
import {
  api,
  type Credential,
  type CredentialAccessResult,
  type Honeytoken,
  type TenantPlan,
  type UpdateHoneytokenInput,
} from "../api";
import { useI18n, type MessageKey } from "../i18n";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Textarea } from "@/components/ui/textarea";
import {
  ConfirmDialog,
  errorMessage,
  ErrorBanner,
  formatDate,
  SecretDialog,
  StatusBadge,
} from "./Common";
import { getPlacementSuggestion } from "../lib/placementSuggestions";

const PROVISIONING_STALE_MS = 10 * 60 * 1000;

const PLACEMENT_VALUES = [
  "git_repository",
  "ci_cd_environment",
  "configuration_file",
  "developer_documentation",
  "shared_storage",
  "internal_application",
  "other",
] as const;

function parseTags(value: string): string[] {
  return value
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function placementLabel(value: string | null, t: (key: MessageKey) => string): string {
  if (!value) return "—";
  const key = `placement.${value}` as MessageKey;
  const label = t(key);
  return label === key ? value : label;
}

function isLiveCredential(credential: Credential): boolean {
  return (
    credential.status === "active" ||
    credential.status === "revoking" ||
    (credential.status === "provisioning" &&
      Date.parse(credential.updated_at) > Date.now() - PROVISIONING_STALE_MS)
  );
}

function LocationSelect({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useI18n();
  return (
    <Select value={value || undefined} onValueChange={onChange}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder={t("decoys.locationPlaceholder")} />
      </SelectTrigger>
      <SelectContent>
        {PLACEMENT_VALUES.map((placement) => (
          <SelectItem key={placement} value={placement}>
            {placementLabel(placement, t)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function HoneytokensPage({ organizationId }: { organizationId: string }) {
  const { t } = useI18n();
  const [tokens, setTokens] = useState<Honeytoken[]>([]);
  const [plan, setPlan] = useState<TenantPlan | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [initialKeyResult, setInitialKeyResult] = useState<CredentialAccessResult | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newPlacementType, setNewPlacementType] = useState("");
  const [newPlacementDescription, setNewPlacementDescription] = useState("");
  const [newTags, setNewTags] = useState("");
  const [creating, setCreating] = useState(false);

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPlacementType, setEditPlacementType] = useState("");
  const [editPlacementDescription, setEditPlacementDescription] = useState("");
  const [editTags, setEditTags] = useState("");

  const selected = tokens.find((token) => token.id === selectedId) ?? null;
  const newPlacementSuggestion = getPlacementSuggestion(newPlacementType || null);
  const decoyLimit = plan?.limits.decoys ?? null;
  const atLimit = decoyLimit !== null && tokens.length >= decoyLimit;

  useEffect(() => {
    let cancelled = false;
    api
      .getPlan(organizationId)
      .then((next) => {
        if (!cancelled) setPlan(next);
      })
      .catch(() => {
        // Server-side enforcement remains authoritative if plan lookup fails.
      });
    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .listHoneytokens(organizationId)
      .then((list) => {
        if (cancelled) return;
        setTokens(list);
        setSelectedId((current) =>
          current && list.some((token) => token.id === current) ? current : (list[0]?.id ?? null),
        );
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  useEffect(() => {
    setEditing(false);
    setActionError(null);
    if (initialKeyResult && initialKeyResult.credential.honeytoken_id !== selectedId) {
      setInitialKeyResult(null);
    }
  }, [selectedId, initialKeyResult]);

  async function createToken(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const token = await api.createHoneytoken(organizationId, {
        name: newName,
        description: newDescription.trim() || null,
        placementType: newPlacementType || null,
        placementDescription: newPlacementDescription.trim() || null,
        tags: parseTags(newTags),
      });
      setTokens((current) => [token, ...current]);
      setSelectedId(token.id);
      setNewName("");
      setNewDescription("");
      setNewPlacementType("");
      setNewPlacementDescription("");
      setNewTags("");
      setShowCreate(false);
      try {
        setInitialKeyResult(await api.createCredential(organizationId, token.id));
      } catch (err) {
        setError(t("decoys.errKeyFailed", { error: errorMessage(err) }));
      }
    } catch (err) {
      setError(errorMessage(err));
      if (
        err &&
        typeof err === "object" &&
        "code" in err &&
        (err as { code?: unknown }).code === "honeytoken_limit_reached"
      ) {
        try {
          const [list, nextPlan] = await Promise.all([
            api.listHoneytokens(organizationId),
            api.getPlan(organizationId).catch(() => null),
          ]);
          setTokens(list);
          if (nextPlan) setPlan(nextPlan);
        } catch {
          // Keep the original create error visible.
        }
        setShowCreate(false);
      }
    } finally {
      setCreating(false);
    }
  }

  async function updateSelected(patch: UpdateHoneytokenInput) {
    if (!selected) return;
    setActionError(null);
    setActionBusy(true);
    try {
      const updated = await api.updateHoneytoken(organizationId, selected.id, patch);
      setTokens((current) => current.map((token) => (token.id === updated.id ? updated : token)));
      setEditing(false);
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setActionBusy(false);
    }
  }

  function startEditing() {
    if (!selected) return;
    setEditName(selected.name);
    setEditDescription(selected.description ?? "");
    setEditPlacementType(selected.placement_type ?? "");
    setEditPlacementDescription(selected.placement_description ?? "");
    setEditTags(selected.tags.join(", "));
    setActionError(null);
    setEditing(true);
  }

  async function saveEdit(event: FormEvent) {
    event.preventDefault();
    await updateSelected({
      name: editName,
      description: editDescription.trim() || null,
      placementType: editPlacementType || null,
      placementDescription: editPlacementDescription.trim() || null,
      tags: parseTags(editTags),
    });
  }

  return (
    <>
      <div className="page-grid">
        <div className="column">
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <CardTitle role="heading" aria-level={2}>
                    {t("decoys.title")}
                  </CardTitle>
                  <CardDescription className="mt-1">{t("decoys.description")}</CardDescription>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-sm font-medium text-muted-foreground">{tokens.length}</span>
                  <Button
                    size="sm"
                    type="button"
                    disabled={atLimit}
                    onClick={() => setShowCreate(true)}
                  >
                    <Plus />
                    {t("decoys.new")}
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <ErrorBanner message={showCreate ? null : error} onDismiss={() => setError(null)} />
              {!loading && atLimit && decoyLimit !== null && (
                <p className="mb-3 text-sm text-muted-foreground">
                  {t("decoys.limitReached", { limit: decoyLimit })}
                </p>
              )}
              {loading ? (
                <div className="flex flex-col gap-2" aria-label={t("decoys.loading")}>
                  {[0, 1, 2].map((index) => (
                    <Skeleton key={index} className="h-16 w-full rounded-xl" />
                  ))}
                </div>
              ) : tokens.length === 0 ? (
                <div className="empty-card">
                  <p className="text-sm font-medium">{t("decoys.emptyTitle")}</p>
                  <p className="mb-3 text-sm text-muted-foreground">{t("decoys.emptyDesc")}</p>
                  <Button type="button" size="sm" onClick={() => setShowCreate(true)}>
                    <Plus />
                    {t("decoys.emptyCta")}
                  </Button>
                </div>
              ) : (
                <div className="item-list">
                  {tokens.map((token) => (
                    <button
                      key={token.id}
                      type="button"
                      className={`list-item ${token.id === selectedId ? "selected" : ""}`}
                      onClick={() => setSelectedId(token.id)}
                    >
                      <span className="list-item-title">{token.name}</span>
                      <StatusBadge status={token.status} />
                      <span className="list-item-sub">
                        {placementLabel(token.placement_type, t)}
                        {token.tags.length > 0 ? ` · ${token.tags.join(", ")}` : ""}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="column">
          {loading ? (
            <Card>
              <CardHeader>
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-4 w-64" />
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="grid grid-cols-2 gap-4">
                  {[0, 1, 2, 3].map((index) => (
                    <div className="flex flex-col gap-1.5" key={index}>
                      <Skeleton className="h-3 w-20" />
                      <Skeleton className="h-4 w-28" />
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Skeleton className="h-8 w-20" />
                  <Skeleton className="h-8 w-24" />
                </div>
              </CardContent>
            </Card>
          ) : selected ? (
            <>
              <Card>
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle
                        role="heading"
                        aria-level={2}
                        className="text-lg font-semibold break-words"
                      >
                        {selected.name}
                      </CardTitle>
                      <CardDescription className="mt-1">
                        {selected.description || t("decoys.noDesc")}
                      </CardDescription>
                    </div>
                    <StatusBadge status={selected.status} />
                  </div>
                </CardHeader>
                <CardContent>
                  <dl className="meta-grid">
                    <div>
                      <dt>{t("decoys.location")}</dt>
                      <dd>{placementLabel(selected.placement_type, t)}</dd>
                    </div>
                    <div>
                      <dt>{t("decoys.locationNotes")}</dt>
                      <dd>{selected.placement_description || "—"}</dd>
                    </div>
                    <div>
                      <dt>{t("decoys.tags")}</dt>
                      <dd>{selected.tags.length > 0 ? selected.tags.join(", ") : "—"}</dd>
                    </div>
                    <div>
                      <dt>{t("decoys.created")}</dt>
                      <dd>{formatDate(selected.created_at)}</dd>
                    </div>
                  </dl>

                  <ErrorBanner message={actionError} onDismiss={() => setActionError(null)} />

                  {editing ? (
                    <form
                      className="mt-4 flex flex-col gap-4"
                      onSubmit={(event) => void saveEdit(event)}
                    >
                      <div className="grid gap-1.5">
                        <Label htmlFor="edit-decoy-name">{t("decoys.name")}</Label>
                        <Input
                          id="edit-decoy-name"
                          required
                          value={editName}
                          onChange={(event) => setEditName(event.target.value)}
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <Label htmlFor="edit-decoy-description">{t("decoys.desc")}</Label>
                        <Textarea
                          id="edit-decoy-description"
                          rows={2}
                          value={editDescription}
                          onChange={(event) => setEditDescription(event.target.value)}
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <Label htmlFor="edit-decoy-location">{t("decoys.location")}</Label>
                        <LocationSelect
                          id="edit-decoy-location"
                          value={editPlacementType}
                          onChange={setEditPlacementType}
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <Label htmlFor="edit-decoy-location-notes">{t("decoys.locationNotes")}</Label>
                        <Input
                          id="edit-decoy-location-notes"
                          value={editPlacementDescription}
                          onChange={(event) => setEditPlacementDescription(event.target.value)}
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <Label htmlFor="edit-decoy-tags">{t("decoys.tagsLabel")}</Label>
                        <Input
                          id="edit-decoy-tags"
                          value={editTags}
                          onChange={(event) => setEditTags(event.target.value)}
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button type="submit" disabled={actionBusy}>
                          {actionBusy && <Spinner />}
                          {actionBusy ? t("decoys.saving") : t("decoys.saveChanges")}
                        </Button>
                        <Button
                          variant="ghost"
                          type="button"
                          onClick={() => setEditing(false)}
                          disabled={actionBusy}
                        >
                          {t("common.cancel")}
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <div className="button-row">
                      {selected.status === "active" && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={actionBusy}
                          onClick={() => void updateSelected({ status: "disabled" })}
                        >
                          {t("decoys.disable")}
                        </Button>
                      )}
                      {selected.status === "disabled" && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={actionBusy}
                          onClick={() => void updateSelected({ status: "active" })}
                        >
                          {t("decoys.activate")}
                        </Button>
                      )}
                      {selected.status === "archived" && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={actionBusy}
                          onClick={() => void updateSelected({ status: "active" })}
                        >
                          {t("decoys.restore")}
                        </Button>
                      )}
                      {selected.status !== "archived" && (
                        <Button
                          variant="destructive"
                          size="sm"
                          disabled={actionBusy}
                          onClick={() => void updateSelected({ status: "archived" })}
                        >
                          {t("decoys.archive")}
                        </Button>
                      )}
                      <Button variant="ghost" size="sm" type="button" onClick={startEditing}>
                        <Edit3 />
                        {t("decoys.edit")}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>

              <CredentialsPanel
                key={selected.id}
                organizationId={organizationId}
                honeytokenId={selected.id}
                tokenStatus={selected.status}
                placementType={selected.placement_type}
                initialAccessResult={
                  initialKeyResult?.credential.honeytoken_id === selected.id
                    ? initialKeyResult
                    : null
                }
              />
            </>
          ) : (
            <Card className="empty-card">
              <CardContent>
                <CardTitle role="heading" aria-level={2} className="mb-1">
                  {t("decoys.selectTitle")}
                </CardTitle>
                <p className="text-sm text-muted-foreground">{t("decoys.selectDesc")}</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Dialog
        open={showCreate}
        onOpenChange={(open) => {
          setShowCreate(open);
          if (!open) setError(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("decoys.newDialogTitle")}</DialogTitle>
            <DialogDescription>{t("decoys.newDialogDesc")}</DialogDescription>
          </DialogHeader>
          <ErrorBanner message={showCreate ? error : null} onDismiss={() => setError(null)} />
          <form className="flex flex-col gap-4" onSubmit={(event) => void createToken(event)}>
            <div className="grid gap-1.5">
              <Label htmlFor="new-decoy-name">{t("decoys.name")}</Label>
              <Input
                id="new-decoy-name"
                required
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
                placeholder={t("decoys.namePlaceholder")}
              />
              <p className="text-xs text-muted-foreground">{t("decoys.nameHint")}</p>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-muted-foreground">
                  {t("decoys.suggestedNames")}:
                </span>
                {newPlacementSuggestion.names.map((name) => (
                  <Button
                    key={name}
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => setNewName(name)}
                  >
                    {name}
                  </Button>
                ))}
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="new-decoy-description">{t("decoys.desc")}</Label>
              <Textarea
                id="new-decoy-description"
                rows={2}
                value={newDescription}
                onChange={(event) => setNewDescription(event.target.value)}
                placeholder={t("decoys.descPlaceholder")}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="new-decoy-location">{t("decoys.location")}</Label>
              <LocationSelect
                id="new-decoy-location"
                value={newPlacementType}
                onChange={setNewPlacementType}
              />
              {newPlacementType && (
                <p className="text-xs text-muted-foreground">
                  {t(newPlacementSuggestion.hintKey)}
                </p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="new-decoy-location-notes">{t("decoys.locationNotes")}</Label>
              <Input
                id="new-decoy-location-notes"
                value={newPlacementDescription}
                onChange={(event) => setNewPlacementDescription(event.target.value)}
                placeholder={t("decoys.locationNotesPlaceholder")}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="new-decoy-tags">{t("decoys.tagsLabel")}</Label>
              <Input
                id="new-decoy-tags"
                value={newTags}
                onChange={(event) => setNewTags(event.target.value)}
                placeholder={t("decoys.tagsPlaceholder")}
              />
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                variant="ghost"
                type="button"
                onClick={() => setShowCreate(false)}
                disabled={creating}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? <Spinner /> : <Plus />}
                {creating ? t("decoys.creating") : t("decoys.create")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

function CredentialsPanel({
  organizationId,
  honeytokenId,
  tokenStatus,
  placementType = null,
  initialAccessResult = null,
}: {
  organizationId: string;
  honeytokenId: string;
  tokenStatus: Honeytoken["status"];
  placementType?: string | null;
  initialAccessResult?: CredentialAccessResult | null;
}) {
  const { t } = useI18n();
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [accessResult, setAccessResult] = useState<CredentialAccessResult | null>(
    initialAccessResult,
  );
  const [pendingAction, setPendingAction] = useState<{
    kind: "rotate" | "revoke";
    credential: Credential;
  } | null>(null);

  const liveCredential = credentials.find(isLiveCredential) ?? null;
  const previousCredentials = liveCredential
    ? credentials.filter((credential) => credential.id !== liveCredential.id)
    : credentials;

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setCredentials(await api.listCredentials(organizationId, honeytokenId));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizationId, honeytokenId]);

  async function provision() {
    setBusy("provision");
    setError(null);
    try {
      const result = await api.createCredential(organizationId, honeytokenId);
      setAccessResult(result);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function reveal(credential: Credential) {
    setBusy(`reveal-${credential.id}`);
    setError(null);
    try {
      setAccessResult(await api.revealCredential(organizationId, credential.id));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function rotate(credential: Credential) {
    setPendingAction(null);
    setBusy(`rotate-${credential.id}`);
    setError(null);
    try {
      const result = await api.rotateCredential(organizationId, credential.id);
      setAccessResult(result);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function revoke(credential: Credential) {
    setPendingAction(null);
    setBusy(`revoke-${credential.id}`);
    setError(null);
    try {
      await api.revokeCredential(organizationId, credential.id);
      if (accessResult?.credential.id === credential.id) setAccessResult(null);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle role="heading" aria-level={2}>
              {t("key.title")}
            </CardTitle>
            <CardDescription className="mt-1">{t("key.description")}</CardDescription>
          </div>
          {!liveCredential && tokenStatus === "active" && (
            <Button
              type="button"
              size="sm"
              disabled={busy !== null}
              onClick={() => void provision()}
            >
              {busy === "provision" && <Spinner />}
              {busy === "provision" ? t("key.generating") : t("key.generate")}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {tokenStatus !== "active" && !liveCredential && (
          <p className="mb-3 text-sm text-muted-foreground">{t("key.activateNote")}</p>
        )}

        <ErrorBanner message={error} onDismiss={() => setError(null)} />

        {loading ? (
          <div className="flex flex-col gap-2" aria-label={t("key.loading")}>
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
        ) : liveCredential ? (
          <div className="rounded-xl border border-border bg-background p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[var(--hb-wax)] text-foreground">
                  <KeyRound className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <strong className="font-heading text-sm font-semibold">
                    {t("key.accessKey")}
                  </strong>
                  <div className="text-xs text-muted-foreground">
                    {liveCredential.provisioned_at
                      ? t("key.versionCreated", {
                          version: liveCredential.generation,
                          date: formatDate(liveCredential.provisioned_at),
                        })
                      : t("key.version", { version: liveCredential.generation })}
                  </div>
                </div>
              </div>
              <StatusBadge status={liveCredential.status} />
            </div>
            {liveCredential.status === "provisioning" && (
              <p className="mt-3 text-sm text-muted-foreground">{t("key.provisioning")}</p>
            )}
            {liveCredential.status === "revoking" && (
              <p className="mt-3 text-sm text-muted-foreground">{t("key.revoking")}</p>
            )}
            {liveCredential.status === "active" && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void reveal(liveCredential)}
                >
                  {busy === `reveal-${liveCredential.id}` ? <Spinner /> : <Eye />}
                  {busy === `reveal-${liveCredential.id}` ? t("key.showing") : t("key.show")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  disabled={busy !== null}
                  onClick={() => setPendingAction({ kind: "rotate", credential: liveCredential })}
                >
                  {busy === `rotate-${liveCredential.id}` ? <Spinner /> : <RefreshCw />}
                  {busy === `rotate-${liveCredential.id}` ? t("key.replacing") : t("key.replace")}
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  type="button"
                  disabled={busy !== null}
                  onClick={() => setPendingAction({ kind: "revoke", credential: liveCredential })}
                >
                  {busy === `revoke-${liveCredential.id}` ? <Spinner /> : <Trash2 />}
                  {busy === `revoke-${liveCredential.id}` ? t("key.deleting") : t("key.delete")}
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="empty-card">
            <p className="text-sm font-medium">{t("key.emptyTitle")}</p>
            <p className="text-sm text-muted-foreground">{t("key.emptyDesc")}</p>
          </div>
        )}

        {!loading && previousCredentials.length > 0 && (
          <details className="mt-4 rounded-xl border border-border bg-background p-3">
            <summary className="cursor-pointer text-sm font-semibold">
              {t("key.previous", { count: previousCredentials.length })}
            </summary>
            <div className="mt-3 flex flex-col gap-2">
              {previousCredentials.map((credential) => (
                <div
                  className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2"
                  key={credential.id}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium">
                      {t("key.version", { version: credential.generation })}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {credential.revoked_at ? t("key.deleted") : t("key.created")}{" "}
                      {formatDate(
                        credential.revoked_at ?? credential.provisioned_at ?? credential.created_at,
                      )}
                    </div>
                  </div>
                  <StatusBadge status={credential.status} />
                </div>
              ))}
            </div>
          </details>
        )}

        <SecretDialog
          result={accessResult}
          placementType={placementType}
          onClose={() => setAccessResult(null)}
        />

        <ConfirmDialog
          open={pendingAction !== null}
          onOpenChange={(open) => {
            if (!open) setPendingAction(null);
          }}
          title={
            pendingAction?.kind === "rotate"
              ? t("key.confirmReplaceTitle")
              : t("key.confirmDeleteTitle")
          }
          description={
            pendingAction?.kind === "rotate"
              ? t("key.confirmReplaceDesc")
              : t("key.confirmDeleteDesc")
          }
          confirmLabel={
            pendingAction?.kind === "rotate" ? t("key.confirmReplace") : t("key.confirmDelete")
          }
          busy={busy !== null}
          danger={pendingAction?.kind === "revoke"}
          onConfirm={() => {
            if (!pendingAction) return;
            if (pendingAction.kind === "rotate") {
              void rotate(pendingAction.credential);
            } else {
              void revoke(pendingAction.credential);
            }
          }}
        />
      </CardContent>
    </Card>
  );
}
