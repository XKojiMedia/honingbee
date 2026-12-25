import {
  CreateAccessKeyCommand,
  CreateUserCommand,
  DeleteAccessKeyCommand,
  DeleteUserCommand,
  GetUserCommand,
  ListAccessKeysCommand,
  type IAMClient,
} from "@aws-sdk/client-iam";

export type FakeKey = { AccessKeyId: string; Status: "Active" | "Inactive" };

export interface FakeAwsClientOptions {
  failCreateAccessKey?: boolean;
  failDeleteAccessKeyId?: string;
  missingUser?: boolean;
}

export function createFakeAwsClient(options: FakeAwsClientOptions = {}) {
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
