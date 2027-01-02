import type { MessageKey } from "../i18n";

export interface PlacementSuggestion {
  names: readonly string[];
  hintKey: MessageKey;
  profileName: string;
}

const PLACEMENT_SUGGESTIONS: Record<string, PlacementSuggestion> = {
  git_repository: {
    names: ["reporting-sync", "media-backup", "docs-config"],
    profileName: "work",
    hintKey: "placement.hint.git_repository",
  },
  ci_cd_environment: {
    names: ["staging-deploy", "preview", "build-tools"],
    profileName: "ci",
    hintKey: "placement.hint.ci_cd_environment",
  },
  configuration_file: {
    names: ["reporting-sync", "invoice-helper", "backup-worker"],
    profileName: "work",
    hintKey: "placement.hint.configuration_file",
  },
  developer_documentation: {
    names: ["local-setup", "integration-guide", "reporting-sync"],
    profileName: "work",
    hintKey: "placement.hint.developer_documentation",
  },
  shared_storage: {
    names: ["media-archive", "team-share", "finance-backup"],
    profileName: "work",
    hintKey: "placement.hint.shared_storage",
  },
  internal_application: {
    names: ["invoice-helper", "reporting-sync", "customer-export"],
    profileName: "work",
    hintKey: "placement.hint.internal_application",
  },
  other: {
    names: ["work", "reporting-sync", "media-backup"],
    profileName: "work",
    hintKey: "placement.hint.other",
  },
};

export function getPlacementSuggestion(placementType: string | null): PlacementSuggestion {
  if (!placementType) return PLACEMENT_SUGGESTIONS.other!;
  return PLACEMENT_SUGGESTIONS[placementType] ?? PLACEMENT_SUGGESTIONS.other!;
}

export interface PlacementSnippet {
  id: string;
  titleKey: MessageKey;
  noteKey: MessageKey;
  code: string;
}

export function buildPlacementSnippets(input: {
  placementType: string | null;
  accessKeyId: string;
  secretAccessKey: string;
}): PlacementSnippet[] {
  const suggestion = getPlacementSuggestion(input.placementType);
  const profile = suggestion.profileName;
  const project = suggestion.names[0] ?? "reporting-sync";
  return [
    {
      id: "profile",
      titleKey: "placement.snippet.profile.title",
      noteKey: "placement.snippet.profile.note",
      code: `[profile ${profile}]\nregion = eu-west-1\naws_access_key_id = ${input.accessKeyId}\naws_secret_access_key = ${input.secretAccessKey}`,
    },
    {
      id: "dotenv",
      titleKey: "placement.snippet.dotenv.title",
      noteKey: "placement.snippet.dotenv.note",
      code: `# ${project} private repo .env\nAWS_ACCESS_KEY_ID=${input.accessKeyId}\nAWS_SECRET_ACCESS_KEY=${input.secretAccessKey}\nAWS_REGION=eu-west-1`,
    },
    {
      id: "ci",
      titleKey: "placement.snippet.ci.title",
      noteKey: "placement.snippet.ci.note",
      code: `# Protected GitHub Environment (for example: staging)\n# Add these values as environment secrets:\nAWS_ACCESS_KEY_ID=${input.accessKeyId}\nAWS_SECRET_ACCESS_KEY=${input.secretAccessKey}`,
    },
    {
      id: "config",
      titleKey: "placement.snippet.config.title",
      noteKey: "placement.snippet.config.note",
      code: `# config/${project}.env\nAWS_ACCESS_KEY_ID=${input.accessKeyId}\nAWS_SECRET_ACCESS_KEY=${input.secretAccessKey}\nAWS_REGION=eu-west-1`,
    },
  ];
}
