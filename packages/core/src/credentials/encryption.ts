import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export const CREDENTIAL_ENCRYPTION_ALGORITHM = "AES-256-GCM";

const NODE_CIPHER_ALGORITHM = "aes-256-gcm";
const KEY_BYTES = 32;
const NONCE_BYTES = 12;
const AUTH_TAG_BYTES = 16;

/**
 * Versioned AES-256-GCM key material loaded from environment variables.
 * Older key versions remain available for decryption until re-encryption.
 */
export interface CredentialKeyring {
  readonly currentVersion: number;
  readonly keys: ReadonlyMap<number, Buffer>;
}

/**
 * Builds a keyring from base64-encoded 256-bit keys. Throws when a key is not
 * 32 bytes after decoding or the current version has no key.
 */
export function createCredentialKeyring(input: {
  currentVersion: number;
  keys: Record<number, string>;
}): CredentialKeyring {
  if (!Number.isInteger(input.currentVersion) || input.currentVersion <= 0) {
    throw new Error("CREDENTIAL_ENCRYPTION_KEY_CURRENT must be a positive integer");
  }

  const keys = new Map<number, Buffer>();
  for (const [versionKey, encoded] of Object.entries(input.keys)) {
    const version = Number(versionKey);
    if (!Number.isInteger(version) || version <= 0) {
      throw new Error(`Invalid credential encryption key version: ${versionKey}`);
    }
    if (typeof encoded !== "string" || encoded.length === 0) {
      throw new Error(`Credential encryption key V${version} is empty`);
    }
    const key = Buffer.from(encoded, "base64");
    if (key.length !== KEY_BYTES) {
      throw new Error(
        `Credential encryption key V${version} must decode to ${KEY_BYTES} bytes`,
      );
    }
    keys.set(version, key);
  }

  if (!keys.has(input.currentVersion)) {
    throw new Error(
      `Credential encryption key V${input.currentVersion} is missing`,
    );
  }

  return { currentVersion: input.currentVersion, keys };
}

/**
 * Loads `CREDENTIAL_ENCRYPTION_KEY_V<n>` variables and the current version
 * (`CREDENTIAL_ENCRYPTION_KEY_CURRENT`, defaulting to 1).
 */
export function loadCredentialKeyringFromEnv(
  env: Record<string, string | undefined> = process.env,
): CredentialKeyring {
  const currentVersion = Number(env.CREDENTIAL_ENCRYPTION_KEY_CURRENT ?? "1");
  const keys: Record<number, string> = {};
  for (const [name, value] of Object.entries(env)) {
    const match = /^CREDENTIAL_ENCRYPTION_KEY_V(\d+)$/.exec(name);
    if (match && value) {
      keys[Number(match[1])] = value;
    }
  }
  return createCredentialKeyring({ currentVersion, keys });
}

/**
 * AAD binds ciphertext to its organization, credential and component type so
 * values cannot be transplanted between records without failing decryption.
 */
export function credentialComponentAad(input: {
  organizationId: string;
  credentialId: string;
  componentType: string;
}): Buffer {
  return Buffer.from(
    JSON.stringify([input.organizationId, input.credentialId, input.componentType]),
    "utf8",
  );
}

export interface EncryptedCredentialComponent {
  ciphertext: Buffer;
  nonce: Buffer;
  keyVersion: number;
  encryptionAlgorithm: typeof CREDENTIAL_ENCRYPTION_ALGORITHM;
}

/**
 * Encrypts a credential secret with a fresh random 96-bit nonce. The GCM auth
 * tag is appended to the ciphertext so it is stored alongside the value.
 */
export function encryptCredentialComponent(input: {
  plaintext: string;
  aad: Buffer;
  keyring: CredentialKeyring;
}): EncryptedCredentialComponent {
  if (typeof input.plaintext !== "string") {
    throw new Error("Credential component plaintext must be a string");
  }
  const key = input.keyring.keys.get(input.keyring.currentVersion);
  if (!key) {
    throw new Error(`Credential encryption key V${input.keyring.currentVersion} is missing`);
  }

  const nonce = randomBytes(NONCE_BYTES);
  const cipher = createCipheriv(NODE_CIPHER_ALGORITHM, key, nonce);
  cipher.setAAD(input.aad);
  const encrypted = Buffer.concat([cipher.update(input.plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertext: Buffer.concat([encrypted, authTag]),
    nonce,
    keyVersion: input.keyring.currentVersion,
    encryptionAlgorithm: CREDENTIAL_ENCRYPTION_ALGORITHM,
  };
}

/**
 * Decrypts a stored credential component using its recorded key version and
 * the same AAD context used during encryption.
 */
export function decryptCredentialComponent(input: {
  ciphertext: Buffer;
  nonce: Buffer;
  keyVersion: number;
  encryptionAlgorithm?: string;
  aad: Buffer;
  keyring: CredentialKeyring;
}): string {
  if (
    input.encryptionAlgorithm !== undefined &&
    input.encryptionAlgorithm !== CREDENTIAL_ENCRYPTION_ALGORITHM
  ) {
    throw new Error(`Unsupported credential encryption algorithm: ${input.encryptionAlgorithm}`);
  }
  if (input.nonce.length !== NONCE_BYTES) {
    throw new Error("Invalid credential encryption nonce");
  }
  if (input.ciphertext.length < AUTH_TAG_BYTES) {
    throw new Error("Invalid credential ciphertext");
  }
  const key = input.keyring.keys.get(input.keyVersion);
  if (!key) {
    throw new Error(`Credential encryption key V${input.keyVersion} is missing`);
  }

  const encrypted = input.ciphertext.subarray(0, input.ciphertext.length - AUTH_TAG_BYTES);
  const authTag = input.ciphertext.subarray(input.ciphertext.length - AUTH_TAG_BYTES);
  const decipher = createDecipheriv(NODE_CIPHER_ALGORITHM, key, input.nonce);
  decipher.setAAD(input.aad);
  decipher.setAuthTag(authTag);

  try {
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
  } catch {
    throw new Error("Credential component authentication failed");
  }
}
