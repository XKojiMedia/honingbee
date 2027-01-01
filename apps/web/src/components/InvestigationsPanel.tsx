import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import {
  api,
  type InvestigationClassification,
  type InvestigationDetail,
  type InvestigationListItem,
  type InvestigationStatus,
  type OrganizationPlan,
} from "../api";
import { useI18n, type MessageKey } from "../i18n";
import { AppLink } from "../lib/navigation";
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
import { errorMessage, ErrorBanner, formatDate, StatusBadge } from "./Common";

const STATUSES: InvestigationStatus[] = ["open", "investigating", "resolved", "dismissed"];
const CLASSIFICATIONS: InvestigationClassification[] = [
  "credential_exposure",
  "test",
  "false_positive",
  "other",
];
const UNSET_CLASSIFICATION = "__unset__";

const SEVERITY_TONES: Record<string, string> = {
  critical: "bg-[var(--hb-danger-bg)] text-[var(--hb-danger)]",
  high: "bg-[var(--hb-warn-bg)] text-[var(--hb-link)]",
  medium: "bg-[var(--hb-wax)] text-[var(--hb-link)]",
  low: "bg-muted text-muted-foreground",
};

export function InvestigationsPanel({ organizationId }: { organizationId: string }) {
  const { t } = useI18n();
  const [investigations, setInvestigations] = useState<InvestigationListItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<InvestigationDetail | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | InvestigationStatus>("all");
  const [loading, setLoading] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [plan, setPlan] = useState<OrganizationPlan | null>(null);
  const [planLoaded, setPlanLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setPlanLoaded(false);
    setPlan(null);
    api
      .getPlan(organizationId)
      .then((next) => {
        if (!cancelled) setPlan(next);
      })
      .catch(() => {
        if (!cancelled) setPlan(null);
      })
      .finally(() => {
        if (!cancelled) setPlanLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  async function loadList(options: { silent?: boolean } = {}) {
    if (options.silent) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const list = await api.listInvestigations(
        organizationId,
        statusFilter === "all" ? undefined : statusFilter,
      );
      setInvestigations(list);
      setSelectedId((current) => {
        if (current && list.some((item) => item.id === current)) return current;
        return list[0]?.id ?? null;
      });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    if (!planLoaded) return;
    if (plan && !plan.features.investigations) {
      setInvestigations([]);
      setSelectedId(null);
      setDetail(null);
      setError(null);
      setLoading(false);
      return;
    }
    void loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizationId, statusFilter, planLoaded, plan]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setLoadingDetail(true);
    setActionError(null);
    setNotice(null);
    api
      .getInvestigation(organizationId, selectedId)
      .then((next) => {
        if (cancelled) return;
        setDetail(next);
        setNotes(next.description ?? "");
      })
      .catch((err) => {
        if (!cancelled) setActionError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [organizationId, selectedId]);

  async function updateInvestigation(
    patch: Parameters<typeof api.updateInvestigation>[2],
    savingKey: string,
  ) {
    if (!detail) return;
    setActionError(null);
    setNotice(null);
    setSaving(savingKey);
    try {
      const updated = await api.updateInvestigation(organizationId, detail.id, patch);
      setDetail(updated);
      setNotes(updated.description ?? "");
      setNotice(t("investigation.saved"));
      await loadList({ silent: true });
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setSaving(null);
    }
  }

  const notesDirty = detail ? notes.trim() !== (detail.description ?? "").trim() : false;

  if (planLoaded && plan && !plan.features.investigations) {
    return (
      <div className="page-grid">
        <div className="column">
          <Card>
            <CardHeader>
              <CardTitle role="heading" aria-level={2}>
                {t("investigation.title")}
              </CardTitle>
              <CardDescription className="mt-1">
                {t("investigation.upgradeTitle")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                {t("investigation.upgradeDesc")}
              </p>
              <Button asChild className="mt-4">
                <AppLink href="/dashboard/plan">{t("investigation.upgradeCta")}</AppLink>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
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
                    {t("investigation.title")}
                  </CardTitle>
                  <CardDescription className="mt-1">
                    {t("investigation.description")}
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={refreshing || loading}
                  onClick={() => void loadList({ silent: true })}
                >
                  {refreshing ? <Spinner /> : <RefreshCw />}
                  {t("activity.refresh")}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">{t("investigation.listDesc")}</p>
                <Select
                  value={statusFilter}
                  onValueChange={(value) =>
                    setStatusFilter(value as "all" | InvestigationStatus)
                  }
                >
                  <SelectTrigger
                    aria-label={t("investigation.filter")}
                    size="sm"
                    className="w-40"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("investigation.allStatuses")}</SelectItem>
                    {STATUSES.map((status) => (
                      <SelectItem key={status} value={status}>
                        {t(`status.${status}` as MessageKey)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <ErrorBanner message={error} onDismiss={() => setError(null)} />
              {loading ? (
                <div className="flex flex-col gap-2" aria-label={t("investigation.loading")}>
                  {[0, 1, 2].map((index) => (
                    <Skeleton key={index} className="h-20 w-full rounded-xl" />
                  ))}
                </div>
              ) : investigations.length === 0 ? (
                <div className="empty-card">
                  <p className="text-sm font-medium">{t("investigation.emptyTitle")}</p>
                  <p className="text-sm text-muted-foreground">
                    {statusFilter === "all"
                      ? t("investigation.emptyDesc")
                      : t("investigation.emptyFiltered")}
                  </p>
                </div>
              ) : (
                <div className="item-list">
                  {investigations.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`list-item ${item.id === selectedId ? "selected" : ""}`}
                      onClick={() => setSelectedId(item.id)}
                    >
                      <span className="list-item-title">{item.title}</span>
                      <StatusBadge status={item.status} />
                      <span className="list-item-sub">
                        {t("investigation.eventsCount", { count: item.event_count })}
                        {item.last_event_at
                          ? ` · ${t("investigation.lastActivity", {
                              date: formatDate(item.last_event_at),
                            })}`
                          : ""}
                      </span>
                      <span className="flex flex-wrap gap-1.5">
                        <Badge
                          variant="secondary"
                          className={`border-transparent text-[10px] font-semibold capitalize ${SEVERITY_TONES[item.severity] ?? ""}`}
                        >
                          {t(`severity.${item.severity}` as MessageKey)}
                        </Badge>
                        <Badge variant="secondary" className="border-transparent text-[10px]">
                          {t("investigation.confidence")}:{" "}
                          {t(`confidence.${item.confidence}` as MessageKey)}
                        </Badge>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="column">
          {!selectedId ? (
            <Card className="empty-card">
              <CardContent>
                <CardTitle role="heading" aria-level={2} className="mb-1">
                  {t("investigation.selectTitle")}
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  {t("investigation.selectDesc")}
                </p>
              </CardContent>
            </Card>
          ) : loadingDetail && !detail ? (
            <Card aria-label={t("investigation.loadingDetail")}>
              <CardHeader>
                <Skeleton className="h-6 w-64" />
                <Skeleton className="h-4 w-40" />
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <Skeleton className="h-24 w-full rounded-xl" />
                <Skeleton className="h-32 w-full rounded-xl" />
              </CardContent>
            </Card>
          ) : detail ? (
            <>
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle role="heading" aria-level={2} className="break-words">
                        {detail.title}
                      </CardTitle>
                      <CardDescription className="mt-1">
                        {detail.honeytoken_name ?? t("activity.unknownDecoy")} ·{" "}
                        {t("investigation.opened")} {formatDate(detail.opened_at)}
                      </CardDescription>
                    </div>
                    <StatusBadge status={detail.status} />
                  </div>
                </CardHeader>
                <CardContent>
                  <ErrorBanner
                    message={actionError}
                    onDismiss={() => setActionError(null)}
                  />
                  {notice && (
                    <p
                      className="mb-3 text-sm font-medium text-[var(--hb-success)]"
                      role="status"
                    >
                      {notice}
                    </p>
                  )}
                  {!detail.canManage && (
                    <p className="mb-3 text-sm text-muted-foreground">
                      {t("investigation.readOnly")}
                    </p>
                  )}
                  <dl className="meta-grid">
                    <div>
                      <dt>{t("investigation.severity")}</dt>
                      <dd>
                        <Badge
                          variant="secondary"
                          className={`border-transparent capitalize ${SEVERITY_TONES[detail.severity] ?? ""}`}
                        >
                          {t(`severity.${detail.severity}` as MessageKey)}
                        </Badge>
                      </dd>
                    </div>
                    <div>
                      <dt>{t("investigation.confidence")}</dt>
                      <dd>{t(`confidence.${detail.confidence}` as MessageKey)}</dd>
                    </div>
                    <div>
                      <dt>{t("investigation.updated")}</dt>
                      <dd>{formatDate(detail.updated_at)}</dd>
                    </div>
                    <div>
                      <dt>{t("investigation.resolved")}</dt>
                      <dd>{detail.resolved_at ? formatDate(detail.resolved_at) : "—"}</dd>
                    </div>
                  </dl>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="grid gap-1.5">
                      <Label htmlFor="investigation-status">
                        {t("investigation.status")}
                      </Label>
                      <Select
                        value={detail.status}
                        disabled={!detail.canManage || saving !== null}
                        onValueChange={(value) =>
                          void updateInvestigation(
                            { status: value as InvestigationStatus },
                            "status",
                          )
                        }
                      >
                        <SelectTrigger id="investigation-status" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {STATUSES.map((status) => (
                            <SelectItem key={status} value={status}>
                              {t(`status.${status}` as MessageKey)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="investigation-classification">
                        {t("investigation.classification")}
                      </Label>
                      <Select
                        value={detail.classification ?? UNSET_CLASSIFICATION}
                        disabled={!detail.canManage || saving !== null}
                        onValueChange={(value) =>
                          void updateInvestigation(
                            {
                              classification:
                                value === UNSET_CLASSIFICATION
                                  ? null
                                  : (value as InvestigationClassification),
                            },
                            "classification",
                          )
                        }
                      >
                        <SelectTrigger id="investigation-classification" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={UNSET_CLASSIFICATION}>
                            {t("investigation.classification.none")}
                          </SelectItem>
                          {CLASSIFICATIONS.map((classification) => (
                            <SelectItem key={classification} value={classification}>
                              {t(
                                `investigation.classification.${classification}` as MessageKey,
                              )}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-1.5">
                    <Label htmlFor="investigation-notes">
                      {t("investigation.notes")}
                    </Label>
                    <Textarea
                      id="investigation-notes"
                      rows={4}
                      value={notes}
                      disabled={!detail.canManage || saving !== null}
                      placeholder={t("investigation.notesPlaceholder")}
                      onChange={(event) => setNotes(event.target.value)}
                    />
                    {detail.canManage && (
                      <div className="flex justify-end">
                        <Button
                          type="button"
                          size="sm"
                          disabled={!notesDirty || saving !== null}
                          onClick={() =>
                            void updateInvestigation(
                              { description: notes.trim() || null },
                              "notes",
                            )
                          }
                        >
                          {saving === "notes" && <Spinner />}
                          {saving === "notes"
                            ? t("investigation.saving")
                            : t("investigation.saveNotes")}
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle role="heading" aria-level={3}>
                    {t("investigation.timelineTitle")}
                  </CardTitle>
                  <CardDescription className="mt-1">
                    {t("investigation.timelineDesc")}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {detail.events_truncated && (
                    <p className="mb-3 text-xs text-muted-foreground">
                      {t("investigation.timelineTruncated", {
                        shown: detail.events.length,
                        total: detail.event_count,
                      })}
                    </p>
                  )}
                  {detail.events.length === 0 ? (
                    <div className="empty-card">
                      <p className="text-sm text-muted-foreground">
                        {t("investigation.noEvents")}
                      </p>
                    </div>
                  ) : (
                    <div className="item-list">
                      {detail.events.map((event) => (
                        <div
                          key={event.id}
                          className="rounded-xl border border-border bg-background p-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <strong className="text-sm font-semibold">
                                {event.operation ?? t("activity.unknownAction")}
                                {event.service ? ` · ${event.service}` : ""}
                              </strong>
                              <div className="text-xs text-muted-foreground">
                                {formatDate(event.occurred_at)}
                                {event.relationship
                                  ? ` · ${
                                      event.relationship === "triggered"
                                        ? t("investigation.triggered")
                                        : t("investigation.related")
                                    }`
                                  : ""}
                              </div>
                            </div>
                            {event.outcome && <StatusBadge status={event.outcome} />}
                          </div>
                          <dl className="meta-grid compact">
                            <div>
                              <dt>{t("activity.ip")}</dt>
                              <dd>{event.source_ip ?? "—"}</dd>
                            </div>
                            <div>
                              <dt>{t("activity.region")}</dt>
                              <dd>{event.region ?? "—"}</dd>
                            </div>
                            <div>
                              <dt>{t("activity.error")}</dt>
                              <dd>{event.error_code ?? "—"}</dd>
                            </div>
                          </dl>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          ) : null}
        </div>
      </div>
    </>
  );
}
