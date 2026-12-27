import { useEffect, useState, type FormEvent } from "react";
import { Edit3, Eye, Plus, RefreshCw, Trash2 } from "lucide-react";
import {
  api,
  type Credential,
  type CredentialAccessResult,
  type Honeytoken,
  type UpdateHoneytokenInput,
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
import { Textarea } from "@/components/ui/textarea";
import {
  ConfirmDialog,
  errorMessage,
  ErrorBanner,
  formatDate,
  SecretDialog,
  StatusBadge,
} from "./Common";

const PROVISIONING_STALE_MS = 10 * 60 * 1000;

const PLACEMENT_OPTIONS = [
  { value: "git_repository", label: "Git repository" },
  { value: "ci_cd_environment", label: "CI/CD environment" },
  { value: "configuration_file", label: "Configuration file" },
  { value: "developer_documentation", label: "Developer docs" },
  { value: "shared_storage", label: "Shared storage" },
  { value: "internal_application", label: "Internal app" },
  { value: "other", label: "Other" },
];

function parseTags(value: string): string[] {
  return value
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function placementLabel(value: string | null): string {
  return PLACEMENT_OPTIONS.find((option) => option.value === value)?.label ?? value ?? "—";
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
  return (
    <Select value={value || undefined} onValueChange={onChange}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder="Select a location…" />
      </SelectTrigger>
      <SelectContent>
        {PLACEMENT_OPTIONS.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function HoneytokensPage({ organizationId }: { organizationId: string }) {
  const [tokens, setTokens] = useState<Honeytoken[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [initialKeyResult, setInitialKeyResult] = useState<CredentialAccessResult | null>(null);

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
      try {
        setInitialKeyResult(await api.createCredential(organizationId, token.id));
      } catch (err) {
        setError(`Decoy created, but generating its AWS key failed: ${errorMessage(err)}`);
      }
    } catch (err) {
      setError(errorMessage(err));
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
    <div className="page-grid">
      <div className="column">
        <Card>
          <CardHeader>
            <CardTitle role="heading" aria-level={2}>
              New decoy
            </CardTitle>
            <CardDescription>
              Add a decoy and note where you'll plant it. Its AWS key is generated right away.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="flex flex-col gap-4" onSubmit={(event) => void createToken(event)}>
              <div className="grid gap-1.5">
                <Label htmlFor="new-decoy-name">Name</Label>
                <Input
                  id="new-decoy-name"
                  required
                  value={newName}
                  onChange={(event) => setNewName(event.target.value)}
                  placeholder="Docs repo AWS key"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="new-decoy-description">Description</Label>
                <Textarea
                  id="new-decoy-description"
                  rows={2}
                  value={newDescription}
                  onChange={(event) => setNewDescription(event.target.value)}
                  placeholder="Optional notes"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="new-decoy-location">Location</Label>
                <LocationSelect
                  id="new-decoy-location"
                  value={newPlacementType}
                  onChange={setNewPlacementType}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="new-decoy-location-notes">Location notes</Label>
                <Input
                  id="new-decoy-location-notes"
                  value={newPlacementDescription}
                  onChange={(event) => setNewPlacementDescription(event.target.value)}
                  placeholder="e.g. README in the docs repo"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="new-decoy-tags">Tags (comma-separated)</Label>
                <Input
                  id="new-decoy-tags"
                  value={newTags}
                  onChange={(event) => setNewTags(event.target.value)}
                  placeholder="docs, aws"
                />
              </div>
              <Button className="w-full" type="submit" disabled={creating}>
                {creating ? <Spinner /> : <Plus />}
                {creating ? "Creating…" : "Create decoy"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle role="heading" aria-level={2}>
                Decoys
              </CardTitle>
              <span className="text-sm font-medium text-muted-foreground">{tokens.length}</span>
            </div>
          </CardHeader>
          <CardContent>
            <ErrorBanner message={error} onDismiss={() => setError(null)} />
            {loading ? (
              <div className="flex flex-col gap-2" aria-label="Loading decoys">
                {[0, 1, 2].map((index) => (
                  <Skeleton key={index} className="h-16 w-full rounded-xl" />
                ))}
              </div>
            ) : tokens.length === 0 ? (
              <div className="empty-card">
                <p className="text-sm text-muted-foreground">No decoys yet.</p>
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
                      {placementLabel(token.placement_type)}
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
                      {selected.description || "No description"}
                    </CardDescription>
                  </div>
                  <StatusBadge status={selected.status} />
                </div>
              </CardHeader>
              <CardContent>
                <dl className="meta-grid">
                  <div>
                    <dt>Location</dt>
                    <dd>{placementLabel(selected.placement_type)}</dd>
                  </div>
                  <div>
                    <dt>Location notes</dt>
                    <dd>{selected.placement_description || "—"}</dd>
                  </div>
                  <div>
                    <dt>Tags</dt>
                    <dd>{selected.tags.length > 0 ? selected.tags.join(", ") : "—"}</dd>
                  </div>
                  <div>
                    <dt>Created</dt>
                    <dd>{formatDate(selected.created_at)}</dd>
                  </div>
                </dl>

                <ErrorBanner message={actionError} onDismiss={() => setActionError(null)} />

                {editing ? (
                  <form className="mt-4 flex flex-col gap-4" onSubmit={(event) => void saveEdit(event)}>
                    <div className="grid gap-1.5">
                      <Label htmlFor="edit-decoy-name">Name</Label>
                      <Input
                        id="edit-decoy-name"
                        required
                        value={editName}
                        onChange={(event) => setEditName(event.target.value)}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="edit-decoy-description">Description</Label>
                      <Textarea
                        id="edit-decoy-description"
                        rows={2}
                        value={editDescription}
                        onChange={(event) => setEditDescription(event.target.value)}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="edit-decoy-location">Location</Label>
                      <LocationSelect
                        id="edit-decoy-location"
                        value={editPlacementType}
                        onChange={setEditPlacementType}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="edit-decoy-location-notes">Location notes</Label>
                      <Input
                        id="edit-decoy-location-notes"
                        value={editPlacementDescription}
                        onChange={(event) => setEditPlacementDescription(event.target.value)}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="edit-decoy-tags">Tags (comma-separated)</Label>
                      <Input
                        id="edit-decoy-tags"
                        value={editTags}
                        onChange={(event) => setEditTags(event.target.value)}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button type="submit" disabled={actionBusy}>
                        {actionBusy && <Spinner />}
                        {actionBusy ? "Saving…" : "Save changes"}
                      </Button>
                      <Button
                        variant="ghost"
                        type="button"
                        onClick={() => setEditing(false)}
                        disabled={actionBusy}
                      >
                        Cancel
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
                        Disable
                      </Button>
                    )}
                    {selected.status === "disabled" && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={actionBusy}
                        onClick={() => void updateSelected({ status: "active" })}
                      >
                        Activate
                      </Button>
                    )}
                    {selected.status === "archived" && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={actionBusy}
                        onClick={() => void updateSelected({ status: "active" })}
                      >
                        Restore
                      </Button>
                    )}
                    {selected.status !== "archived" && (
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={actionBusy}
                        onClick={() => void updateSelected({ status: "archived" })}
                      >
                        Archive
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" type="button" onClick={startEditing}>
                      <Edit3 />
                      Edit details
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
                Select or create a decoy
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Decoys are just notes until you generate a key. Add where you'll plant it, then
                generate an AWS key.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

function CredentialsPanel({
  organizationId,
  honeytokenId,
  tokenStatus,
  initialAccessResult = null,
}: {
  organizationId: string;
  honeytokenId: string;
  tokenStatus: Honeytoken["status"];
  initialAccessResult?: CredentialAccessResult | null;
}) {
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

  const hasLiveCredential = credentials.some(
    (credential) =>
      credential.status === "active" ||
      (credential.status === "provisioning" &&
        Date.parse(credential.updated_at) > Date.now() - PROVISIONING_STALE_MS),
  );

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
              AWS keys
            </CardTitle>
            <CardDescription className="mt-1">
              Access keys generated for this decoy.
            </CardDescription>
          </div>
          {!hasLiveCredential && (
            <Button
              type="button"
              disabled={busy !== null || tokenStatus !== "active"}
              onClick={() => void provision()}
            >
              {busy === "provision" && <Spinner />}
              {busy === "provision" ? "Generating…" : "Generate AWS key"}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {tokenStatus !== "active" && (
          <p className="mb-3 text-sm text-muted-foreground">
            Activate the decoy to generate new keys.
          </p>
        )}

        <ErrorBanner message={error} onDismiss={() => setError(null)} />

        {loading ? (
          <div className="flex flex-col gap-2" aria-label="Loading AWS keys">
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
        ) : credentials.length === 0 ? (
          <div className="empty-card">
            <p className="text-sm text-muted-foreground">No keys generated yet.</p>
          </div>
        ) : (
          <div className="item-list">
            {credentials.map((credential) => (
              <div
                className="rounded-xl border border-border bg-background p-4"
                key={credential.id}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <strong className="font-heading text-sm font-semibold">
                      Key {credential.generation}
                    </strong>
                    <div className="text-xs text-muted-foreground">
                      {credential.credential_type === "aws_iam_access_key"
                        ? "AWS access key"
                        : credential.credential_type.replaceAll("_", " ")}
                    </div>
                  </div>
                  <StatusBadge status={credential.status} />
                </div>
                <dl className="meta-grid compact">
                  <div>
                    <dt>Key ID</dt>
                    <dd>
                      <code>{credential.id}</code>
                    </dd>
                  </div>
                  <div>
                    <dt>Created</dt>
                    <dd>{formatDate(credential.provisioned_at)}</dd>
                  </div>
                  {credential.revoked_at && (
                    <div>
                      <dt>Deleted</dt>
                      <dd>{formatDate(credential.revoked_at)}</dd>
                    </div>
                  )}
                </dl>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {credential.status !== "failed" && (
                    <Button
                      variant="outline"
                      size="sm"
                      type="button"
                      disabled={busy !== null}
                      onClick={() => void reveal(credential)}
                    >
                      {busy === `reveal-${credential.id}` ? <Spinner /> : <Eye />}
                      {busy === `reveal-${credential.id}` ? "Showing…" : "Show key"}
                    </Button>
                  )}
                  {credential.status === "active" && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        type="button"
                        disabled={busy !== null}
                        onClick={() => setPendingAction({ kind: "rotate", credential })}
                      >
                        {busy === `rotate-${credential.id}` ? <Spinner /> : <RefreshCw />}
                        {busy === `rotate-${credential.id}` ? "Replacing…" : "Replace key"}
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        type="button"
                        disabled={busy !== null}
                        onClick={() => setPendingAction({ kind: "revoke", credential })}
                      >
                        {busy === `revoke-${credential.id}` ? <Spinner /> : <Trash2 />}
                        {busy === `revoke-${credential.id}` ? "Deleting…" : "Delete key"}
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <SecretDialog result={accessResult} onClose={() => setAccessResult(null)} />

        <ConfirmDialog
          open={pendingAction !== null}
          onOpenChange={(open) => {
            if (!open) setPendingAction(null);
          }}
          title={
            pendingAction?.kind === "rotate" ? "Replace this AWS key?" : "Delete this AWS key?"
          }
          description={
            pendingAction?.kind === "rotate"
              ? `Replace key ${pendingAction.credential.generation}? We'll create a new access key and turn off the current one right away.`
              : `Delete key ${pendingAction?.credential.generation ?? ""}? It will stop working right away. Past activity stays linked to this decoy.`
          }
          confirmLabel={pendingAction?.kind === "rotate" ? "Replace key" : "Delete key"}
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
