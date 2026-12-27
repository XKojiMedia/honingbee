import { useEffect, useState, type FormEvent } from "react";
import {
  api,
  type Credential,
  type CredentialAccessResult,
  type Honeytoken,
  type UpdateHoneytokenInput,
} from "../api";
import {
  ConfirmDialog,
  errorMessage,
  ErrorBanner,
  formatDate,
  LoadingBlock,
  SecretDisplay,
  StatusBadge,
} from "./Common";

const PLACEMENT_TYPES = [
  { value: "", label: "Select a location…" },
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
  return PLACEMENT_TYPES.find((option) => option.value === value)?.label ?? value ?? "—";
}

export function HoneytokensPage({ organizationId }: { organizationId: string }) {
  const [tokens, setTokens] = useState<Honeytoken[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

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
  }, [selectedId]);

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
        <section className="card">
          <h2>New decoy</h2>
          <p className="muted">
            Add a decoy and note where you'll plant it. You can generate its AWS key once it's
            saved.
          </p>
          <form className="stack" onSubmit={(event) => void createToken(event)}>
            <label className="field">
              <span>Name</span>
              <input
                required
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
                placeholder="Docs repo AWS key"
              />
            </label>
            <label className="field">
              <span>Description</span>
              <textarea
                rows={2}
                value={newDescription}
                onChange={(event) => setNewDescription(event.target.value)}
                placeholder="Optional notes"
              />
            </label>
            <label className="field">
              <span>Location</span>
              <select
                value={newPlacementType}
                onChange={(event) => setNewPlacementType(event.target.value)}
              >
                {PLACEMENT_TYPES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Location notes</span>
              <input
                value={newPlacementDescription}
                onChange={(event) => setNewPlacementDescription(event.target.value)}
                placeholder="e.g. README in the docs repo"
              />
            </label>
            <label className="field">
              <span>Tags (comma-separated)</span>
              <input
                value={newTags}
                onChange={(event) => setNewTags(event.target.value)}
                placeholder="docs, aws"
              />
            </label>
            <button className="button button-primary" type="submit" disabled={creating}>
              {creating ? "Creating…" : "Create decoy"}
            </button>
          </form>
        </section>

        <section className="card">
          <div className="card-header">
            <h2>Decoys</h2>
            <span className="muted">{tokens.length}</span>
          </div>
          <ErrorBanner message={error} onDismiss={() => setError(null)} />
          {loading ? (
            <LoadingBlock />
          ) : tokens.length === 0 ? (
            <p className="muted">No decoys yet.</p>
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
        </section>
      </div>

      <div className="column">
        {selected ? (
          <>
            <section className="card">
              <div className="card-header">
                <div>
                  <h2>{selected.name}</h2>
                  <p className="muted">{selected.description || "No description"}</p>
                </div>
                <StatusBadge status={selected.status} />
              </div>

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
                <form className="stack" onSubmit={(event) => void saveEdit(event)}>
                  <label className="field">
                    <span>Name</span>
                    <input
                      required
                      value={editName}
                      onChange={(event) => setEditName(event.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span>Description</span>
                    <textarea
                      rows={2}
                      value={editDescription}
                      onChange={(event) => setEditDescription(event.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span>Location</span>
                    <select
                      value={editPlacementType}
                      onChange={(event) => setEditPlacementType(event.target.value)}
                    >
                      {PLACEMENT_TYPES.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>Location notes</span>
                    <input
                      value={editPlacementDescription}
                      onChange={(event) => setEditPlacementDescription(event.target.value)}
                    />
                  </label>
                  <label className="field">
                    <span>Tags (comma-separated)</span>
                    <input value={editTags} onChange={(event) => setEditTags(event.target.value)} />
                  </label>
                  <div className="button-row">
                    <button className="button button-primary" type="submit" disabled={actionBusy}>
                      {actionBusy ? "Saving…" : "Save changes"}
                    </button>
                    <button
                      className="button button-ghost"
                      type="button"
                      onClick={() => setEditing(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="button-row">
                  {selected.status === "active" && (
                    <button
                      className="button"
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void updateSelected({ status: "disabled" })}
                    >
                      Disable
                    </button>
                  )}
                  {selected.status === "disabled" && (
                    <button
                      className="button"
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void updateSelected({ status: "active" })}
                    >
                      Activate
                    </button>
                  )}
                  {selected.status === "archived" && (
                    <button
                      className="button"
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void updateSelected({ status: "active" })}
                    >
                      Restore
                    </button>
                  )}
                  {selected.status !== "archived" && (
                    <button
                      className="button button-danger"
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void updateSelected({ status: "archived" })}
                    >
                      Archive
                    </button>
                  )}
                  <button className="button button-ghost" type="button" onClick={startEditing}>
                    Edit details
                  </button>
                </div>
              )}
            </section>

            <CredentialsPanel
              key={selected.id}
              organizationId={organizationId}
              honeytokenId={selected.id}
              tokenStatus={selected.status}
            />
          </>
        ) : (
          <section className="card empty-card">
            <h2>Select or create a decoy</h2>
            <p className="muted">
              Decoys are just notes until you generate a key. Add where you'll plant it, then
              generate an AWS key.
            </p>
          </section>
        )}
      </div>
    </div>
  );
}

function CredentialsPanel({
  organizationId,
  honeytokenId,
  tokenStatus,
}: {
  organizationId: string;
  honeytokenId: string;
  tokenStatus: Honeytoken["status"];
}) {
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [accessResult, setAccessResult] = useState<CredentialAccessResult | null>(null);
  const [pendingAction, setPendingAction] = useState<{
    kind: "rotate" | "revoke";
    credential: Credential;
  } | null>(null);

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
    <section className="card">
      <div className="card-header">
        <div>
          <h2>AWS keys</h2>
          <p className="muted">Access keys generated for this decoy.</p>
        </div>
        <button
          className="button button-primary"
          type="button"
          disabled={busy !== null || tokenStatus !== "active"}
          onClick={() => void provision()}
        >
          {busy === "provision" ? "Generating…" : "Generate AWS key"}
        </button>
      </div>

      {tokenStatus !== "active" && (
        <p className="muted">Activate the decoy to generate new keys.</p>
      )}

      <ErrorBanner message={error} onDismiss={() => setError(null)} />
      {accessResult && <SecretDisplay result={accessResult} onClose={() => setAccessResult(null)} />}

      {loading ? (
        <LoadingBlock />
      ) : credentials.length === 0 ? (
        <p className="muted">No keys generated yet.</p>
      ) : (
        <div className="item-list">
          {credentials.map((credential) => (
            <div className="credential-card" key={credential.id}>
              <div className="card-header">
                <div>
                  <strong>Key {credential.generation}</strong>
                  <div className="muted small">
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
              <div className="button-row">
                {credential.status !== "failed" && (
                  <button
                    className="button button-small"
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void reveal(credential)}
                  >
                    {busy === `reveal-${credential.id}` ? "Showing…" : "Show key"}
                  </button>
                )}
                {credential.status === "active" && (
                  <>
                    <button
                      className="button button-small"
                      type="button"
                      disabled={busy !== null}
                      onClick={() => setPendingAction({ kind: "rotate", credential })}
                    >
                      {busy === `rotate-${credential.id}` ? "Replacing…" : "Replace key"}
                    </button>
                    <button
                      className="button button-small button-danger"
                      type="button"
                      disabled={busy !== null}
                      onClick={() => setPendingAction({ kind: "revoke", credential })}
                    >
                      {busy === `revoke-${credential.id}` ? "Deleting…" : "Delete key"}
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={pendingAction !== null}
        onOpenChange={(open) => {
          if (!open) setPendingAction(null);
        }}
        title={pendingAction?.kind === "rotate" ? "Replace this AWS key?" : "Delete this AWS key?"}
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
    </section>
  );
}
