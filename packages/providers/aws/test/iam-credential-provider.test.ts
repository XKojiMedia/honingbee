import { describe, expect, it } from "vitest";
import {
  CreateAccessKeyCommand,
  CreateUserCommand,
  DeleteAccessKeyCommand,
  DeleteUserCommand,
  GetUserCommand,
  ListAccessKeysCommand,
  type IAMClient,
} from "@aws-sdk/client-iam";
import { ProviderRegistry, ValidationError } from "@honingbee/core";
import {
  AWS_ACCESS_KEY_ID_IDENTIFIER,
  AWS_CREDENTIAL_TYPE,
  AWS_PROVIDER_CODE,
  AWS_SECRET_ACCESS_KEY_COMPONENT,
  AwsIamCredentialProvider,
  iamUserName,
} from "../src/index";

type FakeKey = { AccessKeyId: string; Status: "Active" | "Inactive" };

function fakeAwsClient(options: {
  failCreateAccessKey?: boolean;
  failDeleteAccessKeyId?: string;
  missingUser?: boolean;
} = {}) {
  const users = new Set<string>();
  const keys = new Map<string, Map<string, FakeKey>>();
  let keyCounter = 0;

  const client = {
    async send(command: unknown) {
      if (command instanceof CreateUserCommand) {
        const userName = command.input.UserName!;
        if (users.has(userName)) {
          throw Object.assign(new Error("exists"), { name: "EntityAlreadyExistsException" });
        }
        users.add(userName);
        keys.set(userName, new Map());
        return {};
      }
      if (command instanceof CreateAccessKeyCommand) {
        if (options.failCreateAccessKey) throw new Error("access key denied");
        const userName = command.input.UserName!;
        if (!users.has(userName)) {
          throw Object.assign(new Error("missing"), { name: "NoSuchEntityException" });
        }
        keyCounter += 1;
        const accessKeyId = `AKIAFAKE${keyCounter}`;
        const secret = `secret-${keyCounter}`;
        keys.get(userName)!.set(accessKeyId, { AccessKeyId: accessKeyId, Status: "Active" });
        return { AccessKey: { AccessKeyId: accessKeyId, SecretAccessKey: secret } };
      }
      if (command instanceof DeleteAccessKeyCommand) {
        const userName = command.input.UserName!;
        const accessKeyId = command.input.AccessKeyId!;
        if (options.failDeleteAccessKeyId === accessKeyId) throw new Error("delete denied");
        const userKeys = keys.get(userName);
        if (!userKeys?.has(accessKeyId)) {
          throw Object.assign(new Error("missing"), { name: "NoSuchEntityException" });
        }
        userKeys.delete(accessKeyId);
        return {};
      }
      if (command instanceof ListAccessKeysCommand) {
        const userName = command.input.UserName!;
        if (!users.has(userName)) {
          throw Object.assign(new Error("missing"), { name: "NoSuchEntityException" });
        }
        return {
          AccessKeyMetadata: [...(keys.get(userName)?.values() ?? [])].map((key) => ({
            UserName: userName,
            AccessKeyId: key.AccessKeyId,
            Status: key.Status,
          })),
        };
      }
      if (command instanceof DeleteUserCommand) {
        const userName = command.input.UserName!;
        if (!users.has(userName)) {
          throw Object.assign(new Error("missing"), { name: "NoSuchEntityException" });
        }
        if ((keys.get(userName)?.size ?? 0) > 0) throw new Error("user still has keys");
        users.delete(userName);
        keys.delete(userName);
        return {};
      }
      if (command instanceof GetUserCommand) {
        const userName = command.input.UserName!;
        if (!users.has(userName) || options.missingUser) {
          throw Object.assign(new Error("missing"), { name: "NoSuchEntityException" });
        }
        return { User: { UserName: userName } };
      }
      throw new Error(`Unexpected command: ${String(command)}`);
    },
  };

  return {
    client: client as unknown as IAMClient,
    users,
    keys,
  };
}

describe("AwsIamCredentialProvider", () => {
  it("creates one IAM user and access key with no attached policies", async () => {
    const aws = fakeAwsClient();
    const provider = new AwsIamCredentialProvider(aws.client);

    const provisioned = await provider.create({
      organizationId: "org_1",
      honeytokenId: "ht_1",
      credentialId: "11111111-1111-1111-1111-111111111111",
      credentialType: AWS_CREDENTIAL_TYPE,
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
    const aws = fakeAwsClient({ failCreateAccessKey: true });
    const provider = new AwsIamCredentialProvider(aws.client);

    await expect(
      provider.create({
        organizationId: "org_1",
        honeytokenId: "ht_1",
        credentialId: "cred-1",
        credentialType: AWS_CREDENTIAL_TYPE,
      }),
    ).rejects.toThrow("access key denied");

    expect(aws.users.size).toBe(0);
  });

  it("revokes idempotently, rotates keys, deletes the user, and reports status", async () => {
    const aws = fakeAwsClient();
    const provider = new AwsIamCredentialProvider(aws.client);
    const provisioned = await provider.create({
      organizationId: "org_1",
      honeytokenId: "ht_1",
      credentialId: "cred-1",
      credentialType: AWS_CREDENTIAL_TYPE,
    });
    const ref = {
      providerResourceId: provisioned.providerResourceId,
      metadata: provisioned.metadata,
    };

    expect(await provider.getStatus(ref)).toBe("active");

    const rotated = await provider.rotate(ref);
    expect(rotated.detectionIdentifiers[0]?.value).toBe("AKIAFAKE2");
    expect(
      (await provider.getStatus({
        providerResourceId: rotated.providerResourceId,
        metadata: rotated.metadata,
      })),
    ).toBe("active");
    expect(aws.keys.get(rotated.providerResourceId)?.size).toBe(1);

    await provider.revoke({
      providerResourceId: rotated.providerResourceId,
      metadata: rotated.metadata,
    });
    await provider.revoke({
      providerResourceId: rotated.providerResourceId,
      metadata: rotated.metadata,
    });
    expect(await provider.getStatus({
      providerResourceId: rotated.providerResourceId,
      metadata: rotated.metadata,
    })).toBe("revoked");

    await provider.delete({
      providerResourceId: rotated.providerResourceId,
      metadata: rotated.metadata,
    });
    expect(aws.users.has(rotated.providerResourceId)).toBe(false);
    expect(aws.keys.size).toBe(0);
    expect(await provider.getStatus({
      providerResourceId: rotated.providerResourceId,
      metadata: rotated.metadata,
    })).toBe("deleted");

    await provider.delete({
      providerResourceId: rotated.providerResourceId,
      metadata: rotated.metadata,
    });
  });

  it("keeps the old key if rotation cannot revoke it, and refuses refs without a key id", async () => {
    const aws = fakeAwsClient();
    const provider = new AwsIamCredentialProvider(aws.client);
    const provisioned = await provider.create({
      organizationId: "org_1",
      honeytokenId: "ht_1",
      credentialId: "cred-1",
      credentialType: AWS_CREDENTIAL_TYPE,
    });

    await expect(
      provider.revoke({ providerResourceId: provisioned.providerResourceId, metadata: {} }),
    ).rejects.toBeInstanceOf(ValidationError);

    const failingAws = fakeAwsClient({ failDeleteAccessKeyId: "AKIAFAKE1" });
    const failingProvider = new AwsIamCredentialProvider(failingAws.client);
    const created = await failingProvider.create({
      organizationId: "org_1",
      honeytokenId: "ht_1",
      credentialId: "cred-2",
      credentialType: AWS_CREDENTIAL_TYPE,
    });
    await expect(
      failingProvider.rotate({
        providerResourceId: created.providerResourceId,
        metadata: created.metadata,
      }),
    ).rejects.toThrow("delete denied");
    expect(failingAws.keys.get(created.providerResourceId)?.size).toBe(1);
  });

  it("registers in the provider registry by provider and credential type", () => {
    const aws = fakeAwsClient();
    const provider = new AwsIamCredentialProvider(aws.client);
    const registry = new ProviderRegistry();
    registry.registerCredentialProvider(provider);

    expect(registry.getCredentialProvider(AWS_PROVIDER_CODE, AWS_CREDENTIAL_TYPE)).toBe(provider);
    expect(() => registry.getCredentialProvider("aws", "other")).toThrow(ValidationError);
  });
});
