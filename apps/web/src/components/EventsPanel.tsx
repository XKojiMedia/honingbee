import { useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { api, type SecurityEvent } from "../api";
import { errorMessage, ErrorBanner, formatDate, LoadingBlock, StatusBadge } from "./Common";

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
          <h2>Activity</h2>
          <p className="muted">
            Recent uses of your decoy keys. Refreshes automatically every 30 seconds.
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
          <span className="sr-only">Search activity</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search action, decoy, key, IP…"
          />
        </label>
        <label className="inline-field">
          <span>Result</span>
          <select value={outcome} onChange={(event) => setOutcome(event.target.value)}>
            <option value="all">All results</option>
            <option value="success">Succeeded</option>
            <option value="failure">Failed</option>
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
          <p className="muted">No activity yet.</p>
          <p className="muted small">
            Once a planted key is used, activity usually appears here within 5–15 minutes.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <p className="muted">No activity matches the current filters.</p>
      ) : (
        <div className="item-list">
          {filtered.map((event) => {
            const service = serviceLabel(event.service);
            return (
              <div className="credential-card" key={event.id}>
                <div className="card-header">
                  <div>
                    <strong>
                      {event.operation ?? "Unknown action"}
                      {service ? ` · ${service}` : ""}
                    </strong>
                    <div className="muted small">
                      {event.honeytoken_name ?? "Unknown decoy"} · {formatDate(event.occurred_at)}
                    </div>
                  </div>
                  {event.outcome && <StatusBadge status={event.outcome} />}
                </div>
                <dl className="meta-grid compact">
                  <div>
                    <dt>Key ID</dt>
                    <dd>
                      <code>{event.access_key_id ?? "—"}</code>
                    </dd>
                  </div>
                  <div>
                    <dt>IP address</dt>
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
            );
          })}
        </div>
      )}
    </section>
  );
}
