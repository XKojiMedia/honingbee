export const E2E_DATABASE_URL =
  process.env.E2E_DATABASE_URL ??
  "postgres://honingbee:honingbee@localhost:5432/honingbee_e2e";

export const E2E_API_PORT = 4200;
export const E2E_WEB_PORT = 4173;
export const E2E_API_URL = `http://localhost:${E2E_API_PORT}`;
export const E2E_WEB_URL = `http://localhost:${E2E_WEB_PORT}`;

export const E2E_AUTH_SECRET = "0123456789abcdef0123456789abcdef";
export const E2E_ENCRYPTION_KEY =
  "BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc=";
export const E2E_OWNER_EMAIL = "e2e-owner@example.com";
export const E2E_OWNER_PASSWORD = "password1234";
export const E2E_ORGANIZATION_NAME = "Acme Labs";
export const E2E_HONEYTOKEN_NAME = "Docs smoke decoy";
