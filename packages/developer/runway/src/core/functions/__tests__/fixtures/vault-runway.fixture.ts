/**
 * Stackra file contract:
 * Purpose: test fixtures of the vault stage (STA-3858): root runways for an owner product (`os`, which makes two
 *          platform keys for `billing`) and a consumer (`billing`, which makes its own keys, copies the login directory
 *          key from `os` and binds its secrets through the Secrets Store), parsed as `readRunway` would.
 * Boundary: test only; names only, never a value.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0525 (amendment of 2026-12-09); STA-3858.
 */
import { parseRunway } from "#core/functions/parse-runway.function";
import type { RootRunway } from "#core/types/root-runway.type";

/** The owner: OS makes the platform keys and copies them into billing. */
export const OS_RUNWAY: RootRunway = parseRunway("root", {
  version: 3,
  project: "os-platform",
  product: { key: "os" },
  environments: { staging: {}, production: {} },
  vault: {
    identities: [{ name: "tanel-build-runway" }],
    secrets: {
      IDENTITY_LOGIN_DIRECTORY_KEY: {
        generate: "hmac-key",
        path: "/runtime/platform",
        scope: "platform",
        consumers: [{ project: "billing" }],
      },
      STACKRA_EDGE_SIGNING_KEYS: {
        generate: "key-set",
        count: 2,
        path: "/runtime/platform",
        scope: "platform",
        consumers: [{ project: "billing" }],
      },
      ZITADEL_MASTERKEY: {
        generate: "password",
        path: "/runtime/zitadel",
        environments: ["staging"],
      },
    },
  },
});

/** The consumer: billing makes its own keys, copies one from OS and binds them in the Secrets Store. */
export const BILLING_RUNWAY: RootRunway = parseRunway("root", {
  version: 3,
  project: "billing",
  environments: { staging: {}, production: {} },
  resources: {},
  targets: {
    "cloudflare-workers": {
      members: {
        billing: {
          path: "workers/billing",
          smoke: [{ url: "https://billing.example.test/health" }],
          service: {
            secretsStore: {
              storeId: "BILLING_SECRETS_STORE_ID",
              secrets: {
                STACKRA_VISITOR_SIGNING_KEY: "billing_{environment}_stackra_visitor_signing_key",
                IDENTITY_LOGIN_DIRECTORY_KEY: "billing_{environment}_identity_login_directory_key",
                IDENTITY_BFF_CLIENT_SECRET: "billing_{environment}_identity_bff_client_secret",
              },
            },
          },
        },
      },
    },
  },
  vault: {
    identities: [{ name: "tanel-build-runway" }],
    folders: ["/runtime/gateway"],
    secrets: {
      STACKRA_VISITOR_SIGNING_KEY: { generate: "hmac-key" },
      STACKRA_VISITOR_SIGNING_KEY_PREVIOUS: { generate: "rotation-slot" },
      STACKRA_ENVIRONMENT: { generate: "literal", value: "{environment}" },
      IDENTITY_LOGIN_DIRECTORY_KEY: { from: { project: "os", path: "/runtime/platform" } },
    },
  },
});
