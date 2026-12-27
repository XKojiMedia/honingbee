import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const stacksRoot = join(repoRoot, "infra/terraform/stacks");

interface HoneytokenAccountConfig {
  name: string;
  email: string;
  capacityLimit: number;
  externalId: string;
  parentId?: string;
}

interface SetupConfig {
  managementProfile: string;
  platformProfile: string;
  managementAccountId: string;
  platformAccountId: string;
  region: string;
  platformUser: string;
  provisioningRoleName: string;
  bootstrapRoleName: string;
  iamUserAccessToBilling: "ALLOW" | "DENY";
  tags: Record<string, string>;
  honeytokenAccountTags?: Record<string, string>;
  honeytokenAccounts: Record<string, HoneytokenAccountConfig>;
  detectionIngestUrl?: string;
  alarmEmail?: string;
}

interface TerraformAccountOutput {
  account_id: string;
  name: string;
  email: string;
  bootstrap_role_arn: string;
}

interface OrgAccount {
  Id: string;
  Email: string;
  Name: string;
  Status?: string;
}

interface CommandResult {
  status: number;
  stdout: string;
  stderr: string;
}

const args = process.argv.slice(2);
const SCRIPT_PREFIX = "[honingbee]";

function logScript(message = ""): void {
  for (const line of message.split("\n")) {
    console.log(line ? `${SCRIPT_PREFIX} ${line}` : SCRIPT_PREFIX);
  }
}

function logScriptError(message: string): void {
  const lines = message.split("\n");
  console.error(`${SCRIPT_PREFIX} ERROR: ${lines[0] ?? ""}`);
  for (const line of lines.slice(1)) {
    console.error(`${SCRIPT_PREFIX}   ${line}`);
  }
}

function printUsage(): void {
  logScript(`Usage: pnpm aws:setup -- --yes [--config <path>]

Runs the Terraform stacks in order:
  1. organization-accounts (management account profile)
  2. cloudtrail-logs (platform account profile)
  3. platform-identity (platform account profile)
  4. honeytoken-account (management profile + per-account bootstrap role)

Existing Terraform state is reused and already-created Organization accounts
are discovered by email and imported instead of recreated. Requires --yes to
confirm Terraform apply/import operations; review the config and Terraform plan
output carefully before running.

Default config: infra/terraform/setup.local.json
Start from:    infra/terraform/setup.example.json`);
}

function configPathFromArgs(argv: string[]): string {
  const index = argv.indexOf("--config");
  if (index !== -1) {
    const value = argv[index + 1];
    if (!value) throw new Error("--config requires a path");
    return resolve(repoRoot, value);
  }
  return join(repoRoot, "infra/terraform/setup.local.json");
}

export function loadConfig(path: string): SetupConfig {
  if (!existsSync(path)) {
    throw new Error(
      `Setup config not found at ${path}. Copy infra/terraform/setup.example.json to infra/terraform/setup.local.json and fill it in.`,
    );
  }
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(`Could not parse ${path}: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (typeof raw !== "object" || raw === null) throw new Error("Setup config must be a JSON object");
  const config = raw as Partial<SetupConfig>;

  const requiredStrings: (keyof SetupConfig)[] = [
    "managementProfile",
    "platformProfile",
    "managementAccountId",
    "platformAccountId",
    "region",
    "platformUser",
    "provisioningRoleName",
    "bootstrapRoleName",
    "iamUserAccessToBilling",
  ];
  for (const key of requiredStrings) {
    if (typeof config[key] !== "string" || !(config[key] as string).trim()) {
      throw new Error(`Setup config is missing string field "${key}"`);
    }
  }
  for (const key of ["managementAccountId", "platformAccountId"] as const) {
    if (!/^[0-9]{12}$/.test(config[key] as string)) {
      throw new Error(`${key} must be a 12-digit AWS account ID`);
    }
  }
  if (config.managementAccountId === config.platformAccountId) {
    throw new Error("managementAccountId and platformAccountId must be different accounts");
  }
  if (config.iamUserAccessToBilling !== "ALLOW" && config.iamUserAccessToBilling !== "DENY") {
    throw new Error("iamUserAccessToBilling must be ALLOW or DENY");
  }
  if (typeof config.tags !== "object" || config.tags === null || Array.isArray(config.tags)) {
    throw new Error("tags must be an object of string values");
  }
  for (const [key, value] of Object.entries(config.tags)) {
    if (typeof value !== "string") throw new Error(`tags.${key} must be a string`);
  }
  if (config.honeytokenAccountTags !== undefined) {
    if (
      typeof config.honeytokenAccountTags !== "object" ||
      config.honeytokenAccountTags === null ||
      Array.isArray(config.honeytokenAccountTags)
    ) {
      throw new Error("honeytokenAccountTags must be an object of string values");
    }
    for (const [key, value] of Object.entries(config.honeytokenAccountTags)) {
      if (typeof value !== "string") throw new Error(`honeytokenAccountTags.${key} must be a string`);
    }
  }
  if (config.alarmEmail !== undefined) {
    if (
      typeof config.alarmEmail !== "string" ||
      config.alarmEmail.trim().length > 254 ||
      !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(
        config.alarmEmail.trim(),
      )
    ) {
      throw new Error("alarmEmail must be a valid email address");
    }
    if (
      typeof config.detectionIngestUrl !== "string" ||
      config.detectionIngestUrl.trim().length === 0
    ) {
      throw new Error("alarmEmail requires detectionIngestUrl to enable EventBridge ingest");
    }
    config.alarmEmail = config.alarmEmail.trim();
  }
  if (config.detectionIngestUrl !== undefined) {
    if (typeof config.detectionIngestUrl !== "string") {
      throw new Error(
        "detectionIngestUrl must be an https://<host>/api/ingest/aws/cloudtrail URL",
      );
    }
    const trimmed = config.detectionIngestUrl.trim();
    let url: URL | null = null;
    try {
      url = new URL(trimmed);
    } catch {
      url = null;
    }
    if (
      !url ||
      url.protocol !== "https:" ||
      url.username !== "" ||
      url.password !== "" ||
      url.port !== "" ||
      url.search !== "" ||
      url.hash !== "" ||
      url.pathname !== "/api/ingest/aws/cloudtrail" ||
      !/^[A-Za-z0-9.-]+$/.test(url.hostname)
    ) {
      throw new Error(
        "detectionIngestUrl must be an https://<host>/api/ingest/aws/cloudtrail URL without credentials, port, query, or fragment",
      );
    }
  }
  if (
    typeof config.honeytokenAccounts !== "object" ||
    config.honeytokenAccounts === null ||
    Array.isArray(config.honeytokenAccounts)
  ) {
    throw new Error("honeytokenAccounts must be an object keyed by account name");
  }
  const accounts = config.honeytokenAccounts as Record<string, Partial<HoneytokenAccountConfig>>;
  if (Object.keys(accounts).length === 0) {
    throw new Error("honeytokenAccounts must contain at least one account");
  }
  const seenEmails = new Set<string>();
  for (const [key, account] of Object.entries(accounts)) {
    if (!/^[A-Za-z0-9_-]+$/.test(key)) {
      throw new Error(`honeytokenAccounts key "${key}" must use only letters, digits, _ or -`);
    }
    if (!account || typeof account.name !== "string" || !account.name.trim()) {
      throw new Error(`honeytokenAccounts.${key}.name is required`);
    }
    if (!account.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account.email)) {
      throw new Error(`honeytokenAccounts.${key}.email must be a valid email address`);
    }
    const normalizedEmail = account.email.toLowerCase();
    if (seenEmails.has(normalizedEmail)) {
      throw new Error(`Duplicate root email in honeytokenAccounts: ${account.email}`);
    }
    seenEmails.add(normalizedEmail);
    if (
      account.capacityLimit !== undefined &&
      (!Number.isInteger(account.capacityLimit) || account.capacityLimit <= 0)
    ) {
      throw new Error(`honeytokenAccounts.${key}.capacityLimit must be a positive integer`);
    }
    account.capacityLimit ??= 3750;
    if (
      typeof account.externalId !== "string" ||
      account.externalId.trim().length < 8 ||
      /\s/.test(account.externalId)
    ) {
      throw new Error(
        `honeytokenAccounts.${key}.externalId is required (at least 8 characters, no spaces)`,
      );
    }
  }
  return config as SetupConfig;
}

function run(
  command: string,
  commandArgs: string[],
  options: {
    cwd: string;
    env?: NodeJS.ProcessEnv;
    inheritEnv?: boolean;
    inherit?: boolean;
    allowFailure?: boolean;
    label?: string;
  } = {
    cwd: repoRoot,
  },
): CommandResult {
  const label = options.label ?? [command, ...commandArgs].join(" ");
  if (options.inherit) {
    logScript(`┌─ ${label} — subcommand output starts below ─`);
  }
  const result = spawnSync(command, commandArgs, {
    cwd: options.cwd,
    env:
      options.inheritEnv === false
        ? { ...options.env }
        : { ...process.env, TF_IN_AUTOMATION: "1", ...options.env },
    encoding: "utf8",
    stdio: options.inherit ? "inherit" : ["ignore", "pipe", "pipe"],
  });
  if (options.inherit) {
    const outcome = result.error ? "spawn error" : `exit ${result.status ?? 1}`;
    logScript(`└─ ${label} finished (${outcome})`);
  }
  if (result.error) {
    if (options.allowFailure) {
      return { status: 1, stdout: "", stderr: result.error.message };
    }
    throw new Error(`Failed to run ${command}: ${result.error.message}`);
  }
  const status = result.status ?? 1;
  const stdout = typeof result.stdout === "string" ? result.stdout : "";
  const stderr = typeof result.stderr === "string" ? result.stderr : "";
  if (status !== 0 && !options.allowFailure) {
    throw new Error(
      `Command failed (${status}): ${command} ${commandArgs.join(" ")}\n${stdout}${stderr}`,
    );
  }
  return { status, stdout, stderr };
}

function profileEnv(profile: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const key of [
    "AWS_ACCESS_KEY_ID",
    "AWS_SECRET_ACCESS_KEY",
    "AWS_SESSION_TOKEN",
    "AWS_PROFILE",
    "AWS_DEFAULT_PROFILE",
    "AWS_DEFAULT_REGION",
    "AWS_REGION",
  ]) {
    delete env[key];
  }
  env.AWS_PROFILE = profile;
  env.TF_IN_AUTOMATION = "1";
  return env;
}

function isExpiredOrMissingCredentials(message: string): boolean {
  return /session has expired|reauthenticate using|expiredtoken|expired token|security token included in the request is invalid|invalidclienttokenid|unrecognizedclientexception|unable to locate credentials|no credentials/i.test(
    message,
  );
}

export interface ProfileAuthContext {
  accountId?: string;
  label?: string;
}

export function annotateProfileAuthError(
  error: unknown,
  profile: string,
  context: ProfileAuthContext = {},
): Error {
  const message = error instanceof Error ? error.message : String(error);
  if (!isExpiredOrMissingCredentials(message)) {
    return error instanceof Error ? error : new Error(message);
  }
  const label = context.label ? ` (${context.label})` : "";
  const accountLine = context.accountId
    ? `\nExpected AWS account ID: ${context.accountId}`
    : "";
  return new Error(
    `AWS credentials for profile "${profile}"${label} are missing or expired.${accountLine}\nReauthenticate with:\n  aws login --profile ${profile}\nNote: aws login has no account-ID flag; select the expected AWS account in the login prompt.\nThen rerun:\n  pnpm aws:setup -- --yes`,
  );
}

function terraform(
  stackName: string,
  tfArgs: string[],
  profile: string,
  options: { inherit?: boolean; allowFailure?: boolean } = {},
): CommandResult {
  try {
    return run("terraform", tfArgs, {
      cwd: join(stacksRoot, stackName),
      env: profileEnv(profile),
      inheritEnv: false,
      label: `terraform ${tfArgs[0] ?? ""} (${stackName})`,
      ...options,
    });
  } catch (error) {
    throw annotateProfileAuthError(error, profile);
  }
}

function verifyProfile(profile: string, expectedAccountId: string, label: string): void {
  let result: CommandResult;
  try {
    result = run("aws", [
      "sts",
      "get-caller-identity",
      "--profile",
      profile,
      "--output",
      "json",
    ], { cwd: repoRoot, env: profileEnv(profile), inheritEnv: false });
  } catch (error) {
    throw annotateProfileAuthError(error, profile, {
      accountId: expectedAccountId,
      label,
    });
  }
  const identity = JSON.parse(result.stdout) as { Account?: string; Arn?: string };
  if (identity.Account !== expectedAccountId) {
    throw new Error(
      `${label} profile "${profile}" is signed in to account ${identity.Account ?? "unknown"} (${identity.Arn ?? "unknown ARN"}), expected ${expectedAccountId}.`,
    );
  }
  logScript(`✓ ${label} profile "${profile}" → ${identity.Account} (${identity.Arn})`);
}

function writeVars(tempDir: string, name: string, vars: Record<string, unknown>): string {
  const path = join(tempDir, `${name}.tfvars.json`);
  writeFileSync(path, JSON.stringify(vars, null, 2), { mode: 0o600 });
  return path;
}

function ensureWorkspace(stackName: string, workspace: string, profile: string): void {
  const listed = terraform(stackName, ["workspace", "list"], profile);
  const workspaces = listed.stdout
    .split("\n")
    .map((line) => line.replace(/^\*?\s*/, "").trim())
    .filter(Boolean);
  if (!workspaces.includes(workspace)) {
    logScript(`Creating Terraform workspace ${workspace} in ${stackName}...`);
    terraform(stackName, ["workspace", "new", workspace], profile);
  }
  terraform(stackName, ["workspace", "select", workspace], profile);
}

function listOrganizationAccounts(profile: string): OrgAccount[] {
  let result: CommandResult;
  try {
    result = run("aws", [
      "organizations",
      "list-accounts",
      "--profile",
      profile,
      "--output",
      "json",
    ], { cwd: repoRoot, env: profileEnv(profile), inheritEnv: false });
  } catch (error) {
    throw annotateProfileAuthError(error, profile);
  }
  const parsed = JSON.parse(result.stdout) as { Accounts?: OrgAccount[] };
  return parsed.Accounts ?? [];
}

function main(): void {
  if (!args.includes("--yes")) {
    throw new Error(
      "Refusing to apply Terraform changes without --yes. Review setup config and Terraform plans, then run: pnpm aws:setup -- --yes",
    );
  }
  const configPath = configPathFromArgs(args);
  const config = loadConfig(configPath);
  logScript(`Loaded config: ${configPath}`);

  const outputPath = join(repoRoot, "infra/terraform/setup.local.outputs.json");
  const detectionIngestUrl = config.detectionIngestUrl?.trim() || null;
  if (detectionIngestUrl && config.region !== "us-east-1") {
    throw new Error(
      "detectionIngestUrl (hybrid EventBridge) currently requires region us-east-1",
    );
  }
  let existingIngestKey: string | null = null;
  if (existsSync(outputPath)) {
    try {
      const existing = JSON.parse(readFileSync(outputPath, "utf8")) as {
        detectionIngestApiKey?: unknown;
      };
      if (
        typeof existing.detectionIngestApiKey === "string" &&
        existing.detectionIngestApiKey.trim().length >= 32
      ) {
        existingIngestKey = existing.detectionIngestApiKey.trim();
      }
    } catch {
      existingIngestKey = null;
    }
  }
  const detectionIngestApiKey = detectionIngestUrl
    ? (existingIngestKey ?? randomBytes(32).toString("base64url"))
    : null;

  run("terraform", ["version"], { cwd: repoRoot });
  run("aws", ["--version"], { cwd: repoRoot });

  const profileChecks = [
    {
      profile: config.managementProfile,
      accountId: config.managementAccountId,
      label: "Management account",
    },
    {
      profile: config.platformProfile,
      accountId: config.platformAccountId,
      label: "Platform account",
    },
  ];
  const authFailures: typeof profileChecks = [];
  for (const check of profileChecks) {
    try {
      verifyProfile(check.profile, check.accountId, check.label);
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.startsWith("AWS credentials for profile")
      ) {
        authFailures.push(check);
      } else {
        throw error;
      }
    }
  }
  if (authFailures.length > 0) {
    throw new Error(
      `AWS credentials are missing or expired for:\n${authFailures
        .map(
          (failure) =>
            `- profile "${failure.profile}" (${failure.label}), expected AWS account ID ${failure.accountId}`,
        )
        .join("\n")}\n\nReauthenticate with:\n${authFailures
        .map((failure) => `  aws login --profile ${failure.profile}`)
        .join("\n")}\n\nNote: aws login has no account-ID flag; select the expected AWS account in the login prompt.\nThen rerun:\n  pnpm aws:setup -- --yes`,
    );
  }

  const tempDir = mkdtempSync(join(tmpdir(), "honingbee-aws-setup-"));
  try {
    const cloudtrailTrailName = "honingbee-cloudtrail";

    logScript("\n[1/4] Initializing Terraform stacks...");
    const initProfiles: Record<string, string> = {
      "organization-accounts": config.managementProfile,
      "cloudtrail-logs": config.platformProfile,
      "platform-identity": config.platformProfile,
      "honeytoken-account": config.managementProfile,
    };
    for (const [stack, profile] of Object.entries(initProfiles)) {
      logScript(`  init ${stack}`);
      terraform(stack, ["init", "-input=false"], profile);
    }

    logScript("\n[2/4] Creating/discovering honeytoken member accounts...");
    const orgVars = writeVars(tempDir, "organization-accounts", {
      region: config.region,
      honeytoken_accounts: Object.fromEntries(
        Object.entries(config.honeytokenAccounts).map(([key, account]) => [
          key,
          {
            name: account.name,
            email: account.email,
            ...(account.parentId ? { parent_id: account.parentId } : {}),
          },
        ]),
      ),
      bootstrap_role_name: config.bootstrapRoleName,
      iam_user_access_to_billing: config.iamUserAccessToBilling,
      tags: config.tags,
    });

    const orgState = terraform("organization-accounts", ["state", "list"], config.managementProfile, {
      allowFailure: true,
    });
    const managedAddresses = new Set(
      orgState.stdout
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
    );
    const orgAccounts = listOrganizationAccounts(config.managementProfile);
    const configuredByEmail = new Map(
      Object.entries(config.honeytokenAccounts).map(([key, account]) => [
        account.email.toLowerCase(),
        key,
      ]),
    );

    // Refuse to apply if state contains accounts missing from config, and move
    // existing managed accounts whose config key differs (matched by email).
    for (const address of [...managedAddresses]) {
      const match = /^aws_organizations_account\.honeytoken\["([^"]+)"\]$/.exec(address);
      if (!match) continue;
      const stateKey = match[1]!;
      const shown = terraform("organization-accounts", ["state", "show", address], config.managementProfile);
      const idMatch = /^\s*(?:id|account_id)\s*=\s*"([^"]+)"/m.exec(shown.stdout);
      const accountId = idMatch?.[1];
      const orgAccount = orgAccounts.find((candidate) => candidate.Id === accountId);
      if (!orgAccount) {
        throw new Error(
          `Terraform state manages ${address} (${accountId ?? "unknown account"}), which was not found in AWS Organizations. Refusing to apply.`,
        );
      }
      const targetKey = configuredByEmail.get(orgAccount.Email.toLowerCase());
      if (!targetKey) {
        throw new Error(
          `Terraform state manages account ${orgAccount.Email} (${orgAccount.Id}) but it is not listed in setup config honeytokenAccounts. Add it to the config (same email) or remove it from Terraform state before re-running; refusing to apply to avoid removing the account from the Organization.`,
        );
      }
      if (targetKey !== stateKey) {
        const targetAddress = `aws_organizations_account.honeytoken["${targetKey}"]`;
        if (managedAddresses.has(targetAddress)) {
          throw new Error(`Cannot move ${address} to ${targetAddress}: target address is already managed.`);
        }
        logScript(`  Moving Terraform state for ${orgAccount.Email} from "${stateKey}" to "${targetKey}"...`);
        terraform("organization-accounts", ["state", "mv", address, targetAddress], config.managementProfile);
        managedAddresses.delete(address);
        managedAddresses.add(targetAddress);
      }
    }

    for (const [key, account] of Object.entries(config.honeytokenAccounts)) {
      const address = `aws_organizations_account.honeytoken["${key}"]`;
      if (managedAddresses.has(address)) continue;

      const existing = orgAccounts.find(
        (candidate) => candidate.Email.toLowerCase() === account.email.toLowerCase(),
      );
      if (existing) {
        if (existing.Status !== undefined && existing.Status !== "ACTIVE") {
          throw new Error(
            `Existing AWS account ${existing.Email} (${existing.Id}) is not ACTIVE (status: ${existing.Status}); refusing to import/mutate.`,
          );
        }
        logScript(
          `  Found existing AWS account ${existing.Email} (${existing.Id}); importing into Terraform state...`,
        );
        terraform(
          "organization-accounts",
          ["import", "-input=false", `-var-file=${orgVars}`, address, existing.Id],
          config.managementProfile,
        );
        managedAddresses.add(address);
      }
    }

    logScript("  Applying organization-accounts (existing accounts are no-ops)...");
    terraform(
      "organization-accounts",
      ["apply", "-input=false", "-auto-approve", `-var-file=${orgVars}`],
      config.managementProfile,
      { inherit: true },
    );
    const orgOutput = terraform("organization-accounts", ["output", "-json", "accounts"], config.managementProfile);
    const createdAccounts = JSON.parse(orgOutput.stdout) as Record<string, TerraformAccountOutput>;
    for (const key of Object.keys(config.honeytokenAccounts)) {
      if (!createdAccounts[key]) {
        throw new Error(`organization-accounts stack output is missing configured account "${key}"`);
      }
    }
    const accountIds = Object.values(createdAccounts).map((account) => account.account_id);

    logScript("\n[3/4] Configuring central CloudTrail S3 log bucket...");
    const cloudtrailVars = writeVars(tempDir, "cloudtrail-logs", {
      region: config.region,
      honeytoken_account_ids: accountIds,
      trail_name: cloudtrailTrailName,
      tags: config.tags,
    });
    terraform(
      "cloudtrail-logs",
      ["apply", "-input=false", "-auto-approve", `-var-file=${cloudtrailVars}`],
      config.platformProfile,
      { inherit: true },
    );
    const cloudtrailBucketName = terraform(
      "cloudtrail-logs",
      ["output", "-raw", "cloudtrail_bucket_name"],
      config.platformProfile,
    ).stdout.trim();
    const cloudtrailBucketArn = terraform(
      "cloudtrail-logs",
      ["output", "-raw", "cloudtrail_bucket_arn"],
      config.platformProfile,
    ).stdout.trim();
    if (
      !cloudtrailBucketName ||
      !/^honingbee-cloudtrail-[0-9]{12}-[a-z0-9-]+$/.test(cloudtrailBucketName)
    ) {
      throw new Error("cloudtrail-logs stack returned an invalid or empty bucket name");
    }
    if (!/^arn:[^:]+:s3:::.+$/.test(cloudtrailBucketArn)) {
      throw new Error("cloudtrail-logs stack returned an invalid or empty bucket ARN");
    }

    logScript("\n[4/4] Configuring platform identity and honeytoken account roles...");
    const platformVars = writeVars(tempDir, "platform-identity", {
      region: config.region,
      user_name: config.platformUser,
      honeytoken_account_ids: accountIds,
      provisioning_role_name: config.provisioningRoleName,
      cloudtrail_bucket_arn: cloudtrailBucketArn,
      tags: config.tags,
    });
    logScript("  Applying platform-identity...");
    terraform(
      "platform-identity",
      ["apply", "-input=false", "-auto-approve", `-var-file=${platformVars}`],
      config.platformProfile,
      { inherit: true },
    );
    const platformPrincipalArn = terraform(
      "platform-identity",
      ["output", "-raw", "platform_principal_arn"],
      config.platformProfile,
    ).stdout.trim();
    if (!/^arn:[^:]+:iam::[0-9]{12}:user\/.+$/.test(platformPrincipalArn)) {
      throw new Error("platform-identity stack returned an invalid platform principal ARN");
    }

    const roleArns: Record<string, string> = {};
    for (const [key, account] of Object.entries(createdAccounts)) {
      const workspace = `ht-${account.account_id}`;
      ensureWorkspace("honeytoken-account", workspace, config.managementProfile);
      const accountVars = writeVars(tempDir, `honeytoken-account-${account.account_id}`, {
        region: config.region,
        platform_principal_arn: platformPrincipalArn,
        external_id: config.honeytokenAccounts[key]!.externalId,
        role_name: config.provisioningRoleName,
        assume_role_arn: account.bootstrap_role_arn,
        cloudtrail_bucket_name: cloudtrailBucketName,
        ...(detectionIngestUrl
          ? {
              eventbridge_ingest_url: detectionIngestUrl,
              eventbridge_ingest_api_key: detectionIngestApiKey,
            }
          : {}),
        ...(config.alarmEmail ? { alarm_email: config.alarmEmail } : {}),
        tags: config.honeytokenAccountTags ?? config.tags,
      });
      logScript(
        `  Applying honeytoken-account for ${key} (${account.account_id}) in workspace ${workspace}...`,
      );
      terraform(
        "honeytoken-account",
        ["apply", "-input=false", "-auto-approve", `-var-file=${accountVars}`],
        config.managementProfile,
        { inherit: true },
      );
      roleArns[key] = terraform(
        "honeytoken-account",
        ["output", "-raw", "role_arn"],
        config.managementProfile,
      ).stdout.trim();
    }
    terraform("honeytoken-account", ["workspace", "select", "default"], config.managementProfile);

    const registrationPayloads = Object.entries(config.honeytokenAccounts).map(([key, account]) => ({
      providerCode: "aws",
      externalId: createdAccounts[key]?.account_id,
      name: account.name,
      capacityLimit: account.capacityLimit,
      metadata: {
        roleArn: roleArns[key],
        externalId: account.externalId,
        region: config.region,
      },
    }));
    writeFileSync(
      outputPath,
      JSON.stringify(
        {
          cloudtrailBucketName,
          platformPrincipalArn,
          ...(detectionIngestUrl
            ? {
                detectionIngestUrl,
                detectionIngestApiKey,
              }
            : {}),
          registrationPayloads,
        },
        null,
        2,
      ),
      { mode: 0o600 },
    );
    chmodSync(outputPath, 0o600);
    const redactedPayloads = registrationPayloads.map((payload) => ({
      ...payload,
      metadata: { ...payload.metadata, externalId: "<redacted; see setup.local.outputs.json>" },
    }));

    logScript("\nDone. Terraform-managed setup complete.");
    logScript(`Platform user ARN: ${platformPrincipalArn}`);
    logScript(`Central CloudTrail S3 bucket: ${cloudtrailBucketName}`);
    logScript("\nMember accounts:");
    for (const [key, account] of Object.entries(createdAccounts)) {
      logScript(
        `  ${key}: account_id=${account.account_id} role_arn=${roleArns[key]} capacityLimit=${config.honeytokenAccounts[key]?.capacityLimit}`,
      );
    }

    logScript(`
Outputs (including per-account externalIds${detectionIngestUrl ? " and detection ingest API key" : ""}) were written with mode 0600 to:
  ${outputPath}

Next manual steps:
1. Create an access key for the platform IAM user in account ${config.platformAccountId}:
     AWS_PROFILE=${config.platformProfile} aws iam create-access-key --user-name ${config.platformUser}
   Store the key ID/secret only in Dokploy secrets as AWS_ACCESS_KEY_ID/AWS_SECRET_ACCESS_KEY
   (and set AWS_REGION=${config.region}); use the same key for the API and worker services.
   ${detectionIngestUrl ? `Also set DETECTION_INGEST_API_KEY on the API service to the detectionIngestApiKey value in ${outputPath} so EventBridge ingestion can authenticate. EventBridge ingest failure/retry/throttling CloudWatch alarms were created per honeytoken account${config.alarmEmail ? "; confirm the SNS email subscription in each account" : "; add alarmEmail in setup config or subscribe to each account's honingbee-detection-ingest-alarms SNS topic"}.` : "To enable hybrid EventBridge low-latency ingestion later, add detectionIngestUrl to setup config and rerun setup, then set DETECTION_INGEST_API_KEY on the API service."}

2. After deploying the app and bootstrapping a platform admin, register each member account via
   POST /api/admin/provider-accounts (externalIds are in ${outputPath}):
${JSON.stringify(redactedPayloads, null, 2)}

3. Deploy the detection worker service (Dockerfile path: apps/worker/Dockerfile) with:
   DATABASE_URL, REDIS_URL=<self-hosted Redis URL with password/TLS>, CLOUDTRAIL_BUCKET=${cloudtrailBucketName},
   CLOUDTRAIL_PREFIX=AWSLogs/, AWS_REGION=${config.region}, WORKER_POLL_INTERVAL_SECONDS=60,
   NOTIFICATION_POLL_INTERVAL_SECONDS=10, the same platform AWS_ACCESS_KEY_ID/AWS_SECRET_ACCESS_KEY used by the API,
   and the same credential encryption keyring (CREDENTIAL_ENCRYPTION_KEY_V1/CREDENTIAL_ENCRYPTION_KEY_CURRENT) used by the API.
`);
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
}

const isEntrypoint =
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  if (args.includes("--help") || args.includes("-h")) {
    printUsage();
    process.exit(0);
  }
  try {
    main();
  } catch (error) {
    logScriptError(`\nSetup failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}
