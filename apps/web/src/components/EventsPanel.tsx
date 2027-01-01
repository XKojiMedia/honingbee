import { useEffect, useMemo, useState } from "react";
import { Download, RefreshCw, Search } from "lucide-react";
import { api, type SecurityEvent } from "../api";
import { getCurrentLocaleTag, useI18n } from "../i18n";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { errorMessage, CopyButton, ErrorBanner, formatDate, StatusBadge } from "./Common";
import { buildActivityPrompt } from "../lib/agentPrompts";

const AUTO_REFRESH_MS = 30_000;

function serviceLabel(service: string | null): string | null {
  if (!service) return null;
  if (service.endsWith(".amazonaws.com")) {
    const name = service.slice(0, -".amazonaws.com".length).split(".")[0] ?? "";
    return name.toUpperCase();
  }
  return service;
}

export function EventsPanel({ organizationId }: { organizationId: string }) {
  const { t, locale } = useI18n();
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState("all");
  const [query, setQuery] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  async function load(options: { silent?: boolean } = {}) {
    if (options.silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const next = await api.listEvents(organizationId);
      setEvents(next);
      setLastUpdated(new Date());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  async function exportCsv() {
    setError(null);
    setExporting(true);
    try {
      const csv = await api.exportEventsCsv(organizationId);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `honingbee-activity-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizationId]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void load({ silent: true });
      }
    }, AUTO_REFRESH_MS);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizationId]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return events.filter((event) => {
      if (outcome !== "all" && (event.outcome ?? "unknown") !== outcome) return false;
      if (!needle) return true;
      return [
        event.operation,
        event.service,
        event.honeytoken_name,
        event.access_key_id,
        event.source_ip,
        event.region,
        event.error_code,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle));
    });
  }, [events, outcome, query]);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle role="heading" aria-level={2}>
              {t("activity.title")}
            </CardTitle>
            <CardDescription className="mt-1">{t("activity.description")}</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton
              value={buildActivityPrompt(locale, filtered)}
              label={t("agentPrompt.copy")}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={exporting}
              onClick={() => void exportCsv()}
            >
              {exporting ? <Spinner /> : <Download />}
              {exporting ? t("activity.exporting") : t("activity.export")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={refreshing}
              onClick={() => void load({ silent: true })}
            >
              {refreshing ? <Spinner /> : <RefreshCw />}
              {refreshing ? t("activity.refreshing") : t("activity.refresh")}
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <div className="events-toolbar">
          <div className="relative min-w-[220px] flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              id="activity-search"
              aria-label={t("activity.searchLabel")}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("activity.search")}
              className="bg-card pl-9"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {t("activity.result")}
            </span>
            <Select value={outcome} onValueChange={setOutcome}>
              <SelectTrigger aria-label={t("activity.result")} size="sm" className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("activity.allResults")}</SelectItem>
                <SelectItem value="success">{t("activity.succeeded")}</SelectItem>
                <SelectItem value="failure">{t("activity.failed")}</SelectItem>
                <SelectItem value="unknown">{t("activity.unknown")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <span className="events-count text-xs text-muted-foreground">
            {t("activity.count", { filtered: filtered.length, total: events.length })}
            {lastUpdated
              ? ` · ${t("activity.updated", {
                  time: lastUpdated.toLocaleTimeString(getCurrentLocaleTag()),
                })}`
              : ""}
          </span>
        </div>

        <ErrorBanner message={error} onDismiss={() => setError(null)} />
        {loading && events.length === 0 ? (
          <div className="flex flex-col gap-3" aria-label={t("activity.loading")}>
            {[0, 1, 2].map((index) => (
              <div key={index} className="rounded-xl border border-border bg-background p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-2">
                    <Skeleton className="h-4 w-44" />
                    <Skeleton className="h-3 w-56" />
                  </div>
                  <Skeleton className="h-5 w-16 rounded-full" />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-4">
                  {[0, 1, 2, 3].map((cell) => (
                    <div key={cell} className="flex flex-col gap-1.5">
                      <Skeleton className="h-3 w-16" />
                      <Skeleton className="h-4 w-24" />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="empty-card">
            <p className="text-sm font-medium">{t("activity.emptyTitle")}</p>
            <p className="text-sm text-muted-foreground">{t("activity.emptyDesc")}</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-card">
            <p className="text-sm text-muted-foreground">{t("activity.emptyFiltered")}</p>
          </div>
        ) : (
          <div className="item-list">
            {filtered.map((event) => {
              const service = serviceLabel(event.service);
              return (
                <div
                  className="rounded-xl border border-border bg-background p-4 transition-colors hover:border-[#cfc4b2]"
                  key={event.id}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <strong className="font-heading text-sm font-semibold">
                        {event.operation ?? t("activity.unknownAction")}
                        {service ? ` · ${service}` : ""}
                      </strong>
                      <div className="text-xs text-muted-foreground">
                        {event.honeytoken_name ?? t("activity.unknownDecoy")} ·{" "}
                        {formatDate(event.occurred_at)}
                      </div>
                    </div>
                    {event.outcome && <StatusBadge status={event.outcome} />}
                  </div>
                  <dl className="meta-grid compact">
                    <div>
                      <dt>{t("activity.keyId")}</dt>
                      <dd>
                        <code>{event.access_key_id ?? "—"}</code>
                      </dd>
                    </div>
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
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
