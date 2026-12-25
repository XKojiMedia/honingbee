import { describe, expect, it } from "vitest";
import {
  CREDENTIAL_ENCRYPTION_ALGORITHM,
  createCredentialKeyring,
  credentialComponentAad,
  decryptCredentialComponent,
  encryptCredentialComponent,
  loadCredentialKeyringFromEnv,
} from "../src/credentials/encryption";

const key1 = Buffer.alloc(32, 1).toString("base64");
const key2 = Buffer.alloc(32, 2).toString("base64");
const keyringV1 = createCredentialKeyring({ currentVersion: 1, keys: { 1: key1 } });
const aad = credentialComponentAad({
  organizationId: "org_1",
  credentialId: "cred_1",
  componentType: "aws_secret_access_key",
});

describe("credential component encryption", () => {
  it("round-trips with AES-256-GCM, fresh nonces, and bound AAD", () => {
    const encrypted = encryptCredentialComponent({
      plaintext: "super-secret-value",
      aad,
      keyring: keyringV1,
    });

    expect(encrypted.encryptionAlgorithm).toBe(CREDENTIAL_ENCRYPTION_ALGORITHM);
    expect(encrypted.keyVersion).toBe(1);
    expect(encrypted.nonce).toHaveLength(12);
    expect(encrypted.ciphertext.toString("utf8")).not.toContain("super-secret-value");

    const second = encryptCredentialComponent({
      plaintext: "super-secret-value",
      aad,
      keyring: keyringV1,
    });
    expect(second.nonce.equals(encrypted.nonce)).toBe(false);
    expect(second.ciphertext.equals(encrypted.ciphertext)).toBe(false);

    expect(
      decryptCredentialComponent({
        ciphertext: encrypted.ciphertext,
        nonce: encrypted.nonce,
        keyVersion: encrypted.keyVersion,
        encryptionAlgorithm: encrypted.encryptionAlgorithm,
        aad,
        keyring: keyringV1,
      }),
    ).toBe("super-secret-value");
  });

  it("rejects tampered ciphertext, wrong AAD, wrong key, and unknown versions", () => {
    const encrypted = encryptCredentialComponent({
      plaintext: "super-secret-value",
      aad,
      keyring: keyringV1,
    });
    const tampered = Buffer.from(encrypted.ciphertext);
    const lastIndex = tampered.length - 1;
    tampered[lastIndex] = (tampered[lastIndex] ?? 0) ^ 0xff;

    expect(() =>
      decryptCredentialComponent({
        ciphertext: tampered,
        nonce: encrypted.nonce,
        keyVersion: encrypted.keyVersion,
        aad,
        keyring: keyringV1,
      }),
    ).toThrow("authentication failed");

    expect(() =>
      decryptCredentialComponent({
        ciphertext: encrypted.ciphertext,
        nonce: encrypted.nonce,
        keyVersion: encrypted.keyVersion,
        aad: credentialComponentAad({
          organizationId: "org_1",
          credentialId: "cred_1",
          componentType: "other",
        }),
        keyring: keyringV1,
      }),
    ).toThrow("authentication failed");

    const wrongKeyring = createCredentialKeyring({
      currentVersion: 1,
      keys: { 1: key2 },
    });
    expect(() =>
      decryptCredentialComponent({
        ciphertext: encrypted.ciphertext,
        nonce: encrypted.nonce,
        keyVersion: encrypted.keyVersion,
        aad,
        keyring: wrongKeyring,
      }),
    ).toThrow("authentication failed");

    expect(() =>
      decryptCredentialComponent({
        ciphertext: encrypted.ciphertext,
        nonce: encrypted.nonce,
        keyVersion: 99,
        aad,
        keyring: keyringV1,
      }),
    ).toThrow("key V99 is missing");

    expect(() =>
      decryptCredentialComponent({
        ciphertext: encrypted.ciphertext,
        nonce: encrypted.nonce,
        keyVersion: encrypted.keyVersion,
        encryptionAlgorithm: "AES-128-GCM",
        aad,
        keyring: keyringV1,
      }),
    ).toThrow("Unsupported credential encryption algorithm");
  });

  it("supports key version rotation and environment loading", () => {
    const keyringV2 = loadCredentialKeyringFromEnv({
      CREDENTIAL_ENCRYPTION_KEY_CURRENT: "2",
      CREDENTIAL_ENCRYPTION_KEY_V1: key1,
      CREDENTIAL_ENCRYPTION_KEY_V2: key2,
    });
    const encryptedV1 = encryptCredentialComponent({
      plaintext: "old-secret",
      aad,
      keyring: keyringV1,
    });
    expect(
      decryptCredentialComponent({
        ciphertext: encryptedV1.ciphertext,
        nonce: encryptedV1.nonce,
        keyVersion: encryptedV1.keyVersion,
        aad,
        keyring: keyringV2,
      }),
    ).toBe("old-secret");

    const encryptedV2 = encryptCredentialComponent({
      plaintext: "new-secret",
      aad,
      keyring: keyringV2,
    });
    expect(encryptedV2.keyVersion).toBe(2);
    expect(() =>
      decryptCredentialComponent({
        ciphertext: encryptedV2.ciphertext,
        nonce: encryptedV2.nonce,
        keyVersion: encryptedV2.keyVersion,
        aad,
        keyring: keyringV1,
      }),
    ).toThrow("key V2 is missing");
  });

  it("validates key material and current version", () => {
    expect(() =>
      createCredentialKeyring({ currentVersion: 1, keys: { 1: "short" } }),
    ).toThrow("must decode to 32 bytes");
    expect(() =>
      createCredentialKeyring({ currentVersion: 2, keys: { 1: key1 } }),
    ).toThrow("key V2 is missing");
    expect(() =>
      createCredentialKeyring({ currentVersion: 0, keys: { 1: key1 } }),
    ).toThrow("positive integer");
  });
});
