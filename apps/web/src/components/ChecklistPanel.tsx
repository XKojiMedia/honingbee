import { useEffect, useMemo, useState } from "react";
import { Building2, Printer } from "lucide-react";
import {
  api,
  type ChecklistStatus,
  type OrganizationSecurityProfile,
  type SecurityChecklist,
  type SecurityChecklistItem,
  type UpdateOrganizationSecurityProfileInput,
} from "../api";
import { useI18n, type MessageKey } from "../i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { errorMessage, CopyButton, ErrorBanner, formatDate } from "./Common";
import { buildChecklistPrompt } from "../lib/agentPrompts";

const STATUSES: ChecklistStatus[] = ["todo", "in_progress", "done", "not_applicable"];
const UNSET_SELECT_VALUE = "__unset__";

const PROFILE_SECTORS = [
  "technology",
  "professional_services",
  "retail_ecommerce",
  "healthcare",
  "manufacturing",
  "construction",
  "hospitality",
  "education",
  "financial",
  "transport_logistics",
  "other",
  "unsure",
] as const;
const PROFILE_EMPLOYEE_BANDS = ["1-9", "10-49", "50-249", "250+", "unsure"] as const;
const PROFILE_TOOLS = [
  "microsoft_365",
  "google_workspace",
  "aws",
  "developer_ci",
  "ai_coding_agents",
  "website_or_shop",
  "remote_work_byod",
] as const;
const PROFILE_IT_SUPPORT = ["in_house", "it_supplier", "none", "unsure"] as const;
const PROFILE_CONCERNS = [
  "phishing",
  "stolen_credentials",
  "ransomware_backups",
  "website_takeover",
  "lost_devices",
] as const;
const PROFILE_CBW_STATUS = ["in_scope", "not_in_scope", "unsure"] as const;

interface ProfileDraft {
  sector: string;
  employeeBand: string;
  tools: string[];
  itSupport: string;
  concerns: string[];
  cbwStatus: string;
  crownJewels: string;
}

function draftFromProfile(profile: OrganizationSecurityProfile | null): ProfileDraft {
  return {
    sector: profile?.sector ?? "",
    employeeBand: profile?.employee_band ?? "",
    tools: profile?.tools ?? [],
    itSupport: profile?.it_support ?? "",
    concerns: profile?.concerns ?? [],
    cbwStatus: profile?.cbw_status ?? "",
    crownJewels: profile?.crown_jewels ?? "",
  };
}

function profileInputFromDraft(draft: ProfileDraft): UpdateOrganizationSecurityProfileInput {
  return {
    sector: draft.sector || null,
    employeeBand: draft.employeeBand || null,
    tools: draft.tools,
    itSupport: draft.itSupport || null,
    concerns: draft.concerns,
    cbwStatus: draft.cbwStatus || null,
    crownJewels: draft.crownJewels.trim() || null,
  };
}

function selectValue(value: string): string {
  return value || UNSET_SELECT_VALUE;
}

function selectedValue(value: string): string {
  return value === UNSET_SELECT_VALUE ? "" : value;
}

function statusLabel(t: (key: MessageKey) => string, status: ChecklistStatus): string {
  return t(`status.${status}` as MessageKey);
}

export function ChecklistPanel({ organizationId }: { organizationId: string }) {
  const { t, locale } = useI18n();
  const [checklist, setChecklist] = useState<SecurityChecklist | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyItem, setBusyItem] = useState<string | null>(null);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [focusOnly, setFocusOnly] = useState(false);
  const [showProfileDialog, setShowProfileDialog] = useState(false);
  const [profileDraft, setProfileDraft] = useState<ProfileDraft>(() =>
    draftFromProfile(null),
  );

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
        setActiveSectionId((current) =>
          current && next.sections.some((section) => section.id === current)
            ? current
            : (next.sections[0]?.id ?? null),
        );
        setProfileDraft(draftFromProfile(next.profile ?? null));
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

  const focusMap = useMemo(
    () =>
      new Map(
        (checklist?.suggested_focus ?? []).map((focus) => [focus.item_id, focus]),
      ),
    [checklist?.suggested_focus],
  );

  const visibleSections = useMemo(() => {
    if (!checklist) return [];
    if (!focusOnly) return checklist.sections;
    return checklist.sections
      .map((section) => ({
        ...section,
        items: section.items.filter((item) => focusMap.has(item.item_id)),
      }))
      .filter((section) => section.items.length > 0);
  }, [checklist, focusMap, focusOnly]);

  const activeSection =
    visibleSections.find((section) => section.id === activeSectionId) ??
    visibleSections[0] ??
    null;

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
            suggested_focus: (current.suggested_focus ?? []).filter(
              (focus) =>
                focus.item_id !== updated.item_id ||
                !(updated.status === "done" || updated.status === "not_applicable"),
            ),
          }
        : current,
    );
  }

  function openProfileDialog() {
    setProfileDraft(draftFromProfile(checklist?.profile ?? null));
    setActionError(null);
    setShowProfileDialog(true);
  }

  function updateProfileDraft(patch: Partial<ProfileDraft>) {
    setProfileDraft((current) => ({ ...current, ...patch }));
  }

  async function saveProfile() {
    if (!checklist?.canManage) return;
    setActionError(null);
    setBusyItem("profile");
    try {
      const updated = await api.updateChecklistProfile(
        organizationId,
        profileInputFromDraft(profileDraft),
      );
      setChecklist(updated);
      setProfileDraft(draftFromProfile(updated.profile ?? null));
      setShowProfileDialog(false);
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusyItem(null);
    }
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
    <>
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
            <div className="print-hide flex flex-wrap items-center gap-2">
              {checklist && (
                <CopyButton
                  value={buildChecklistPrompt(locale, checklist, noteDrafts)}
                  label={t("agentPrompt.copy")}
                />
              )}
              <Button type="button" variant="outline" size="sm" onClick={openProfileDialog}>
                <Building2 />
                {t("checklist.profile.open")}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
                <Printer />
                {t("checklist.print")}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <ErrorBanner message={error} onDismiss={() => setError(null)} />
          {!showProfileDialog && (
            <ErrorBanner message={actionError} onDismiss={() => setActionError(null)} />
          )}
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
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">
                    {checklist.profile
                      ? focusMap.size > 0
                        ? t("checklist.focusHint")
                        : t("checklist.profile.activeNote")
                      : t("checklist.profile.emptyNote")}
                  </p>
                  {(focusMap.size > 0 || focusOnly) && (
                    <Button
                      type="button"
                      variant={focusOnly ? "default" : "outline"}
                      size="xs"
                      aria-pressed={focusOnly}
                      onClick={() => setFocusOnly((current) => !current)}
                    >
                      {focusOnly
                        ? t("checklist.showAllItems")
                        : t("checklist.showFocusOnly", { count: focusMap.size })}
                    </Button>
                  )}
                </div>
                {!checklist.canManage && (
                  <p className="mt-3 text-sm text-muted-foreground">{t("checklist.readOnly")}</p>
                )}
              </div>

              {focusOnly && visibleSections.length === 0 ? (
                <div className="empty-card">
                  <p className="text-sm text-muted-foreground">{t("checklist.focusEmpty")}</p>
                </div>
              ) : (
              <div className="checklist-layout grid gap-4 md:grid-cols-[240px_minmax(0,1fr)]">
                <nav
                  aria-label={t("checklist.categories")}
                  className="print-hide grid grid-cols-2 content-start gap-2 md:grid-cols-1"
                >
                  {visibleSections.map((section) => {
                    const sectionHandled = section.items.filter(
                      (item) => item.status === "done" || item.status === "not_applicable",
                    ).length;
                    const focusCount = section.items.filter((item) =>
                      focusMap.has(item.item_id),
                    ).length;
                    const active = section.id === activeSection?.id;
                    const titleKey = `checklist.section.${section.id}.title` as MessageKey;
                    return (
                      <button
                        key={section.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setActiveSectionId(section.id)}
                        className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                          active
                            ? "border-[#e8c26a] bg-[var(--hb-wax)]/60 font-semibold"
                            : "border-border bg-background hover:border-[#cfc4b2]"
                        }`}
                      >
                        <span className="block">{t(titleKey)}</span>
                        <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-normal text-muted-foreground">
                          <span>
                            {sectionHandled} / {section.items.length}
                          </span>
                          {focusCount > 0 && (
                            <span className="rounded-full bg-primary/30 px-1.5 py-0.5 text-[10px] font-medium text-foreground">
                              {t("checklist.focusCount", { count: focusCount })}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </nav>

                <div className="flex flex-col gap-4">
                  {visibleSections.map((section) => {
                    const active = section.id === activeSection?.id;
                    const sectionHandled = section.items.filter(
                      (item) => item.status === "done" || item.status === "not_applicable",
                    ).length;
                    return (
                      <section
                        key={section.id}
                        className={`checklist-section rounded-xl border border-border bg-background p-4 ${
                          active ? "" : "checklist-section-inactive"
                        }`}
                        aria-labelledby={`checklist-section-${section.id}`}
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div>
                            <h3
                              id={`checklist-section-${section.id}`}
                              className="font-heading text-base font-semibold"
                            >
                              {t(`checklist.section.${section.id}.title` as MessageKey)}
                            </h3>
                            <p className="mt-1 text-sm text-muted-foreground">
                              {t(`checklist.section.${section.id}.desc` as MessageKey)}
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
                            const focus = focusMap.get(item.item_id);
                            const highlighted = focus !== undefined;
                            return (
                              <div
                                key={item.item_id}
                                className={`rounded-xl border p-4 ${
                                  highlighted
                                    ? "border-[#e8c26a] bg-[var(--hb-wax)]/35"
                                    : "border-border bg-card"
                                }`}
                              >
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <h4 className="text-sm font-semibold">{title}</h4>
                                      {highlighted && (
                                        <Badge
                                          variant="secondary"
                                          className="shrink-0 bg-primary/30 text-foreground"
                                        >
                                          {t("checklist.focusLabel")}
                                        </Badge>
                                      )}
                                    </div>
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
                                {highlighted && focus && (
                                  <p className="mt-2 text-xs text-muted-foreground">
                                    <span className="font-medium">
                                      {t("checklist.focusLabel")}:
                                    </span>{" "}
                                    {focus.reason_codes
                                      .map((code) => t(`checklist.reason.${code}` as MessageKey))
                                      .join(" · ")}
                                  </p>
                                )}
                                {(item.references ?? []).length > 0 && (
                                  <p className="mt-2 text-xs text-muted-foreground">
                                    <span className="font-medium">{t("checklist.basedOn")}:</span>{" "}
                                    {(item.references ?? []).join(" · ")}
                                  </p>
                                )}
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
              </div>
              )}

              <details className="mt-4 rounded-xl border border-border bg-background p-4 text-xs text-muted-foreground">
                <summary className="cursor-pointer text-sm font-medium text-foreground">
                  {t("checklist.sourcesTitle")}
                </summary>
                <p className="mt-2">{t("checklist.sourcesNote")}</p>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                  <a
                    href="https://www.ncsc.nl/basisprincipes"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-foreground"
                  >
                    {t("checklist.sourceNcsc")}
                  </a>
                  <a
                    href="https://www.ncsc.nl/cyberbeveiligingswet-nis2/zorgplicht"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-foreground"
                  >
                    {t("checklist.sourceCbw")}
                  </a>
                  <a
                    href="https://www.cisecurity.org/controls/v8-1"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-foreground"
                  >
                    {t("checklist.sourceCis")}
                  </a>
                </div>
                <p className="mt-2">{t("checklist.trademark")}</p>
              </details>
            </>
          )}
        </CardContent>
      </Card>

      {checklist && (
        <Dialog open={showProfileDialog} onOpenChange={setShowProfileDialog}>
          <DialogContent className="print-hide max-h-[85vh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>{t("checklist.profile.title")}</DialogTitle>
              <DialogDescription>{t("checklist.profile.desc")}</DialogDescription>
            </DialogHeader>
            <ErrorBanner message={actionError} onDismiss={() => setActionError(null)} />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="checklist-profile-sector">{t("checklist.profile.sector")}</Label>
                <Select
                  value={selectValue(profileDraft.sector)}
                  onValueChange={(value) =>
                    updateProfileDraft({ sector: selectedValue(value) })
                  }
                  disabled={!checklist.canManage}
                >
                  <SelectTrigger id="checklist-profile-sector" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={UNSET_SELECT_VALUE}>
                      {t("checklist.profile.notSelected")}
                    </SelectItem>
                    {PROFILE_SECTORS.map((sector) => (
                      <SelectItem key={sector} value={sector}>
                        {t(`checklist.profile.sector.${sector}` as MessageKey)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="checklist-profile-employees">
                  {t("checklist.profile.employeeBand")}
                </Label>
                <Select
                  value={selectValue(profileDraft.employeeBand)}
                  onValueChange={(value) =>
                    updateProfileDraft({ employeeBand: selectedValue(value) })
                  }
                  disabled={!checklist.canManage}
                >
                  <SelectTrigger id="checklist-profile-employees" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={UNSET_SELECT_VALUE}>
                      {t("checklist.profile.notSelected")}
                    </SelectItem>
                    {PROFILE_EMPLOYEE_BANDS.map((band) => (
                      <SelectItem key={band} value={band}>
                        {t(`checklist.profile.employee.${band}` as MessageKey)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="checklist-profile-it">{t("checklist.profile.itSupport")}</Label>
                <Select
                  value={selectValue(profileDraft.itSupport)}
                  onValueChange={(value) =>
                    updateProfileDraft({ itSupport: selectedValue(value) })
                  }
                  disabled={!checklist.canManage}
                >
                  <SelectTrigger id="checklist-profile-it" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={UNSET_SELECT_VALUE}>
                      {t("checklist.profile.notSelected")}
                    </SelectItem>
                    {PROFILE_IT_SUPPORT.map((support) => (
                      <SelectItem key={support} value={support}>
                        {t(`checklist.profile.itSupport.${support}` as MessageKey)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="checklist-profile-cbw">{t("checklist.profile.cbwStatus")}</Label>
                <Select
                  value={selectValue(profileDraft.cbwStatus)}
                  onValueChange={(value) =>
                    updateProfileDraft({ cbwStatus: selectedValue(value) })
                  }
                  disabled={!checklist.canManage}
                >
                  <SelectTrigger id="checklist-profile-cbw" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={UNSET_SELECT_VALUE}>
                      {t("checklist.profile.notSelected")}
                    </SelectItem>
                    {PROFILE_CBW_STATUS.map((status) => (
                      <SelectItem key={status} value={status}>
                        {t(`checklist.profile.cbw.${status}` as MessageKey)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {t("checklist.profile.cbwHelp")}
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <fieldset>
                <legend className="text-sm font-medium">
                  {t("checklist.profile.tools")}
                </legend>
                <p className="text-xs text-muted-foreground">
                  {t("checklist.profile.toolsHint")}
                </p>
                <div className="mt-2 grid gap-2">
                  {PROFILE_TOOLS.map((tool) => (
                    <div key={tool} className="flex items-center gap-2">
                      <Checkbox
                        id={`checklist-profile-tool-${tool}`}
                        checked={profileDraft.tools.includes(tool)}
                        disabled={!checklist.canManage}
                        onCheckedChange={(checked) =>
                          updateProfileDraft({
                            tools: checked
                              ? [...new Set([...profileDraft.tools, tool])]
                              : profileDraft.tools.filter((value) => value !== tool),
                          })
                        }
                      />
                      <Label
                        htmlFor={`checklist-profile-tool-${tool}`}
                        className="font-normal"
                      >
                        {t(`checklist.profile.tool.${tool}` as MessageKey)}
                      </Label>
                    </div>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="text-sm font-medium">
                  {t("checklist.profile.concerns")}
                </legend>
                <p className="text-xs text-muted-foreground">
                  {t("checklist.profile.concernsHint")}
                </p>
                <div className="mt-2 grid gap-2">
                  {PROFILE_CONCERNS.map((concern) => (
                    <div key={concern} className="flex items-center gap-2">
                      <Checkbox
                        id={`checklist-profile-concern-${concern}`}
                        checked={profileDraft.concerns.includes(concern)}
                        disabled={!checklist.canManage}
                        onCheckedChange={(checked) =>
                          updateProfileDraft({
                            concerns: checked
                              ? [...new Set([...profileDraft.concerns, concern])]
                              : profileDraft.concerns.filter((value) => value !== concern),
                          })
                        }
                      />
                      <Label
                        htmlFor={`checklist-profile-concern-${concern}`}
                        className="font-normal"
                      >
                        {t(`checklist.profile.concern.${concern}` as MessageKey)}
                      </Label>
                    </div>
                  ))}
                </div>
              </fieldset>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="checklist-profile-crown-jewels">
                {t("checklist.profile.crownJewels")}
              </Label>
              <Textarea
                id="checklist-profile-crown-jewels"
                rows={2}
                className="bg-card text-sm"
                placeholder={t("checklist.profile.crownJewelsPlaceholder")}
                value={profileDraft.crownJewels}
                disabled={!checklist.canManage}
                onChange={(event) =>
                  updateProfileDraft({ crownJewels: event.target.value })
                }
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowProfileDialog(false)}
              >
                {t("common.cancel")}
              </Button>
              {checklist.canManage && (
                <Button
                  type="button"
                  disabled={busyItem !== null}
                  onClick={() => void saveProfile()}
                >
                  {busyItem === "profile" && <Spinner />}
                  {busyItem === "profile"
                    ? t("checklist.profile.saving")
                    : t("checklist.profile.save")}
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
