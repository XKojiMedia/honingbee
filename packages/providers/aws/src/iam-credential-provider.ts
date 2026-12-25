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
  type ProviderCapabilities,
  type ProviderCredentialRef,
  type ProviderCredentialStatus,
  type ProvisionedCredential,
} from "@honingbee/core";

export const AWS_PROVIDER_CODE = "aws";
export const AWS_CREDENTIAL_TYPE = "aws_iam_access_key";
export const AWS_ACCESS_KEY_ID_IDENTIFIER = "aws_access_key_id";
export const AWS_SECRET_ACCESS_KEY_COMPONENT = "aws_secret_access_key";

const IAM_USER_PREFIX = "ht-";
const IAM_USER_NAME_MAX_LENGTH = 64;
const IAM_USER_NAME_PATTERN = /[^\w+=,.@-]/g;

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

  constructor(private readonly client: IAMClient) {}

  async create(input: CreateCredentialInput): Promise<ProvisionedCredential> {
    const userName = iamUserName(input.credentialId);
    let userCreated = false;

    try {
      await this.client.send(new CreateUserCommand({ UserName: userName }));
      userCreated = true;
      return await this.createKey(userName);
    } catch (error) {
      if (userCreated) {
        await this.deleteUserBestEffort(userName);
      }
      throw error;
    }
  }

  async revoke(ref: ProviderCredentialRef): Promise<void> {
    const accessKeyId = accessKeyIdFromRef(ref);
    try {
      await this.client.send(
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
    const oldAccessKeyId = accessKeyIdFromRef(ref);
    const provisioned = await this.createKey(ref.providerResourceId);

    try {
      await this.client.send(
        new DeleteAccessKeyCommand({
          UserName: ref.providerResourceId,
          AccessKeyId: oldAccessKeyId,
        }),
      );
    } catch (error) {
      if (!isNoSuchEntity(error)) {
        const newAccessKeyId = provisioned.detectionIdentifiers[0]?.value;
        if (newAccessKeyId) {
          await this.deleteKeyBestEffort(ref.providerResourceId, newAccessKeyId);
        }
        throw error;
      }
    }

    return provisioned;
  }

  async delete(ref: ProviderCredentialRef): Promise<void> {
    const userName = ref.providerResourceId;

    try {
      const listed = await this.client.send(new ListAccessKeysCommand({ UserName: userName }));
      for (const metadata of listed.AccessKeyMetadata ?? []) {
        if (metadata.AccessKeyId) {
          await this.deleteKeyBestEffort(userName, metadata.AccessKeyId);
        }
      }
    } catch (error) {
      if (isNoSuchEntity(error)) return;
      throw error;
    }

    try {
      await this.client.send(new DeleteUserCommand({ UserName: userName }));
    } catch (error) {
      if (!isNoSuchEntity(error)) throw error;
    }
  }

  async getStatus(ref: ProviderCredentialRef): Promise<ProviderCredentialStatus> {
    try {
      await this.client.send(new GetUserCommand({ UserName: ref.providerResourceId }));
    } catch (error) {
      if (isNoSuchEntity(error)) return "deleted";
      throw error;
    }

    const accessKeyId = optionalAccessKeyIdFromRef(ref);
    if (!accessKeyId) return "unknown";

    const listed = await this.client.send(
      new ListAccessKeysCommand({ UserName: ref.providerResourceId }),
    );
    const key = (listed.AccessKeyMetadata ?? []).find(
      (metadata) => metadata.AccessKeyId === accessKeyId,
    );
    if (!key) return "revoked";
    return key.Status === "Active" ? "active" : "revoked";
  }

  private async createKey(userName: string): Promise<ProvisionedCredential> {
    const response = await this.client.send(new CreateAccessKeyCommand({ UserName: userName }));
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

  private async deleteKeyBestEffort(userName: string, accessKeyId: string): Promise<void> {
    try {
      await this.client.send(
        new DeleteAccessKeyCommand({ UserName: userName, AccessKeyId: accessKeyId }),
      );
    } catch (error) {
      if (!isNoSuchEntity(error)) throw error;
    }
  }

  private async deleteUserBestEffort(userName: string): Promise<void> {
    try {
      await this.client.send(new DeleteUserCommand({ UserName: userName }));
    } catch {
      // The original provisioning error is more useful than a cleanup failure.
    }
  }
}

export function iamUserName(credentialId: string): string {
  const sanitized = credentialId.replace(IAM_USER_NAME_PATTERN, "-");
  return `${IAM_USER_PREFIX}${sanitized}`.slice(0, IAM_USER_NAME_MAX_LENGTH);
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
