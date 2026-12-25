import { describe, expect, it } from "vitest";
import { ProviderRegistry, ValidationError, type ProviderAccountContext } from "@honingbee/core";
import {
  AWS_ACCESS_KEY_ID_IDENTIFIER,
  AWS_CREDENTIAL_TYPE,
  AWS_PROVIDER_CODE,
  AWS_SECRET_ACCESS_KEY_COMPONENT,
  AwsIamCredentialProvider,
  createAwsIamClientResolver,
  iamUserName,
} from "../src/index";
import { createFakeAwsClient } from "./fake-iam-client";

const account: ProviderAccountContext = {
  providerCode: AWS_PROVIDER_CODE,
  externalId: "111122223333",
  metadata: {},
};

function refFor(
  provisioned: {
    providerResourceId: string;
    metadata: Record<string, unknown>;
  },
  metadata: Record<string, unknown> = provisioned.metadata,
) {
  return {
    providerResourceId: provisioned.providerResourceId,
    metadata,
    account,
  };
}

describe("AwsIamCredentialProvider", () => {
  it("creates one IAM user and access key with no attached policies", async () => {
    const aws = createFakeAwsClient();
    const provider = new AwsIamCredentialProvider(aws.client);

    const provisioned = await provider.create({
      organizationId: "org_1",
      honeytokenId: "ht_1",
      credentialId: "11111111-1111-1111-1111-111111111111",
      credentialType: AWS_CREDENTIAL_TYPE,
      account,
    });

    expect(provisioned.providerResourceId).toBe(
      iamUserName("11111111-1111-1111-1111-111111111111"),
    );
    expect(aws.users.has(provisioned.providerResourceId)).toBe(true);
    expect(provisioned.secrets).toEqual([
      { type: AWS_SECRET_ACCESS_KEY_COMPONENT, value: "secret-1" },
    ]);
    expect(provisioned.detectionIdentifiers).toEqual([
      { type: AWS_ACCESS_KEY_ID_IDENTIFIER, value: "AKIAFAKE1" },
    ]);
    expect(provisioned.metadata).toMatchObject({
      userName: provisioned.providerResourceId,
      accessKeyId: "AKIAFAKE1",
    });
  });

  it("deletes the IAM user when access key creation fails", async () => {
    const aws = createFakeAwsClient({ failCreateAccessKey: true });
    const provider = new AwsIamCredentialProvider(aws.client);

    await expect(
      provider.create({
        organizationId: "org_1",
        honeytokenId: "ht_1",
        credentialId: "cred-1",
        credentialType: AWS_CREDENTIAL_TYPE,
        account,
      }),
    ).rejects.toThrow("access key denied");

    expect(aws.users.size).toBe(0);
  });

  it("resolves an IAM client per account when given a resolver", async () => {
    const aws = createFakeAwsClient();
    const seen: ProviderAccountContext[] = [];
    const provider = new AwsIamCredentialProvider(async (context) => {
      seen.push(context);
      return aws.client;
    });

    await provider.create({
      organizationId: "org_1",
      honeytokenId: "ht_1",
      credentialId: "cred-resolver",
      credentialType: AWS_CREDENTIAL_TYPE,
      account,
    });

    expect(seen).toEqual([account]);
  });

  it("requires account metadata.externalId when assuming a deployment role", async () => {
    const resolver = createAwsIamClientResolver({});
    await expect(
      resolver({
        providerCode: AWS_PROVIDER_CODE,
        externalId: "111122223333",
        metadata: { roleArn: "arn:aws:iam::111122223333:role/HoneytokenProvisioningRole" },
      }),
    ).rejects.toThrow("metadata.externalId is required");
  });

  it("revokes idempotently, rotates keys, deletes the user, and reports status", async () => {
    const aws = createFakeAwsClient();
    const provider = new AwsIamCredentialProvider(aws.client);
    const provisioned = await provider.create({
      organizationId: "org_1",
      honeytokenId: "ht_1",
      credentialId: "cred-1",
      credentialType: AWS_CREDENTIAL_TYPE,
      account,
    });
    const ref = refFor(provisioned);

    expect(await provider.getStatus(ref)).toBe("active");

    const rotated = await provider.rotate(ref);
    expect(rotated.detectionIdentifiers[0]?.value).toBe("AKIAFAKE2");
    expect(await provider.getStatus(refFor(rotated))).toBe("active");
    expect(aws.keys.get(rotated.providerResourceId)?.size).toBe(1);

    await provider.revoke(refFor(rotated));
    await provider.revoke(refFor(rotated));
    expect(await provider.getStatus(refFor(rotated))).toBe("revoked");

    await provider.delete(refFor(rotated));
    expect(aws.users.has(rotated.providerResourceId)).toBe(false);
    expect(aws.keys.size).toBe(0);
    expect(await provider.getStatus(refFor(rotated))).toBe("deleted");

    await provider.delete(refFor(rotated));
  });

  it("keeps the old key if rotation cannot revoke it, and refuses refs without a key id", async () => {
    const aws = createFakeAwsClient();
    const provider = new AwsIamCredentialProvider(aws.client);
    const provisioned = await provider.create({
      organizationId: "org_1",
      honeytokenId: "ht_1",
      credentialId: "cred-1",
      credentialType: AWS_CREDENTIAL_TYPE,
      account,
    });

    await expect(
      provider.revoke({ providerResourceId: provisioned.providerResourceId, metadata: {}, account }),
    ).rejects.toBeInstanceOf(ValidationError);

    const failingAws = createFakeAwsClient({ failDeleteAccessKeyId: "AKIAFAKE1" });
    const failingProvider = new AwsIamCredentialProvider(failingAws.client);
    const created = await failingProvider.create({
      organizationId: "org_1",
      honeytokenId: "ht_1",
      credentialId: "cred-2",
      credentialType: AWS_CREDENTIAL_TYPE,
      account,
    });
    await expect(failingProvider.rotate(refFor(created))).rejects.toThrow("delete denied");
    expect(failingAws.keys.get(created.providerResourceId)?.size).toBe(1);
  });

  it("registers in the provider registry by provider and credential type", () => {
    const aws = createFakeAwsClient();
    const provider = new AwsIamCredentialProvider(aws.client);
    const registry = new ProviderRegistry();
    registry.registerCredentialProvider(provider);

    expect(registry.getCredentialProvider(AWS_PROVIDER_CODE, AWS_CREDENTIAL_TYPE)).toBe(provider);
    expect(() => registry.getCredentialProvider("aws", "other")).toThrow(ValidationError);
  });
});
