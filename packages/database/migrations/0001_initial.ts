import { sql, type Kysely, type Migration } from "kysely";

const UP_SQL = `
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE providers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO providers (code, name)
VALUES ('aws', 'Amazon Web Services')
ON CONFLICT (code) DO NOTHING;

CREATE TABLE provider_deployments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider_id UUID NOT NULL REFERENCES providers(id),
    external_id TEXT NOT NULL,
    name TEXT,
    status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'disabled', 'maintenance', 'unavailable')),
    capacity_limit INTEGER NOT NULL,
    allocated_count INTEGER NOT NULL DEFAULT 0,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (provider_id, external_id),
    CHECK (capacity_limit > 0),
    CHECK (allocated_count >= 0),
    CHECK (allocated_count <= capacity_limit)
);

CREATE INDEX idx_provider_deployments_status ON provider_deployments(status);

CREATE TABLE honeytokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id TEXT NOT NULL REFERENCES organization(id),
    name TEXT NOT NULL,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'disabled', 'archived')),
    placement_type TEXT,
    placement_description TEXT,
    tags TEXT[] NOT NULL DEFAULT '{}',
    created_by_user_id TEXT REFERENCES "user"(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    archived_at TIMESTAMPTZ
);

CREATE INDEX idx_honeytokens_organization ON honeytokens(organization_id);
CREATE INDEX idx_honeytokens_org_status ON honeytokens(organization_id, status);
CREATE INDEX idx_honeytokens_tags ON honeytokens USING GIN(tags);

CREATE TABLE credentials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id TEXT NOT NULL REFERENCES organization(id),
    honeytoken_id UUID NOT NULL REFERENCES honeytokens(id),
    provider_deployment_id UUID NOT NULL REFERENCES provider_deployments(id),
    credential_type TEXT NOT NULL,
    provider_resource_id TEXT,
    status TEXT NOT NULL DEFAULT 'provisioning'
        CHECK (status IN (
            'provisioning', 'active', 'revoking', 'revoked', 'failed', 'deleted'
        )),
    generation INTEGER NOT NULL DEFAULT 1,
    provisioned_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ,
    failure_reason TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (honeytoken_id, generation),
    CHECK (generation > 0)
);

CREATE INDEX idx_credentials_organization ON credentials(organization_id);
CREATE INDEX idx_credentials_honeytoken ON credentials(honeytoken_id);
CREATE INDEX idx_credentials_deployment ON credentials(provider_deployment_id);
CREATE INDEX idx_credentials_status ON credentials(status);

CREATE TABLE credential_components (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    credential_id UUID NOT NULL REFERENCES credentials(id) ON DELETE CASCADE,
    component_type TEXT NOT NULL,
    ciphertext BYTEA NOT NULL,
    nonce BYTEA NOT NULL,
    encryption_algorithm TEXT NOT NULL DEFAULT 'AES-256-GCM',
    key_version INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (credential_id, component_type),
    CHECK (key_version > 0)
);

CREATE TABLE detection_identifiers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    credential_id UUID NOT NULL REFERENCES credentials(id),
    provider_deployment_id UUID NOT NULL REFERENCES provider_deployments(id),
    identifier_type TEXT NOT NULL,
    identifier_value TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (provider_deployment_id, identifier_type, identifier_value)
);

CREATE INDEX idx_detection_identifiers_lookup
    ON detection_identifiers(provider_deployment_id, identifier_type, identifier_value);
CREATE INDEX idx_detection_identifiers_credential ON detection_identifiers(credential_id);

CREATE TABLE events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id TEXT NOT NULL REFERENCES organization(id),
    provider_deployment_id UUID NOT NULL REFERENCES provider_deployments(id),
    credential_id UUID REFERENCES credentials(id) ON DELETE SET NULL,
    provider_event_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    service TEXT,
    operation TEXT,
    source_ip INET,
    user_agent TEXT,
    region TEXT,
    occurred_at TIMESTAMPTZ NOT NULL,
    received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    outcome TEXT CHECK (outcome IN ('success', 'failure', 'unknown')),
    event_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    raw_event JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (provider_deployment_id, provider_event_id)
);

CREATE INDEX idx_events_org_occurred ON events(organization_id, occurred_at DESC);
CREATE INDEX idx_events_credential_occurred ON events(credential_id, occurred_at DESC);
CREATE INDEX idx_events_org_outcome ON events(organization_id, outcome);
CREATE INDEX idx_events_event_data ON events USING GIN(event_data);

CREATE TABLE investigations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id TEXT NOT NULL REFERENCES organization(id),
    title TEXT NOT NULL,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'open'
        CHECK (status IN ('open', 'investigating', 'resolved', 'dismissed')),
    severity TEXT NOT NULL DEFAULT 'medium'
        CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    confidence TEXT NOT NULL DEFAULT 'low'
        CHECK (confidence IN ('low', 'medium', 'high')),
    classification TEXT,
    opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_investigations_org_status ON investigations(organization_id, status);

CREATE TABLE investigation_events (
    investigation_id UUID NOT NULL REFERENCES investigations(id) ON DELETE CASCADE,
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    relationship TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (investigation_id, event_id)
);

CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id TEXT NOT NULL REFERENCES organization(id),
    event_id UUID REFERENCES events(id) ON DELETE SET NULL,
    investigation_id UUID REFERENCES investigations(id) ON DELETE SET NULL,
    channel TEXT NOT NULL CHECK (channel IN ('email', 'slack', 'webhook')),
    destination TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'sent', 'failed')),
    attempts INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (attempts >= 0)
);

CREATE INDEX idx_notifications_org_created ON notifications(organization_id, created_at DESC);
CREATE INDEX idx_notifications_pending ON notifications(status, created_at) WHERE status = 'pending';

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id TEXT REFERENCES organization(id),
    actor_user_id TEXT REFERENCES "user"(id) ON DELETE SET NULL,
    actor_type TEXT NOT NULL DEFAULT 'user'
        CHECK (actor_type IN ('user', 'system', 'administrator')),
    action TEXT NOT NULL,
    resource_type TEXT,
    resource_id TEXT,
    source_ip INET,
    user_agent TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_org_created ON audit_logs(organization_id, created_at DESC);
CREATE INDEX idx_audit_logs_resource ON audit_logs(resource_type, resource_id);
`;

const DOWN_SQL = `
DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS investigation_events;
DROP TABLE IF EXISTS investigations;
DROP TABLE IF EXISTS events;
DROP TABLE IF EXISTS detection_identifiers;
DROP TABLE IF EXISTS credential_components;
DROP TABLE IF EXISTS credentials;
DROP TABLE IF EXISTS honeytokens;
DROP TABLE IF EXISTS provider_deployments;
DROP TABLE IF EXISTS providers;
`;

const migration: Migration = {
  async up(db: Kysely<unknown>) {
    await sql.raw(UP_SQL).execute(db);
  },
  async down(db: Kysely<unknown>) {
    await sql.raw(DOWN_SQL).execute(db);
  },
};

export const up = migration.up;
export const down = migration.down;
