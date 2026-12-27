import {
  CreateAccessKeyCommand,
  CreateUserCommand,
  DeleteAccessKeyCommand,
  DeleteUserCommand,
  GetUserCommand,
  ListAccessKeysCommand,
  type IAMClient,
} from "@aws-sdk/client-iam";
import {
  ValidationError,
  provisionedCredentialSchema,
  type CreateCredentialInput,
  type CredentialProvider,
  type ProviderAccountContext,
  type ProviderCapabilities,
  type ProviderCredentialRef,
  type ProviderCredentialStatus,
  type ProviderOperationOptions,
  type ProvisionedCredential,
} from "@honingbee/core";

export const AWS_PROVIDER_CODE = "aws";
export const AWS_CREDENTIAL_TYPE = "aws_iam_access_key";
export const AWS_ACCESS_KEY_ID_IDENTIFIER = "aws_access_key_id";
export const AWS_SECRET_ACCESS_KEY_COMPONENT = "aws_secret_access_key";

const IAM_USER_PREFIX = "ht-";
const IAM_USER_NAME_MAX_LENGTH = 64;
const IAM_USER_NAME_PATTERN = /[^\w+=,.@-]/g;

export type AwsIamClientResolver = (
  account: ProviderAccountContext,
  options?: ProviderOperationOptions,
) => Promise<IAMClient> | IAMClient;

export class AwsIamCredentialProvider implements CredentialProvider {
  readonly providerCode = AWS_PROVIDER_CODE;
  readonly credentialType = AWS_CREDENTIAL_TYPE;
  readonly capabilities: ProviderCapabilities = {
    create: true,
    revoke: true,
    rotate: true,
    delete: true,
    getStatus: true,
  };

  constructor(private readonly clientSource: IAMClient | AwsIamClientResolver) {}

  async create(input: CreateCredentialInput): Promise<ProvisionedCredential> {
    const client = await resolveClient(this.clientSource, input.account);
    const userName = iamUserName(input.credentialId);
    let userCreated = false;

    try {
      await client.send(new CreateUserCommand({ UserName: userName }));
      userCreated = true;
      return await this.createKey(client, userName);
    } catch (error) {
      if (userCreated) {
        await this.deleteUserBestEffort(client, userName);
      }
      throw error;
    }
  }

  async revoke(ref: ProviderCredentialRef): Promise<void> {
    const client = await resolveClient(this.clientSource, ref.account);
    const accessKeyId = accessKeyIdFromRef(ref);
    try {
      await client.send(
        new DeleteAccessKeyCommand({
          UserName: ref.providerResourceId,
          AccessKeyId: accessKeyId,
        }),
      );
    } catch (error) {
      if (!isNoSuchEntity(error)) throw error;
    }
  }

  async rotate(ref: ProviderCredentialRef): Promise<ProvisionedCredential> {
    const client = await resolveClient(this.clientSource, ref.account);
    const oldAccessKeyId = accessKeyIdFromRef(ref);
    const provisioned = await this.createKey(client, ref.providerResourceId);

    try {
      await client.send(
        new DeleteAccessKeyCommand({
          UserName: ref.providerResourceId,
          AccessKeyId: oldAccessKeyId,
        }),
      );
    } catch (error) {
      if (!isNoSuchEntity(error)) {
        const newAccessKeyId = provisioned.detectionIdentifiers[0]?.value;
        if (newAccessKeyId) {
          await this.deleteKeyBestEffort(client, ref.providerResourceId, newAccessKeyId);
        }
        throw error;
      }
    }

    return provisioned;
  }

  async delete(ref: ProviderCredentialRef, options: ProviderOperationOptions = {}): Promise<void> {
    const client = await resolveClient(this.clientSource, ref.account, options);
    const userName = ref.providerResourceId;
    const sendOptions = { abortSignal: options.signal };

    try {
      const listed = await client.send(new ListAccessKeysCommand({ UserName: userName }), sendOptions);
      for (const metadata of listed.AccessKeyMetadata ?? []) {
        if (metadata.AccessKeyId) {
          await this.deleteKeyBestEffort(client, userName, metadata.AccessKeyId, options);
        }
      }
    } catch (error) {
      if (isNoSuchEntity(error)) return;
      throw error;
    }

    try {
      await client.send(new DeleteUserCommand({ UserName: userName }), sendOptions);
    } catch (error) {
      if (!isNoSuchEntity(error)) throw error;
    }
  }

  async getStatus(
    ref: ProviderCredentialRef,
    options: ProviderOperationOptions = {},
  ): Promise<ProviderCredentialStatus> {
    const client = await resolveClient(this.clientSource, ref.account, options);
    const sendOptions = { abortSignal: options.signal };
    try {
      await client.send(new GetUserCommand({ UserName: ref.providerResourceId }), sendOptions);
    } catch (error) {
      if (isNoSuchEntity(error)) return "deleted";
      throw error;
    }

    const accessKeyId = optionalAccessKeyIdFromRef(ref);
    if (!accessKeyId) return "unknown";

    const listed = await client.send(
      new ListAccessKeysCommand({ UserName: ref.providerResourceId }),
      sendOptions,
    );
    const key = (listed.AccessKeyMetadata ?? []).find(
      (metadata) => metadata.AccessKeyId === accessKeyId,
    );
    if (!key) return "revoked";
    return key.Status === "Active" ? "active" : "revoked";
  }

  private async createKey(
    client: IAMClient,
    userName: string,
  ): Promise<ProvisionedCredential> {
    const response = await client.send(new CreateAccessKeyCommand({ UserName: userName }));
    const accessKey = response.AccessKey;
    if (!accessKey?.AccessKeyId || !accessKey.SecretAccessKey) {
      throw new Error("AWS did not return an access key ID and secret access key");
    }

    return provisionedCredentialSchema.parse({
      providerResourceId: userName,
      secrets: [{ type: AWS_SECRET_ACCESS_KEY_COMPONENT, value: accessKey.SecretAccessKey }],
      detectionIdentifiers: [
        { type: AWS_ACCESS_KEY_ID_IDENTIFIER, value: accessKey.AccessKeyId },
      ],
      metadata: {
        userName,
        accessKeyId: accessKey.AccessKeyId,
      },
    });
  }

  private async deleteKeyBestEffort(
    client: IAMClient,
    userName: string,
    accessKeyId: string,
    options: ProviderOperationOptions = {},
  ): Promise<void> {
    try {
      await client.send(
        new DeleteAccessKeyCommand({ UserName: userName, AccessKeyId: accessKeyId }),
        { abortSignal: options.signal },
      );
    } catch (error) {
      if (!isNoSuchEntity(error)) throw error;
    }
  }

  private async deleteUserBestEffort(client: IAMClient, userName: string): Promise<void> {
    try {
      await client.send(new DeleteUserCommand({ UserName: userName }));
    } catch {
      // The original provisioning error is more useful than a cleanup failure.
    }
  }
}

export function iamUserName(credentialId: string): string {
  const sanitized = credentialId.replace(IAM_USER_NAME_PATTERN, "-");
  return `${IAM_USER_PREFIX}${sanitized}`.slice(0, IAM_USER_NAME_MAX_LENGTH);
}

async function resolveClient(
  clientSource: IAMClient | AwsIamClientResolver,
  account: ProviderAccountContext,
  options: ProviderOperationOptions = {},
): Promise<IAMClient> {
  return typeof clientSource === "function"
    ? await clientSource(account, options)
    : clientSource;
}

function optionalAccessKeyIdFromRef(ref: ProviderCredentialRef): string | null {
  const value = ref.metadata.accessKeyId;
  return typeof value === "string" && value.length > 0 ? value : null;
}

function accessKeyIdFromRef(ref: ProviderCredentialRef): string {
  const accessKeyId = optionalAccessKeyIdFromRef(ref);
  if (!accessKeyId) {
    throw new ValidationError("AWS credential reference is missing metadata.accessKeyId");
  }
  return accessKeyId;
}

function isNoSuchEntity(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    ("name" in error || "Code" in error) &&
    ((error as { name?: unknown }).name === "NoSuchEntityException" ||
      (error as { Code?: unknown }).Code === "NoSuchEntity")
  );
}
