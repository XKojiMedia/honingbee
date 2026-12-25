import { IAMClient } from "@aws-sdk/client-iam";
import { AssumeRoleCommand, STSClient } from "@aws-sdk/client-sts";
import type { ProviderDeploymentContext } from "@honingbee/core";
import type { AwsIamClientResolver } from "./iam-credential-provider";

/**
 * Creates IAM clients per provider deployment.
 * If deployment metadata contains `roleArn`, the platform's default AWS
 * credentials assume that role; otherwise the default credentials are used
 * directly (useful for a single account or local development).
 */
export function createAwsIamClientResolver(
  env: Record<string, string | undefined> = process.env,
): AwsIamClientResolver {
  return async (deployment: ProviderDeploymentContext) => {
    const region = metadataString(deployment, "region") ?? env.AWS_REGION ?? "us-east-1";
    const roleArn = metadataString(deployment, "roleArn");
    if (!roleArn) {
      return new IAMClient({ region });
    }

    const sts = new STSClient({ region });
    try {
      const response = await sts.send(
        new AssumeRoleCommand({
          RoleArn: roleArn,
          RoleSessionName: roleSessionName(deployment.externalId),
        }),
      );
      const credentials = response.Credentials;
      if (
        !credentials?.AccessKeyId ||
        !credentials.SecretAccessKey ||
        !credentials.SessionToken
      ) {
        throw new Error("AWS AssumeRole did not return temporary credentials");
      }
      return new IAMClient({
        region,
        credentials: {
          accessKeyId: credentials.AccessKeyId,
          secretAccessKey: credentials.SecretAccessKey,
          sessionToken: credentials.SessionToken,
        },
      });
    } finally {
      sts.destroy();
    }
  };
}

function metadataString(deployment: ProviderDeploymentContext, key: string): string | null {
  const value = deployment.metadata[key];
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function roleSessionName(externalId: string): string {
  const sanitized = `honingbee-${externalId}`.replace(/[^\w+=,.@-]/g, "-").slice(0, 64);
  return sanitized.length >= 2 ? sanitized : "honingbee";
}
