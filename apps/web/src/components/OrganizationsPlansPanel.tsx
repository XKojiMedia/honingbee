import { useEffect, useState } from "react";
import {
  api,
  type PlanCode,
  type PlatformOrganizationPlan,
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
import { errorMessage, ErrorBanner } from "./Common";

const PLAN_CODES: PlanCode[] = ["free", "essential"];

export function OrganizationsPlansPanel() {
  const { t } = useI18n();
  const [organizations, setOrganizations] = useState<PlatformOrganizationPlan[]>([]);
  const [drafts, setDrafts] = useState<Record<string, PlanCode>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .listAdminOrganizations()
      .then((list) => {
        if (!cancelled) setOrganizations(list);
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
  }, []);

  async function savePlan(organization: PlatformOrganizationPlan) {
    const planCode = drafts[organization.organizationId] ?? organization.planCode;
    if (planCode === organization.planCode) return;
    setError(null);
    setNotice(null);
    setBusy(organization.organizationId);
    try {
      const updated = await api.updateOrganizationPlan(
        organization.organizationId,
        planCode,
      );
      setOrganizations((current) =>
        current.map((item) =>
          item.organizationId === updated.organizationId ? updated : item,
        ),
      );
      setDrafts((current) => {
        const next = { ...current };
        delete next[organization.organizationId];
        return next;
      });
      setNotice(t("admin.planSaved"));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {t("admin.organizationsTitle")}
        </CardTitle>
        <CardDescription className="mt-1">{t("admin.organizationsDesc")}</CardDescription>
      </CardHeader>
      <CardContent>
        <ErrorBanner message={error} onDismiss={() => setError(null)} />
        {notice && (
          <p className="mb-3 text-sm font-medium text-[var(--hb-success)]" role="status">
            {notice}
          </p>
        )}
        {loading ? (
          <div className="flex flex-col gap-3" aria-label={t("admin.organizationsLoading")}>
            {[0, 1].map((index) => (
              <div key={index} className="rounded-xl border border-border bg-background p-4">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="mt-2 h-3 w-64" />
              </div>
            ))}
          </div>
        ) : organizations.length === 0 ? (
          <div className="empty-card">
            <p className="text-sm text-muted-foreground">{t("admin.organizationsEmpty")}</p>
          </div>
        ) : (
          <div className="item-list">
            {organizations.map((organization) => {
              const draft = drafts[organization.organizationId] ?? organization.planCode;
              const saving = busy === organization.organizationId;
              return (
                <div
                  key={organization.organizationId}
                  className="rounded-xl border border-border bg-background p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <strong className="font-heading text-sm font-semibold">
                        {organization.organizationName}
                      </strong>
                      <div className="text-xs text-muted-foreground">
                        {organization.organizationSlug}
                      </div>
                    </div>
                    <span className="text-xs font-medium text-muted-foreground">
                      {t(`plan.${organization.planCode}.name` as MessageKey)}
                    </span>
                  </div>
                  <dl className="meta-grid compact mt-3">
                    <div>
                      <dt>{t("admin.planLimits", {
                        decoys: organization.limits.decoys,
                        channels: organization.limits.notificationChannels,
                        days: organization.limits.activityRetentionDays,
                      })}</dt>
                    </div>
                    <div>
                      <dt>{t("admin.planUsage", {
                        decoys: organization.usage.decoys,
                        channels: organization.usage.notificationChannels,
                      })}</dt>
                    </div>
                  </dl>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Label
                      htmlFor={`organization-plan-${organization.organizationId}`}
                      className="text-xs font-medium text-muted-foreground"
                    >
                      {t("admin.organizationPlan")}
                    </Label>
                    <Select
                      value={draft}
                      onValueChange={(value) =>
                        setDrafts((current) => ({
                          ...current,
                          [organization.organizationId]: value as PlanCode,
                        }))
                      }
                    >
                      <SelectTrigger
                        id={`organization-plan-${organization.organizationId}`}
                        size="sm"
                        className="w-40"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PLAN_CODES.map((code) => (
                          <SelectItem key={code} value={code}>
                            {t(`plan.${code}.name` as MessageKey)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      size="sm"
                      disabled={saving || draft === organization.planCode}
                      onClick={() => void savePlan(organization)}
                    >
                      {saving && <Spinner />}
                      {saving ? t("admin.savingPlan") : t("admin.savePlan")}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
