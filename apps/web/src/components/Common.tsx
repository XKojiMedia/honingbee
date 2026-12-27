import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { CredentialAccessResult, DetectionIdentifier, SecretValue } from "../api";

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export function StatusBadge({ status }: { status: string }) {
  const tone = status.replace(/[^a-z_]/g, "");
  return <span className={`badge badge-${tone}`}>{status.replace(/_/g, " ")}</span>;
}

export function ErrorBanner({
  message,
  onDismiss,
}: {
  message: string | null;
  onDismiss?: () => void;
}) {
  if (!message) return null;
  return (
    <div className="banner banner-error" role="alert">
      <span>{message}</span>
      {onDismiss && (
        <button type="button" className="link-button" onClick={onDismiss}>
          Dismiss
        </button>
      )}
    </div>
  );
}

export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button type="button" className="button button-small button-ghost" onClick={() => void copy()}>
      {copied ? "Copied" : label}
    </button>
  );
}

function secretLabel(type: string): string {
  if (type === "aws_secret_access_key") return "Secret access key";
  if (type === "aws_access_key_id") return "Access key ID";
  return type.replaceAll("_", " ");
}

export function SecretDisplay({
  result,
  onClose,
}: {
  result: CredentialAccessResult;
  onClose?: () => void;
}) {
  const rows: Array<{ type: string; label: string; value: string }> = [
    ...result.detectionIdentifiers.map((identifier: DetectionIdentifier) => ({
      type: identifier.type,
      label: secretLabel(identifier.type),
      value: identifier.value,
    })),
    ...result.secrets.map((secret: SecretValue) => ({
      type: secret.type,
      label: secretLabel(secret.type),
      value: secret.value,
    })),
  ];

  return (
    <div className="secret-card">
      <div className="secret-card-header">
        <div>
          <strong>AWS key details</strong>
          <p className="muted">
            Key <code>{result.credential.id}</code> · version {result.credential.generation}. Copy
            these values and store them somewhere safe. Showing a key is recorded in the audit log.
          </p>
        </div>
        {onClose && (
          <button type="button" className="button button-small button-ghost" onClick={onClose}>
            Close
          </button>
        )}
      </div>
      <div className="secret-rows">
        {rows.map((row) => (
          <div className="secret-row" key={`${row.type}-${row.value}`}>
            <span className="secret-label">{row.label}</span>
            <code className="secret-value">{row.value}</code>
            <CopyButton value={row.value} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function LoadingBlock({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="loading-block" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      {label}
    </div>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  busy = false,
  danger = false,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  busy?: boolean;
  danger?: boolean;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant={danger ? "destructive" : "default"}
            disabled={busy}
            onClick={onConfirm}
          >
            {busy ? "Working…" : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
