import { useEffect, useState, type FormEvent } from "react";
import { Plus, Send, Trash2 } from "lucide-react";
import {
  api,
  ApiError,
  type NotificationChannel,
  type NotificationDelivery,
  type NotificationProviderInfo,
  type OrganizationPlan,
} from "../api";
import { useI18n, type MessageKey } from "../i18n";
import { AppLink } from "../lib/navigation";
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
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { ConfirmDialog, errorMessage, ErrorBanner, formatDate, StatusBadge } from "./Common";

export function NotificationsPanel({ organizationId }: { organizationId: string }) {
  const { t } = useI18n();
  const [providers, setProviders] = useState<NotificationProviderInfo[]>([]);
  const [channels, setChannels] = useState<NotificationChannel[]>([]);
  const [deliveries, setDeliveries] = useState<NotificationDelivery[]>([]);
  const [plan, setPlan] = useState<OrganizationPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [providerCode, setProviderCode] = useState("slack");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [email, setEmail] = useState("");
  const [pendingDelete, setPendingDelete] = useState<NotificationChannel | null>(null);

  const emailAllowed = plan?.features.emailAlerts === true;
  const isProviderAllowed = (provider: NotificationProviderInfo) =>
    provider.providerCode !== "email" || emailAllowed;
  const availableProviders = providers.filter(isProviderAllowed);
  const activeProviderCode = availableProviders.some(
    (provider) => provider.providerCode === providerCode,
  )
    ? providerCode
    : (availableProviders[0]?.providerCode ?? "slack");
  const selectedProvider = providers.find(
    (provider) => provider.providerCode === activeProviderCode,
  );

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const planPromise = api.getPlan(organizationId).catch(() => null);
      const [nextProviders, nextChannels, nextDeliveries, access] = await Promise.all([
        api.listNotificationProviders(organizationId),
        api.listNotificationChannels(organizationId),
        api.listNotificationDeliveries(organizationId),
        api.getNotificationAccess(organizationId),
      ]);
      setProviders(nextProviders);
      setChannels(nextChannels);
      setDeliveries(nextDeliveries);
      setCanManage(access.canManage);
      setPlan(await planPromise);
      if (!nextProviders.some((provider) => provider.providerCode === providerCode)) {
        setProviderCode(nextProviders[0]?.providerCode ?? "slack");
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizationId]);

  async function createChannel(event: FormEvent) {
    event.preventDefault();
    setActionError(null);
    setNotice(null);
    setBusy("create");
    try {
      await api.createNotificationChannel(organizationId, {
        name,
        providerCode: activeProviderCode,
        ...(activeProviderCode === "email" ? { email } : { webhookUrl }),
      });
      setName("");
      setWebhookUrl("");
      setEmail("");
      setNotice(t("notif.addedToast"));
      await load();
    } catch (err) {
      setActionError(errorMessage(err));
      if (err instanceof ApiError && err.code === "notification_channel_limit_reached") {
        await load();
      }
    } finally {
      setBusy(null);
    }
  }

  async function testChannel(channel: NotificationChannel) {
    setActionError(null);
    setNotice(null);
    setBusy(`test-${channel.id}`);
    try {
      await api.testNotificationChannel(organizationId, channel.id);
      setNotice(t("notif.testSent", { name: channel.name }));
      await load();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function toggleChannel(channel: NotificationChannel) {
    setActionError(null);
    setNotice(null);
    setBusy(`toggle-${channel.id}`);
    try {
      await api.updateNotificationChannel(organizationId, channel.id, {
        enabled: !channel.enabled,
      });
      await load();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function deleteChannel(channel: NotificationChannel) {
    setPendingDelete(null);
    setActionError(null);
    setNotice(null);
    setBusy(`delete-${channel.id}`);
    try {
      await api.deleteNotificationChannel(organizationId, channel.id);
      setNotice(t("notif.deletedToast"));
      await load();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <div className="page-grid">
        <div className="column">
          <Card>
            <CardHeader>
              <CardTitle role="heading" aria-level={2}>
                {t("notif.addTitle")}
              </CardTitle>
              <CardDescription>{t("notif.addDesc")}</CardDescription>
            </CardHeader>
            <CardContent>
              <ErrorBanner message={actionError} onDismiss={() => setActionError(null)} />
              {notice && (
                <p className="mb-3 text-sm font-medium text-[var(--hb-success)]" role="status">
                  {notice}
                </p>
              )}
              {!loading && !canManage ? (
                <div className="empty-card">
                  <p className="text-sm text-muted-foreground">{t("notif.manageNote")}</p>
                </div>
              ) : !loading && plan && channels.length >= plan.limits.notificationChannels ? (
                <div className="empty-card">
                  <p className="text-sm text-muted-foreground">
                    {t("notif.limitReached", {
                      plan: t(`plan.${plan.planCode}.name` as MessageKey),
                      limit: plan.limits.notificationChannels,
                    })}
                  </p>
                </div>
              ) : (
                <form className="flex flex-col gap-4" onSubmit={(event) => void createChannel(event)}>
                  <div className="grid gap-1.5">
                    <Label htmlFor="notification-name">{t("notif.name")}</Label>
                    <Input
                      id="notification-name"
                      required
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder={t("notif.namePlaceholder")}
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="notification-provider">{t("notif.provider")}</Label>
                    <Select value={activeProviderCode} onValueChange={setProviderCode}>
                      <SelectTrigger id="notification-provider" className="w-full">
                        <SelectValue placeholder={t("notif.selectProvider")} />
                      </SelectTrigger>
                      <SelectContent>
                        {providers.map((provider) => {
                          const locked = !isProviderAllowed(provider);
                          return (
                            <SelectItem
                              key={provider.providerCode}
                              value={provider.providerCode}
                              disabled={locked}
                            >
                              <span className="flex items-center gap-2">
                                {provider.displayName}
                                {locked && (
                                  <Badge
                                    variant="secondary"
                                    className="border-transparent bg-[var(--hb-wax)] px-1.5 py-0 text-[10px] font-semibold text-[var(--hb-link)]"
                                  >
                                    {t("plan.essential.name")}
                                  </Badge>
                                )}
                              </span>
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                    {selectedProvider && (
                      <p className="text-xs text-muted-foreground">{selectedProvider.helpText}</p>
                    )}
                    {!emailAllowed &&
                      providers.some((provider) => provider.providerCode === "email") && (
                        <AppLink
                          href="/dashboard/plan"
                          className="w-fit text-xs font-medium text-[var(--hb-link)] underline underline-offset-4"
                        >
                          {t("notif.emailUpgrade")}
                        </AppLink>
                      )}
                  </div>
                  {activeProviderCode === "email" ? (
                    <div className="grid gap-1.5">
                      <Label htmlFor="notification-email">{t("notif.email")}</Label>
                      <Input
                        id="notification-email"
                        required
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        placeholder={t("notif.emailPlaceholder")}
                      />
                    </div>
                  ) : (
                    <div className="grid gap-1.5">
                      <Label htmlFor="notification-webhook">{t("notif.webhook")}</Label>
                      <Input
                        id="notification-webhook"
                        required
                        type="password"
                        autoComplete="off"
                        value={webhookUrl}
                        onChange={(event) => setWebhookUrl(event.target.value)}
                        placeholder={
                          activeProviderCode === "discord"
                            ? "https://discord.com/api/webhooks/..."
                            : "https://hooks.slack.com/services/..."
                        }
                      />
                    </div>
                  )}
                  <Button className="w-full" type="submit" disabled={busy !== null || loading}>
                    {busy === "create" ? <Spinner /> : <Plus />}
                    {busy === "create" ? t("notif.adding") : t("notif.add")}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="column">
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <CardTitle role="heading" aria-level={2}>
                    {t("notif.channelsTitle")}
                  </CardTitle>
                  <CardDescription className="mt-1">{t("notif.channelsDesc")}</CardDescription>
                </div>
                <span className="text-sm font-medium text-muted-foreground">
                  {plan ? `${channels.length} / ${plan.limits.notificationChannels}` : channels.length}
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <ErrorBanner message={error} onDismiss={() => setError(null)} />
              {loading ? (
                <div className="flex flex-col gap-2" aria-label={t("notif.loadingChannels")}>
                  {[0, 1].map((index) => (
                    <Skeleton key={index} className="h-24 w-full rounded-xl" />
                  ))}
                </div>
              ) : channels.length === 0 ? (
                <div className="empty-card">
                  <p className="text-sm font-medium">{t("notif.emptyTitle")}</p>
                  <p className="text-sm text-muted-foreground">{t("notif.emptyDesc")}</p>
                </div>
              ) : (
                <div className="item-list">
                  {channels.map((channel) => {
                    const needsUpgrade =
                      channel.provider_code === "email" && !emailAllowed;
                    return (
                    <div
                      className="rounded-xl border border-border bg-background p-4"
                      key={channel.id}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <strong className="font-heading text-sm font-semibold">
                            {channel.name}
                          </strong>
                          <div className="text-xs text-muted-foreground">
                            {providers.find(
                              (provider) => provider.providerCode === channel.provider_code,
                            )?.displayName ?? channel.provider_code}{" "}
                            · {channel.destination}
                          </div>
                          {needsUpgrade && (
                            <AppLink
                              href="/dashboard/plan"
                              className="mt-1 w-fit text-xs font-medium text-[var(--hb-link)] underline underline-offset-4"
                            >
                              {t("notif.emailNeedsEssential")}
                            </AppLink>
                          )}
                        </div>
                        <StatusBadge status={channel.enabled ? "active" : "disabled"} />
                      </div>
                      {canManage && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          type="button"
                          disabled={busy !== null || needsUpgrade}
                          onClick={() => void testChannel(channel)}
                        >
                          {busy === `test-${channel.id}` ? <Spinner /> : <Send />}
                          {busy === `test-${channel.id}` ? t("notif.sending") : t("notif.sendTest")}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          type="button"
                          disabled={busy !== null || (needsUpgrade && !channel.enabled)}
                          onClick={() => void toggleChannel(channel)}
                        >
                          {busy === `toggle-${channel.id}` && <Spinner />}
                          {channel.enabled ? t("notif.disable") : t("notif.enable")}
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          type="button"
                          disabled={busy !== null}
                          onClick={() => setPendingDelete(channel)}
                        >
                          {busy === `delete-${channel.id}` ? <Spinner /> : <Trash2 />}
                          {t("notif.delete")}
                        </Button>
                      </div>
                      )}
                    </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle role="heading" aria-level={2}>
                {t("notif.recentTitle")}
              </CardTitle>
              <CardDescription className="mt-1">{t("notif.recentDesc")}</CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <Skeleton className="h-20 w-full rounded-xl" />
              ) : deliveries.length === 0 ? (
                <div className="empty-card">
                  <p className="text-sm text-muted-foreground">{t("notif.noDeliveries")}</p>
                </div>
              ) : (
                <div className="item-list">
                  {deliveries.slice(0, 20).map((delivery) => (
                    <div
                      className="flex items-start justify-between gap-3 rounded-xl border border-border bg-background px-3 py-2"
                      key={delivery.id}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium">
                          {delivery.channel_name ?? delivery.destination}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {delivery.event_id ? t("notif.decoyActivity") : t("notif.testNotification")}{" "}
                          · {formatDate(delivery.created_at)} ·{" "}
                          {t("notif.attempts", { count: delivery.attempts })}
                        </div>
                        {delivery.last_error && (
                          <div className="mt-1 text-xs text-[var(--hb-danger)]">
                            {delivery.last_error}
                          </div>
                        )}
                      </div>
                      <StatusBadge status={delivery.status} />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title={t("notif.confirmDeleteTitle")}
        description={
          pendingDelete
            ? t("notif.confirmDeleteDesc", { name: pendingDelete.name })
            : ""
        }
        confirmLabel={t("notif.confirmDelete")}
        busy={busy !== null}
        danger
        onConfirm={() => {
          if (pendingDelete) void deleteChannel(pendingDelete);
        }}
      />
    </>
  );
}
