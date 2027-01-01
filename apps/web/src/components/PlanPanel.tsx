import { useEffect, useState } from "react";
import {
  BellRing,
  Check,
  CreditCard,
  Download,
  ExternalLink,
  History,
  KeyRound,
  Mail,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { api, type TenantPlan } from "../api";
import { localeTag, useI18n, type MessageKey } from "../i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { errorMessage, ErrorBanner, formatDate } from "./Common";

const CHECKOUT_REDIRECT_HOSTS = ["checkout.stripe.com"] as const;
const PORTAL_REDIRECT_HOSTS = ["billing.stripe.com"] as const;

function safeBillingRedirect(
  raw: string,
  allowedHosts: readonly string[],
): string | null {
  try {
    const url = new URL(raw);
    if (
      url.protocol !== "https:" ||
      url.username !== "" ||
      url.password !== "" ||
      url.port !== "" ||
      !allowedHosts.includes(url.hostname)
    ) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

const CONTACT_EMAIL = "info@honingbee.com";

function formatPrice(cents: number, currency: string, locale: "en" | "nl"): string {
  return new Intl.NumberFormat(localeTag(locale), {
    style: "currency",
    currency: currency.toUpperCase(),
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

export function PlanPanel({ organizationId }: { organizationId: string }) {
  const { t, locale } = useI18n();
  const [plan, setPlan] = useState<TenantPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<"monthly" | "yearly" | "portal" | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    setLoading(true);
    setError(null);
    const currentUrl = new URL(window.location.href);
    const returnState = currentUrl.searchParams.get("billing");
    if (returnState) {
      currentUrl.searchParams.delete("billing");
      window.history.replaceState(
        {},
        "",
        `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`,
      );
    }
    if (returnState === "success") setNotice(t("plan.returnSuccess"));
    else if (returnState === "cancelled") setNotice(t("plan.returnCancelled"));
    else if (returnState === "portal") setNotice(t("plan.returnPortal"));
    else setNotice(null);

    const load = async () => {
      try {
        const next = await api.getPlan(organizationId);
        if (cancelled) return;
        setPlan(next);
        if (returnState === "success" && next.planCode === "free" && timer === undefined) {
          timer = window.setTimeout(() => void load(), 3000);
        }
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [organizationId, t]);

  async function startCheckout(interval: "monthly" | "yearly") {
    setError(null);
    setNotice(null);
    setBusy(interval);
    try {
      const { url } = await api.createBillingCheckout(organizationId, interval);
      const safeUrl = safeBillingRedirect(url, CHECKOUT_REDIRECT_HOSTS);
      if (!safeUrl) {
        setError(t("error.billing_redirect_invalid"));
        return;
      }
      window.location.assign(safeUrl);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function manageBilling() {
    setError(null);
    setNotice(null);
    setBusy("portal");
    try {
      const { url } = await api.createBillingPortal(organizationId);
      const safeUrl = safeBillingRedirect(url, PORTAL_REDIRECT_HOSTS);
      if (!safeUrl) {
        setError(t("error.billing_redirect_invalid"));
        return;
      }
      window.location.assign(safeUrl);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  const planNameKey = plan ? (`plan.${plan.planCode}.name` as MessageKey) : null;
  const yearlySavingsCents = plan
    ? plan.pricing.monthlyAmountCents * 12 - plan.pricing.yearlyAmountCents
    : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {t("plan.title")}
        </CardTitle>
        <CardDescription className="mt-1">{t("plan.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <ErrorBanner message={error} onDismiss={() => setError(null)} />
        {notice && (
          <p className="mb-3 text-sm font-medium text-[var(--hb-success)]" role="status">
            {notice}
          </p>
        )}
        {loading && !plan ? (
          <div className="flex flex-col gap-3" aria-label={t("plan.loading")}>
            <Skeleton className="h-36 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
        ) : plan && planNameKey ? (
          <>
          <div className="page-grid">
            <div className="column">
              <div className="rounded-xl border border-border bg-background p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-medium text-muted-foreground">
                      {t("plan.current")}
                    </span>
                    <h3 className="font-heading text-xl font-semibold">
                      {t(planNameKey)}
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {t(`plan.status.${plan.status}` as MessageKey)}
                      {plan.currentPeriodEnd && plan.source === "billing"
                        ? ` · ${t("plan.renews", {
                            date: formatDate(plan.currentPeriodEnd),
                          })}`
                        : ""}
                    </p>
                  </div>
                  <Badge variant="secondary" className="shrink-0 bg-primary/30 text-foreground">
                    {t(planNameKey)}
                  </Badge>
                </div>

                <Separator className="my-4" />
                <h4 className="text-sm font-semibold">{t("plan.limitsTitle")}</h4>
                <ItemGroup className="mt-3 gap-2">
                  <Item variant="outline" size="xs">
                    <ItemMedia variant="icon">
                      <KeyRound />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{t("plan.decoysTitle")}</ItemTitle>
                      <ItemDescription>
                        {t("plan.decoysUsage", {
                          used: plan.usage.decoys,
                          limit: plan.limits.decoys,
                        })}
                      </ItemDescription>
                    </ItemContent>
                  </Item>
                  <Item variant="outline" size="xs">
                    <ItemMedia variant="icon">
                      <BellRing />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{t("plan.channelsTitle")}</ItemTitle>
                      <ItemDescription>
                        {t("plan.channelsUsage", {
                          used: plan.usage.notificationChannels,
                          limit: plan.limits.notificationChannels,
                        })}
                      </ItemDescription>
                    </ItemContent>
                  </Item>
                  <Item variant="outline" size="xs">
                    <ItemMedia variant="icon">
                      <History />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{t("plan.historyTitle")}</ItemTitle>
                      <ItemDescription>
                        {t("plan.historyDays", {
                          days: plan.limits.activityRetentionDays,
                        })}
                      </ItemDescription>
                    </ItemContent>
                  </Item>
                  <Item variant="outline" size="xs">
                    <ItemMedia variant="icon">
                      <Download />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{t("plan.exportCsv")}</ItemTitle>
                      <ItemDescription>
                        {plan.features.activityExport
                          ? t("plan.included")
                          : t("plan.notIncluded")}
                      </ItemDescription>
                    </ItemContent>
                  </Item>
                  <Item variant="outline" size="xs">
                    <ItemMedia variant="icon">
                      <Mail />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{t("plan.emailAlertsTitle")}</ItemTitle>
                      <ItemDescription>
                        {plan.features.emailAlerts
                          ? t("plan.included")
                          : t("plan.notIncluded")}
                      </ItemDescription>
                    </ItemContent>
                  </Item>
                  <Item variant="outline" size="xs">
                    <ItemMedia variant="icon">
                      <ShieldAlert />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>{t("plan.investigationsTitle")}</ItemTitle>
                      <ItemDescription>
                        {plan.features.investigations
                          ? t("plan.included")
                          : t("plan.notIncluded")}
                      </ItemDescription>
                    </ItemContent>
                  </Item>
                </ItemGroup>
              </div>
            </div>

            <div className="column">
              {plan.planCode === "free" ? (
                <div className="upgrade-card">
                  <div className="upgrade-card-glow" aria-hidden="true" />
                  <div className="relative flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="upgrade-kicker">
                        <Sparkles className="size-3.5" />
                        {t("plan.upgradeKicker")}
                      </span>
                      <h3 className="mt-2 font-heading text-xl font-semibold">
                        {t("plan.upgradeTitle")}
                      </h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {t("plan.upgradeDesc")}
                      </p>
                    </div>
                    <Badge className="shrink-0 border-transparent bg-[var(--hb-text)] text-white">
                      {t("plan.upgradeBadge")}
                    </Badge>
                  </div>

                  <ul className="upgrade-benefits">
                    <li className="upgrade-benefit-highlight">
                      <Check className="size-4 shrink-0 text-[var(--hb-success)]" />
                      <span>
                        <strong>
                          {t("plan.upgradeDecoyBenefit", {
                            from: plan.limits.decoys,
                          })}
                        </strong>
                      </span>
                    </li>
                    <li>
                      <Check className="size-4 shrink-0 text-[var(--hb-success)]" />
                      <span>{t("plan.upgradeChannelsBenefit")}</span>
                    </li>
                    <li>
                      <Check className="size-4 shrink-0 text-[var(--hb-success)]" />
                      <span>{t("plan.upgradeHistoryBenefit")}</span>
                    </li>
                    <li>
                      <Check className="size-4 shrink-0 text-[var(--hb-success)]" />
                      <span>{t("plan.upgradeExportBenefit")}</span>
                    </li>
                    <li>
                      <Check className="size-4 shrink-0 text-[var(--hb-success)]" />
                      <span>{t("plan.upgradeInvestigationsBenefit")}</span>
                    </li>
                  </ul>

                  <div className="upgrade-price-block">
                    <p className="text-lg font-semibold">
                      {t("plan.priceMonthly", {
                        price: formatPrice(
                          plan.pricing.monthlyAmountCents,
                          plan.pricing.currency,
                          locale,
                        ),
                      })}
                      <span className="mx-1.5 text-muted-foreground">·</span>
                      <span className="font-normal text-muted-foreground">
                        {t("plan.priceYearly", {
                          price: formatPrice(
                            plan.pricing.yearlyAmountCents,
                            plan.pricing.currency,
                            locale,
                          ),
                        })}
                      </span>
                    </p>
                    {yearlySavingsCents > 0 && (
                      <p className="mt-1 text-xs font-medium text-[var(--hb-success)]">
                        {t("plan.upgradeYearlySavings", {
                          amount: formatPrice(
                            yearlySavingsCents,
                            plan.pricing.currency,
                            locale,
                          ),
                        })}
                      </p>
                    )}
                  </div>

                  {plan.canManageBilling ? (
                    plan.billingAvailable ? (
                      <div className="mt-4 flex flex-wrap gap-2">
                        <Button
                          type="button"
                          disabled={busy !== null}
                          onClick={() => void startCheckout("yearly")}
                        >
                          {busy === "yearly" ? <Spinner /> : <CreditCard />}
                          {t("plan.upgradeYearly")}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={busy !== null}
                          onClick={() => void startCheckout("monthly")}
                        >
                          {busy === "monthly" ? <Spinner /> : <CreditCard />}
                          {t("plan.upgradeMonthly")}
                        </Button>
                      </div>
                    ) : (
                      <p className="mt-3 text-sm text-muted-foreground">
                        {t("plan.billingUnavailable")}
                      </p>
                    )
                  ) : (
                    <p className="mt-3 text-sm text-muted-foreground">
                      {t("plan.readOnly")}
                    </p>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-border bg-background p-4">
                  {plan.source === "billing" ? (
                    plan.canManageBilling ? (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={busy !== null}
                        onClick={() => void manageBilling()}
                      >
                        {busy === "portal" ? <Spinner /> : <ExternalLink />}
                        {t("plan.manageBilling")}
                      </Button>
                    ) : (
                      <p className="text-sm text-muted-foreground">{t("plan.readOnly")}</p>
                    )
                  ) : (
                    <p className="text-sm text-muted-foreground">{t("plan.adminAssigned")}</p>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-4">
            <div>
              <h3 className="font-heading text-base font-semibold">
                {t("plan.contactTitle")}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">{t("plan.contactDesc")}</p>
            </div>
            <Button asChild variant="outline">
              <a
                href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(t("plan.contactSubject"))}`}
              >
                <Mail />
                {t("plan.contactCta")}
              </a>
            </Button>
          </div>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
