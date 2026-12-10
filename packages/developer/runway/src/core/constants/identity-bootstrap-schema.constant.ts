/**
 * Stackra file contract:
 * Purpose: `IDENTITY_BOOTSTRAP_SCHEMA`, the root runway's `providers.zitadel` as `runway identity` reads it (STA-3856):
 *          the instances (each with its domain and the environments it serves, as `@stackra/infra-identity` reads them)
 *          and the `bootstrap` block: the organisation and project names, the vault name of the project id, one OIDC
 *          app per member key with its kind and its redirect URIs per environment (and, for a BFF, the vault names of
 *          its client secret), the admin machine user, the auth-events Actions v2 target with its endpoint per
 *          instance, the claims Actions v2 target with its endpoint per instance (STA-4010), and the other products'
 *          vault folders per environment each value is also copied into, optionally narrowed to the names a consumer
 *          needs (a billing product takes four).
 * Boundary: internal; `identityApplyPlan` checks `providers.zitadel` with it, because the root runway schema keeps
 *           every provider block open for its owner. Strict, so a misspelt key fails; the cross-field rules (a vault
 *           name used for two values, a native app with a secret) are `identityApplyPlan`'s. Names only: a vault
 *           folder is a project and a path, never an environment, since `identityApplyPlan` maps each runway
 *           environment to its vault environment through `vaultLayoutOf` (`production` is `prod`, STA-3858); every
 *           secret field holds a SCREAMING_SNAKE name, never a value.
 * Runtime: isomorphic
 * Governing contract: ADR 0206 (decisions 4, 5 and 8); ADR 0290 (decision 8); ADR 0296 (decision 2: vendors are root
 *                     facts); ADR 0173; ADR 0544 (decision 7: the vault path); ADR 0206 (amendment of 2026-12-09: the
 *                     claims target); STA-3856; STA-4010.
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { RunwayEnvironment } from "#core/enums/runway-environment.enum";

/** A runway environment name. */
const ENVIRONMENT = z.enum(
  Enum.values(RunwayEnvironment) as [RunwayEnvironment, ...RunwayEnvironment[]],
);

/** A lower-case DNS name of two labels or more (`id.staging.acme.example`), as `@stackra/infra-identity` takes it. */
const DOMAIN = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

/** A secret or config name (`IDENTITY_BFF_CLIENT_SECRET`). */
const NAME = z.string().regex(/^[A-Z][A-Z0-9_]*$/, "Expected a name in SCREAMING_SNAKE");

/** One name or several: every name receives the same value. */
const NAMES = z.union([NAME, z.array(NAME).min(1)]);

/** An instance name or member key in kebab-case. */
const KEY = z.string().regex(/^[a-z][a-z0-9-]*$/, "Expected a key in kebab-case");

/** A display name. */
const DISPLAY = z.string().trim().min(1);

/** The URIs of one app per runway environment. */
const URIS = z.partialRecord(ENVIRONMENT, z.array(z.string().min(1)).min(1));

/** An absolute vault folder (`/runtime`), as the root runway's `vault` section takes it. */
const VAULT_FOLDER = z
  .string()
  .regex(
    /^\/(?:[a-z0-9_-]+(?:\/[a-z0-9_-]+)*)?$/,
    "Expected an absolute vault path such as /runtime",
  );

/** The instance roles an admin may hold: ZITADEL's `IAM_*` member roles in snake_case. */
const INSTANCE_ROLES = Object.freeze([
  "owner",
  "owner_viewer",
  "org_manager",
  "user_manager",
  "admin_impersonator",
  "end_user_impersonator",
] as const);

/** The schema of the root runway's `providers.zitadel` block, bootstrap included. */
export const IDENTITY_BOOTSTRAP_SCHEMA = z.strictObject({
  instances: z.record(
    KEY,
    z.strictObject({
      domain: z.string().regex(DOMAIN, "Expected a host name, without a scheme or port"),
      environments: z.array(ENVIRONMENT).min(1),
    }),
  ),
  bootstrap: z
    .strictObject({
      /** The staff organisation that owns the project. */
      org: DISPLAY,
      /** The project; its id is the bearer audience. */
      project: DISPLAY,
      /** The vault name(s) of the project id (default `STACKRA_BEARER_AUDIENCE`). */
      audience: NAMES.optional(),
      /** One OIDC app per member key. */
      apps: z
        .record(
          KEY,
          z.strictObject({
            /** `bff`: a confidential web client with a secret; `native`: a PKCE client without one. */
            kind: z.enum(["bff", "native"]),
            redirectUris: URIS.default({}),
            postLogoutRedirectUris: URIS.default({}),
            /** A BFF's client secret name(s) (default `IDENTITY_BFF_CLIENT_SECRET`); a native app has none. */
            secret: NAMES.optional(),
            /** The name(s) the client id is also written under; public, so optional. */
            clientId: NAMES.optional(),
            /** The device-code grant, for a native CLI without a browser. */
            deviceCode: z.boolean().default(false),
          }),
        )
        .default({}),
      /** The admin machine user whose token is `IDENTITY_IDP_ADMIN_TOKEN`; `false` skips it. */
      admin: z
        .union([
          z.literal(false),
          z.strictObject({
            userName: z
              .string()
              .regex(/^[a-z][a-z0-9.-]*$/, "Expected a lower-case user name")
              .optional(),
            roles: z.array(z.enum(INSTANCE_ROLES)).min(1).optional(),
            secret: NAMES.optional(),
            tokenDays: z.number().int().min(1).max(3650).optional(),
          }),
        ])
        .default({}),
      /** The Actions v2 target the auth events go to; absent skips it. */
      events: z
        .strictObject({
          target: DISPLAY.optional(),
          /** The endpoint per instance name (`nonprod`), an https URL. */
          endpoint: z.record(KEY, z.url({ protocol: /^https$/ })),
          secret: NAMES.optional(),
          types: z
            .array(z.string().regex(/^[a-z][a-z0-9_.]*$/))
            .min(1)
            .optional(),
          timeoutSeconds: z.number().int().min(1).max(60).optional(),
        })
        .optional(),
      /**
       * The claims Actions v2 target (STA-4010): ZITADEL calls it before it answers userinfo and issues an access
       * token, and it answers the Stackra claims; absent skips it. Its signing key goes under `secret` (default
       * `ZITADEL_CLAIMS_SIGNING_KEY`). The function executions are fixed (`preuserinfo`, `preaccesstoken`), as
       * `@stackra/identity`'s `installClaimsAction` sets them, so the two installs never disagree.
       */
      claims: z
        .strictObject({
          target: DISPLAY.optional(),
          /** The endpoint per instance name (`nonprod`), an https URL: the identity service's claims route. */
          endpoint: z.record(KEY, z.url({ protocol: /^https$/ })),
          secret: NAMES.optional(),
          timeoutSeconds: z.number().int().min(1).max(60).optional(),
        })
        .optional(),
      /**
       * The folders each value is also copied into, per runway environment, beside this product's own `/runtime`
       * (the root runway's `vault` section): a project (default this product's), a folder (default `/runtime`) and
       * optionally the names it takes. The vault environment comes from `vaultLayoutOf`, never from here.
       */
      vault: z
        .partialRecord(
          ENVIRONMENT,
          z
            .array(
              z.strictObject({
                project: z
                  .string()
                  .regex(/^[a-z][a-z0-9-]*$/, "Expected a lower-case project name")
                  .optional(),
                path: VAULT_FOLDER.optional(),
                names: z.array(NAME).min(1).optional(),
              }),
            )
            .min(1),
        )
        .default({}),
    })
    .optional(),
});
