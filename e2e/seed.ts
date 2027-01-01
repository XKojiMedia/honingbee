import { randomUUID } from "node:crypto";
import { Client } from "pg";
import {
  createCredentialKeyring,
  credentialComponentAad,
  encryptCredentialComponent,
} from "../packages/core/src";
import { E2E_DATABASE_URL, E2E_ENCRYPTION_KEY } from "./config";

export interface SeededFixture {
  organizationId: string;
  honeytokenId: string;
  credentialId: string;
  accessKeyId: string;
}

/**
 * Seeds provider account, credential, detection identifier, and two events for
 * an organization/honeytoken created through the real UI.
 */
export async function seedDetectionEvents(input: {
  organizationName: string;
  honeytokenName: string;
}): Promise<SeededFixture> {
  const client = new Client({ connectionString: E2E_DATABASE_URL });
  await client.connect();
  try {
    const organization = await client.query<{ id: string }>(
      "SELECT id FROM organization WHERE name = $1 ORDER BY \"createdAt\" DESC LIMIT 1",
      [input.organizationName],
    );
    const organizationId = organization.rows[0]?.id;
    if (!organizationId) {
      throw new Error(`Organization not found for E2E seed: ${input.organizationName}`);
    }

    await client.query(
      `INSERT INTO organization_plans (organization_id, plan_code, status, source)
       VALUES ($1, 'essential', 'active', 'admin')
       ON CONFLICT (organization_id) DO UPDATE
       SET plan_code = 'essential', status = 'active', source = 'admin', updated_at = now()`,
      [organizationId],
    );

    const honeytoken = await client.query<{ id: string }>(
      "SELECT id FROM honeytokens WHERE organization_id = $1 AND name = $2 LIMIT 1",
      [organizationId, input.honeytokenName],
    );
    const honeytokenId = honeytoken.rows[0]?.id;
    if (!honeytokenId) {
      throw new Error(`Honeytoken not found for E2E seed: ${input.honeytokenName}`);
    }

    const account = await client.query<{ id: string }>(
      `INSERT INTO provider_accounts (provider_id, external_id, name, capacity_limit)
       SELECT id, '111122223333', 'E2E AWS account', 100
       FROM providers WHERE code = 'aws'
       RETURNING id`,
    );
    const providerAccountId = account.rows[0]?.id;
    if (!providerAccountId) {
      throw new Error("Failed to create E2E provider account");
    }

    const accessKeyId = `AKIAE2E${randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase()}`;
    const credential = await client.query<{ id: string }>(
      `INSERT INTO credentials
        (organization_id, honeytoken_id, provider_account_id, credential_type,
         provider_resource_id, status, generation, provisioned_at)
       VALUES ($1, $2, $3, 'aws_iam_access_key', 'ht-e2e', 'active', 1, now())
       RETURNING id`,
      [organizationId, honeytokenId, providerAccountId],
    );
    const credentialId = credential.rows[0]?.id;
    if (!credentialId) {
      throw new Error("Failed to create E2E credential");
    }

    await client.query(
      `INSERT INTO detection_identifiers
        (credential_id, provider_account_id, identifier_type, identifier_value)
       VALUES ($1, $2, 'aws_access_key_id', $3)`,
      [credentialId, providerAccountId, accessKeyId],
    );

    const componentType = "aws_secret_access_key";
    const keyring = createCredentialKeyring({
      currentVersion: 1,
      keys: { 1: E2E_ENCRYPTION_KEY },
    });
    const encrypted = encryptCredentialComponent({
      plaintext: "e2e-secret-access-key",
      aad: credentialComponentAad({
        organizationId,
        credentialId,
        componentType,
      }),
      keyring,
    });
    await client.query(
      `INSERT INTO credential_components
        (credential_id, component_type, ciphertext, nonce, encryption_algorithm, key_version)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        credentialId,
        componentType,
        encrypted.ciphertext,
        encrypted.nonce,
        encrypted.encryptionAlgorithm,
        encrypted.keyVersion,
      ],
    );

    await client.query(
      `INSERT INTO events
        (organization_id, provider_account_id, credential_id, provider_event_id,
         event_type, service, operation, source_ip, region, occurred_at, outcome, event_data)
       VALUES
        ($1, $2, $3, 'e2e-event-failure', 'aws_api_call', 'iam.amazonaws.com', 'ListUsers',
         '203.0.113.10', 'us-east-1', now() - interval '2 minutes', 'failure',
         $4::jsonb),
        ($1, $2, $3, 'e2e-event-success', 'aws_api_call', 's3.amazonaws.com', 'ListBuckets',
         '198.51.100.7', 'us-west-2', now() - interval '20 minutes', 'success',
         $5::jsonb)`,
      [
        organizationId,
        providerAccountId,
        credentialId,
        JSON.stringify({ accessKeyId, errorCode: "AccessDenied" }),
        JSON.stringify({ accessKeyId }),
      ],
    );

    const investigation = await client.query<{ id: string }>(
      `INSERT INTO investigations
        (organization_id, credential_id, title, description, status, severity, confidence,
         opened_at, updated_at)
       VALUES ($1, $2, $3, NULL, 'open', 'high', 'medium',
         now() - interval '20 minutes', now() - interval '2 minutes')
       RETURNING id`,
      [organizationId, credentialId, `Decoy key used: ${input.honeytokenName}`],
    );
    const investigationId = investigation.rows[0]?.id;
    if (!investigationId) {
      throw new Error("Failed to create E2E investigation");
    }
    await client.query(
      `INSERT INTO investigation_events (investigation_id, event_id, relationship)
       SELECT $1::uuid, id, 'triggered' FROM events
       WHERE provider_event_id = 'e2e-event-failure'
       UNION ALL
       SELECT $1::uuid, id, 'related' FROM events
       WHERE provider_event_id = 'e2e-event-success'`,
      [investigationId],
    );

    return { organizationId, honeytokenId, credentialId, accessKeyId };
  } finally {
    await client.end();
  }
}
