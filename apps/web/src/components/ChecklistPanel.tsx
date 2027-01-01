import { useEffect, useMemo, useState } from "react";
import { Printer } from "lucide-react";
import {
  api,
  type ChecklistStatus,
  type SecurityChecklist,
  type SecurityChecklistItem,
} from "../api";
import { useI18n, type MessageKey } from "../i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { errorMessage, ErrorBanner, formatDate } from "./Common";

const STATUSES: ChecklistStatus[] = ["todo", "in_progress", "done", "not_applicable"];

function statusLabel(t: (key: MessageKey) => string, status: ChecklistStatus): string {
  return t(`status.${status}` as MessageKey);
}

export function ChecklistPanel({ organizationId }: { organizationId: string }) {
  const { t } = useI18n();
  const [checklist, setChecklist] = useState<SecurityChecklist | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyItem, setBusyItem] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setActionError(null);
    api
      .getChecklist(organizationId)
      .then((next) => {
        if (cancelled) return;
        setChecklist(next);
        setNoteDrafts(
          Object.fromEntries(
            next.sections.flatMap((section) =>
              section.items.map((item) => [item.item_id, item.note ?? ""]),
            ),
          ),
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

  const progress = useMemo(() => {
    const items = checklist?.sections.flatMap((section) => section.items) ?? [];
    const handled = items.filter(
      (item) => item.status === "done" || item.status === "not_applicable",
    ).length;
    return {
      done: items.filter((item) => item.status === "done").length,
      notApplicable: items.filter((item) => item.status === "not_applicable").length,
      handled,
      total: items.length,
    };
  }, [checklist]);

  function applyUpdated(updated: SecurityChecklistItem) {
    setChecklist((current) =>
      current
        ? {
            ...current,
            sections: current.sections.map((section) => ({
              ...section,
              items: section.items.map((item) =>
                item.item_id === updated.item_id ? updated : item,
              ),
            })),
          }
        : current,
    );
  }

  async function changeStatus(item: SecurityChecklistItem, status: ChecklistStatus) {
    if (!checklist?.canManage) return;
    setActionError(null);
    setBusyItem(`status-${item.item_id}`);
    try {
      const updated = await api.updateChecklistItem(organizationId, item.item_id, { status });
      applyUpdated(updated);
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusyItem(null);
    }
  }

  async function saveNote(item: SecurityChecklistItem) {
    if (!checklist?.canManage) return;
    setActionError(null);
    setBusyItem(`note-${item.item_id}`);
    try {
      const draft = noteDrafts[item.item_id] ?? "";
      const updated = await api.updateChecklistItem(organizationId, item.item_id, {
        note: draft.trim() || null,
      });
      applyUpdated(updated);
      setNoteDrafts((current) => ({ ...current, [item.item_id]: updated.note ?? "" }));
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusyItem(null);
    }
  }

  const percent = progress.total === 0 ? 0 : Math.round((progress.handled / progress.total) * 100);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle role="heading" aria-level={2}>
                {t("checklist.title")}
              </CardTitle>
              <Badge variant="secondary" className="shrink-0">
                {t("checklist.selfAttested")}
              </Badge>
            </div>
            <CardDescription className="mt-1">{t("checklist.description")}</CardDescription>
            <p className="mt-1 text-xs text-muted-foreground">{t("checklist.disclaimer")}</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="print-hide"
            onClick={() => window.print()}
          >
            <Printer />
            {t("checklist.print")}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <ErrorBanner message={error} onDismiss={() => setError(null)} />
        <ErrorBanner message={actionError} onDismiss={() => setActionError(null)} />
        {loading && !checklist ? (
          <div className="flex flex-col gap-3" aria-label={t("checklist.loading")}>
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-28 w-full rounded-xl" />
            ))}
          </div>
        ) : !checklist ? null : (
          <>
            <div className="mb-4 rounded-xl border border-border bg-background p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <strong className="text-sm font-semibold">
                  {t("checklist.progress", { done: progress.handled, total: progress.total })}
                </strong>
                <span className="text-xs text-muted-foreground">
                  {t("checklist.notApplicable", { count: progress.notApplicable })}
                </span>
              </div>
              <div
                className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-label={t("checklist.title")}
                aria-valuemin={0}
                aria-valuemax={progress.total}
                aria-valuenow={progress.handled}
              >
                <div
                  className="h-full rounded-full bg-primary transition-[width]"
                  style={{ width: `${percent}%` }}
                />
              </div>
              {!checklist.canManage && (
                <p className="mt-3 text-sm text-muted-foreground">{t("checklist.readOnly")}</p>
              )}
            </div>

            <div className="flex flex-col gap-4">
              {checklist.sections.map((section) => {
                const sectionHandled = section.items.filter(
                  (item) => item.status === "done" || item.status === "not_applicable",
                ).length;
                const sectionTitleKey = `checklist.section.${section.id}.title` as MessageKey;
                const sectionDescKey = `checklist.section.${section.id}.desc` as MessageKey;
                return (
                  <section
                    key={section.id}
                    className="rounded-xl border border-border bg-background p-4"
                    aria-labelledby={`checklist-section-${section.id}`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <h3
                          id={`checklist-section-${section.id}`}
                          className="font-heading text-base font-semibold"
                        >
                          {t(sectionTitleKey)}
                        </h3>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {t(sectionDescKey)}
                        </p>
                      </div>
                      <span className="text-xs font-medium text-muted-foreground">
                        {sectionHandled} / {section.items.length}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-col gap-3">
                      {section.items.map((item) => {
                        const titleKey = `checklist.item.${item.item_id}.title` as MessageKey;
                        const whyKey = `checklist.item.${item.item_id}.why` as MessageKey;
                        const howKey = `checklist.item.${item.item_id}.how` as MessageKey;
                        const title = t(titleKey);
                        const noteDraft = noteDrafts[item.item_id] ?? "";
                        const noteDirty = noteDraft.trim() !== (item.note ?? "");
                        const savingStatus = busyItem === `status-${item.item_id}`;
                        const savingNote = busyItem === `note-${item.item_id}`;
                        return (
                          <div
                            key={item.item_id}
                            className="rounded-xl border border-border bg-card p-4"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <h4 className="text-sm font-semibold">{title}</h4>
                                <p className="mt-1 text-sm text-muted-foreground">
                                  {t(whyKey)}
                                </p>
                              </div>
                              <Select
                                value={item.status}
                                onValueChange={(value) =>
                                  void changeStatus(item, value as ChecklistStatus)
                                }
                                disabled={!checklist.canManage || savingStatus}
                              >
                                <SelectTrigger
                                  aria-label={t("checklist.statusFor", { item: title })}
                                  size="sm"
                                  className="w-44"
                                >
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {STATUSES.map((status) => (
                                    <SelectItem key={status} value={status}>
                                      {statusLabel(t, status)}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <p className="mt-2 text-sm">{t(howKey)}</p>
                            <div className="mt-3 grid gap-1.5">
                              <Label
                                htmlFor={`checklist-note-${item.item_id}`}
                                className="text-xs text-muted-foreground"
                              >
                                {t("checklist.note")}
                              </Label>
                              <Textarea
                                id={`checklist-note-${item.item_id}`}
                                aria-label={t("checklist.noteFor", { item: title })}
                                rows={2}
                                className="bg-card text-sm"
                                placeholder={t("checklist.notePlaceholder")}
                                value={noteDraft}
                                disabled={!checklist.canManage}
                                onChange={(event) =>
                                  setNoteDrafts((current) => ({
                                    ...current,
                                    [item.item_id]: event.target.value,
                                  }))
                                }
                              />
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                {item.updated_at ? (
                                  <span className="text-xs text-muted-foreground">
                                    {t("checklist.updated", {
                                      date: formatDate(item.updated_at),
                                    })}
                                  </span>
                                ) : (
                                  <span />
                                )}
                                {checklist.canManage && noteDirty && (
                                  <Button
                                    type="button"
                                    size="xs"
                                    variant="outline"
                                    disabled={savingNote || busyItem !== null}
                                    onClick={() => void saveNote(item)}
                                  >
                                    {savingNote && <Spinner />}
                                    <span className="sr-only">
                                      {t("checklist.saveNoteFor", { item: title })}
                                    </span>
                                    <span aria-hidden="true">
                                      {savingNote
                                        ? t("checklist.saving")
                                        : t("checklist.saveNote")}
                                    </span>
                                  </Button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
