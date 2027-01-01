import { useState } from "react";
import { Check, Copy, KeyRound } from "lucide-react";
import { cn } from "cn";
import {
  getCurrentLocale,
  getCurrentLocaleTag,
  translateError,
  useI18n,
  type MessageKey,
} from "../i18n";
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
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import type { CredentialAccessResult, DetectionIdentifier, SecretValue } from "../api";

export function errorMessage(error: unknown): string {
  return translateError(error, getCurrentLocale());
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(getCurrentLocaleTag());
}

const STATUS_TONES: Record<string, string> = {
  active: "bg-[var(--hb-success-bg)] text-[var(--hb-success)]",
  sent: "bg-[var(--hb-success-bg)] text-[var(--hb-success)]",
  success: "bg-[var(--hb-success-bg)] text-[var(--hb-success)]",
  disabled: "bg-[var(--hb-warn-bg)] text-[var(--hb-link)]",
  maintenance: "bg-[var(--hb-warn-bg)] text-[var(--hb-link)]",
  revoking: "bg-[var(--hb-warn-bg)] text-[var(--hb-link)]",
  provisioning: "bg-[var(--hb-warn-bg)] text-[var(--hb-link)]",
  archived: "bg-[var(--hb-danger-bg)] text-[var(--hb-danger)]",
  revoked: "bg-[var(--hb-danger-bg)] text-[var(--hb-danger)]",
  failed: "bg-[var(--hb-danger-bg)] text-[var(--hb-danger)]",
  failure: "bg-[var(--hb-danger-bg)] text-[var(--hb-danger)]",
  deleted: "bg-[var(--hb-danger-bg)] text-[var(--hb-danger)]",
  unavailable: "bg-[var(--hb-danger-bg)] text-[var(--hb-danger)]",
  open: "bg-[var(--hb-warn-bg)] text-[var(--hb-link)]",
  investigating: "bg-[var(--hb-warn-bg)] text-[var(--hb-link)]",
  resolved: "bg-[var(--hb-success-bg)] text-[var(--hb-success)]",
  dismissed: "bg-muted text-muted-foreground",
};

export function StatusBadge({ status }: { status: string }) {
  const { t } = useI18n();
  const label = t(`status.${status}` as MessageKey);
  return (
    <Badge
      variant="secondary"
      className={cn(
        "shrink-0 border-transparent font-semibold capitalize",
        STATUS_TONES[status] ?? "bg-muted text-muted-foreground",
      )}
    >
      {label}
    </Badge>
  );
}

export function ErrorBanner({
  message,
  onDismiss,
}: {
  message: string | null;
  onDismiss?: () => void;
}) {
  const { t } = useI18n();
  if (!message) return null;
  return (
    <Alert
      variant="destructive"
      className="mb-3 flex items-center justify-between gap-3 border-destructive/30 bg-[var(--hb-danger-bg)] py-2 text-[var(--hb-danger)]"
    >
      <AlertDescription className="text-sm font-medium text-[var(--hb-danger)]">
        {message}
      </AlertDescription>
      {onDismiss && (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          className="shrink-0 text-[var(--hb-danger)] hover:bg-destructive/10"
          onClick={onDismiss}
        >
          {t("common.dismiss")}
        </Button>
      )}
    </Alert>
  );
}

export function CopyButton({ value, label }: { value: string; label?: string }) {
  const { t } = useI18n();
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
    <Button
      type="button"
      variant="outline"
      size="xs"
      className="shrink-0"
      onClick={() => void copy()}
    >
      {copied ? <Check /> : <Copy />}
      {copied ? t("common.copied") : (label ?? t("common.copy"))}
    </Button>
  );
}

function secretLabel(type: string, t: (key: MessageKey) => string): string {
  if (type === "aws_secret_access_key") return t("secret.secret_access_key");
  if (type === "aws_access_key_id") return t("secret.access_key_id");
  return type.replaceAll("_", " ");
}

export function SecretDialog({
  result,
  onClose,
}: {
  result: CredentialAccessResult | null;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const rows: Array<{ type: string; label: string; value: string }> = result
    ? [
        ...result.detectionIdentifiers.map((identifier: DetectionIdentifier) => ({
          type: identifier.type,
          label: secretLabel(identifier.type, t),
          value: identifier.value,
        })),
        ...result.secrets.map((secret: SecretValue) => ({
          type: secret.type,
          label: secretLabel(secret.type, t),
          value: secret.value,
        })),
      ]
    : [];

  return (
    <Dialog
      open={result !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/25 text-foreground">
              <KeyRound className="size-5" aria-hidden="true" />
            </span>
            <div>
              <DialogTitle>{t("secret.title")}</DialogTitle>
              {result && (
                <DialogDescription className="mt-1">
                  {t("secret.description", {
                    id: result.credential.id,
                    version: result.credential.generation,
                  })}
                </DialogDescription>
              )}
            </div>
          </div>
        </DialogHeader>
        {result && (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">{t("secret.copyNote")}</p>
            {rows.map((row) => (
              <div
                key={`${row.type}-${row.value}`}
                className="rounded-xl border border-[#e8c26a] bg-[var(--hb-wax)]/70 p-3"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold tracking-wide text-[var(--hb-link)] uppercase">
                    {row.label}
                  </span>
                  <CopyButton value={row.value} />
                </div>
                <code className="block break-all rounded-lg border border-[#e8c26a] bg-white px-3 py-2 text-sm text-foreground">
                  {row.value}
                </code>
              </div>
            ))}
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("common.done")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function LoadingBlock({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <div className="loading-block" role="status" aria-live="polite">
      <Spinner className="size-4" />
      {label ?? t("common.loading")}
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
  const { t } = useI18n();
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>{t("common.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant={danger ? "destructive" : "default"}
            disabled={busy}
            onClick={onConfirm}
          >
            {busy && <Spinner className="size-3.5" />}
            {busy ? t("common.working") : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
