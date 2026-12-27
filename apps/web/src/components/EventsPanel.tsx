import { useEffect, useState } from "react";
import { api, type SecurityEvent } from "../api";
import { errorMessage, ErrorBanner, formatDate, LoadingBlock, StatusBadge } from "./Common";

export function EventsPanel({ organizationId }: { organizationId: string }) {
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setEvents(await api.listEvents(organizationId));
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

  return (
    <section className="card events-panel">
      <div className="card-header">
        <div>
          <h2>Detection events</h2>
          <p className="muted">Recent activity attributed to your honeytoken credentials.</p>
        </div>
        <button
          type="button"
          className="button button-small"
          disabled={loading}
          onClick={() => void load()}
        >
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError(null)} />
      {loading && events.length === 0 ? (
        <LoadingBlock />
      ) : events.length === 0 ? (
        <p className="muted">No detection events yet.</p>
      ) : (
        <div className="item-list">
          {events.map((event) => (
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
                  <dd>{event.access_key_id ?? "—"}</dd>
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
