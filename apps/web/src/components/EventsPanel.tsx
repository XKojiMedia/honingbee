import { useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { api, type SecurityEvent } from "../api";
import { errorMessage, ErrorBanner, formatDate, LoadingBlock, StatusBadge } from "./Common";

const AUTO_REFRESH_MS = 30_000;

export function EventsPanel({ organizationId }: { organizationId: string }) {
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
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
    <section className="card events-panel">
      <div className="card-header">
        <div>
          <h2>Detection events</h2>
          <p className="muted">
            Recent activity attributed to your honeytoken credentials. Refreshes automatically
            every 30 seconds.
          </p>
        </div>
        <button
          type="button"
          className="button button-small"
          disabled={refreshing}
          onClick={() => void load({ silent: true })}
        >
          <RefreshCw className={`icon ${refreshing ? "spin" : ""}`} aria-hidden="true" />
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <div className="events-toolbar">
        <label className="search-field">
          <span className="sr-only">Search detection events</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search operation, honeytoken, key, IP…"
          />
        </label>
        <label className="inline-field">
          <span>Outcome</span>
          <select value={outcome} onChange={(event) => setOutcome(event.target.value)}>
            <option value="all">All</option>
            <option value="success">Success</option>
            <option value="failure">Failure</option>
            <option value="unknown">Unknown</option>
          </select>
        </label>
        <span className="muted small events-count">
          {filtered.length} of {events.length}
          {lastUpdated ? ` · updated ${lastUpdated.toLocaleTimeString()}` : ""}
        </span>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError(null)} />
      {loading && events.length === 0 ? (
        <LoadingBlock />
      ) : events.length === 0 ? (
        <div className="empty-card">
          <p className="muted">No detection events yet.</p>
          <p className="muted small">
            Trigger a planted honeytoken credential and events will appear here after CloudTrail
            delivery (usually 5–15 minutes).
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <p className="muted">No events match the current filters.</p>
      ) : (
        <div className="item-list">
          {filtered.map((event) => (
            <div className="credential-card" key={event.id}>
              <div className="card-header">
                <div>
                  <strong>
                    {event.operation ?? "Unknown operation"}
                    {event.service ? ` · ${event.service}` : ""}
                  </strong>
                  <div className="muted small">
                    {event.honeytoken_name ?? "Unknown honeytoken"} · {formatDate(event.occurred_at)}
                  </div>
                </div>
                {event.outcome && <StatusBadge status={event.outcome} />}
              </div>
              <dl className="meta-grid compact">
                <div>
                  <dt>Access key ID</dt>
                  <dd>
                    <code>{event.access_key_id ?? "—"}</code>
                  </dd>
                </div>
                <div>
                  <dt>Source IP</dt>
                  <dd>{event.source_ip ?? "—"}</dd>
                </div>
                <div>
                  <dt>Region</dt>
                  <dd>{event.region ?? "—"}</dd>
                </div>
                <div>
                  <dt>Error</dt>
                  <dd>{event.error_code ?? "—"}</dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
