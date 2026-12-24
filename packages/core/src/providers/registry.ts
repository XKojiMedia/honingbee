import { ValidationError } from "../errors";
import type {
  CredentialProvider,
  DetectionProvider,
  ProviderAccountAllocator,
} from "./types";

export class ProviderRegistry {
  private readonly credentialProviders = new Map<string, CredentialProvider>();
  private readonly detectionProviders = new Map<string, DetectionProvider>();
  private readonly allocators = new Map<string, ProviderAccountAllocator>();

  registerCredentialProvider(provider: CredentialProvider): void {
    const key = credentialProviderKey(provider.providerCode, provider.credentialType);
    if (this.credentialProviders.has(key)) {
      throw new Error(`Credential provider already registered: ${key}`);
    }
    this.credentialProviders.set(key, provider);
  }

  registerDetectionProvider(provider: DetectionProvider): void {
    if (this.detectionProviders.has(provider.providerCode)) {
      throw new Error(`Detection provider already registered: ${provider.providerCode}`);
    }
    this.detectionProviders.set(provider.providerCode, provider);
  }

  registerAccountAllocator(allocator: ProviderAccountAllocator): void {
    if (this.allocators.has(allocator.providerCode)) {
      throw new Error(`Account allocator already registered: ${allocator.providerCode}`);
    }
    this.allocators.set(allocator.providerCode, allocator);
  }

  getCredentialProvider(providerCode: string, credentialType: string): CredentialProvider {
    const provider = this.credentialProviders.get(credentialProviderKey(providerCode, credentialType));
    if (!provider) {
      throw new ValidationError(
        `No credential provider registered for ${providerCode}/${credentialType}`,
        "provider_not_supported",
      );
    }
    return provider;
  }

  getDetectionProvider(providerCode: string): DetectionProvider {
    const provider = this.detectionProviders.get(providerCode);
    if (!provider) {
      throw new ValidationError(
        `No detection provider registered for ${providerCode}`,
        "provider_not_supported",
      );
    }
    return provider;
  }

  getAccountAllocator(providerCode: string): ProviderAccountAllocator {
    const allocator = this.allocators.get(providerCode);
    if (!allocator) {
      throw new ValidationError(
        `No account allocator registered for ${providerCode}`,
        "provider_not_supported",
      );
    }
    return allocator;
  }
}

function credentialProviderKey(providerCode: string, credentialType: string): string {
  return `${providerCode}:${credentialType}`;
}
