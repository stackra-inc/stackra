/**
 * Stackra file contract:
 * Purpose: `IdentityOptions`, the shape of `IdentityConfig`: which `SessionStore` and `AppApprovalChallenges` drivers
 *          run, how each target signs in, the public client a device uses,
 *          what it asks the provider for, where the BFF is mounted and the CSRF header its calls carry, the device redirect path, the route after sign-out,
 *          the idle rule and when the session is read again; the external identity providers and the pack key that
 *          lists a market's, the assurance each method reaches and how long a step-up lasts, the staff PIN rules, the
 *          API key prefixes and how often a key's last use is written, the pack key of the verification providers and the desktop sign-in wait,
 *          the pack key of the built-in sign-in methods, and the app approval values (time to live, digits, decoys, the
 *          bound-device rule, the rate limits, the assurance it reaches), and the account deletion grace period.
 * Boundary: a shape class; it registers this package's own schema (`IDENTITY_CONFIG_SCHEMA`) for itself when the module
 *           loads, so `buildConfig(IdentityConfig)` validates with no generated file. It holds no secret: a browser has
 *           no client credential (the BFF holds it, by name), and a device is a public client whose id and issuer are
 *           public values set per environment by runway's `config.identity` layer.
 * Runtime: isomorphic
 * Governing contract: ADR 0206 (decision 8); ADR 0241 (decisions 2 and 4); ADR 0277; ADR 0173 (secrets are names);
 *                     ADR 0294 (decisions 19 and 26).
 */
import "#core/types/session-store-driver-names.type";

import { StackraEnvironment } from "@stackra/config";
import type { DriverName } from "@stackra/container";
import { AssuranceLevel, Target, type Url } from "@stackra/contracts";
import { Field, Int, registerSchemas, Schema } from "@stackra/validation";

import type { AppApprovalChallenges } from "#contracts/ports/app-approval-challenges.port";
import type { SessionStore } from "#contracts/ports/session-store.port";
import { IDENTITY_CONFIG_SCHEMA } from "#core/constants/identity-config-schema.constant";
import { ApiKeyKind } from "#core/enums/api-key-kind.enum";
import { AuthFlow } from "#core/enums/auth-flow.enum";

/**
 * The identity settings.
 *
 * @example
 * export class IdentityConfig extends BaseIdentityConfig {
 *   override idleMinutes = 30;
 * }
 */
export class IdentityOptions extends Schema {
  /** The provider's issuer URL a PKCE client discovers its endpoints from; empty where only the BFF signs in. */
  // reason: a URL or the empty string, a union beyond `T | null`
  @Field(IDENTITY_CONFIG_SCHEMA.shape.issuer)
  issuer: Url | "" = "";

  /** The route reference the router lands on after sign-out; `null` stays on the sign-in route. */
  // reason: a route reference is any router object, so no field type says it
  @Field(IDENTITY_CONFIG_SCHEMA.shape.postLogoutRoute)
  postLogoutRoute: object | null = null;

  /** Minutes without input before a signed-in client signs out (a shared till); `0` never signs out for idling. */
  @Int({
    min: 0,
    max: 1440,
  })
  idleMinutes = 0;

  /** Minutes a step-up stays fresh: an action that needs one refuses an older authentication (ADR 0207: 10). */
  @Int({
    min: 1,
    max: 1440,
  })
  stepUpMaxAgeMinutes = 10;

  /**
   * Days between a user asking to delete their account and its erasure, during which they can cancel (App Store
   * 5.1.1(v) asks for deletion, not deactivation; the grace period only lets a mistake be undone).
   */
  @Int({
    min: 0,
    max: 90,
  })
  accountDeletionGraceDays = 30;

  /** Digits a new staff PIN has at least; six by default (STA-3978), four only where a product chooses it. */
  @Int({
    min: 4,
    max: 12,
  })
  pinMinLength = 6;

  /** Digits a staff PIN has at most. */
  @Int({
    min: 4,
    max: 12,
  })
  pinMaxLength = 8;

  /** PBKDF2-SHA-256 iterations a new staff PIN hash uses. */
  @Int({
    min: 100_000,
  })
  pinHashIterations = 600_000;

  /** Wrong PINs in a row before the staff member is locked out on that device. */
  @Int({
    min: 1,
    max: 20,
  })
  pinMaxAttempts = 5;

  /** Minutes a PIN lockout lasts. */
  @Int({
    min: 1,
    max: 1440,
  })
  pinLockoutMinutes = 15;

  /** Seconds a manager override stays usable after the manager's PIN. */
  @Int({
    min: 10,
    max: 3600,
  })
  managerOverrideSeconds = 120;

  /** The prefix of each API key kind, registered with secret scanning (ADR 0278 decision 4). */
  // reason: an object keyed by every API key kind whose prefixes must differ
  @Field(IDENTITY_CONFIG_SCHEMA.shape.apiKeyPrefixes)
  apiKeyPrefixes: Record<ApiKeyKind, string> = {
    [ApiKeyKind.Secret]: "stackra_sk",
    [ApiKeyKind.Publishable]: "stackra_pk",
  };

  /**
   * Seconds a key's `lastUsedAt` may lag: a verification writes it only when it is older than this, so a busy key is
   * not a write per request. `0` writes on every verification.
   */
  @Int({
    min: 0,
    max: 86_400,
  })
  apiKeyLastUsedSeconds = 60;

  /**
   * Seconds a gateway keeps a verified API key's record before asking identity again: the longest a revoked key can
   * still pass when its revocation event has not reached the gateway (0 turns the cache off).
   */
  @Int({
    min: 0,
    max: 300,
  })
  apiKeyCacheSeconds = 30;

  /** Minutes a desktop sign-in waits for the browser to come back before it counts as closed. */
  @Int({
    min: 1,
    max: 60,
  })
  signInTimeoutMinutes = 10;

  /** Seconds an app approval waits for the app before it lapses. */
  @Int({
    min: 15,
    max: 600,
  })
  appApprovalTtlSeconds = 60;

  /** Digits of the number an app approval shows. */
  @Int({
    min: 2,
    max: 4,
  })
  appApprovalDigits = 2;

  /** Wrong numbers the app offers beside the right one. */
  @Int({
    min: 1,
    max: 8,
  })
  appApprovalDecoys = 3;

  /** App approval requests one requesting device, or one target, may make per window. */
  @Int({
    min: 1,
    max: 100,
  })
  appApprovalMaxRequests = 5;

  /** Minutes of the app approval rate-limit window. */
  @Int({
    min: 1,
    max: 1440,
  })
  appApprovalWindowMinutes = 15;

  /**
   * Which `SessionStore` driver runs: `memory` (the default), `bff` or `pkce`. A service's own: an app takes its flow's
   * driver (`bff`, `pkce`) through gen, ahead of this selector.
   */
  sessionStore: DriverName<SessionStore> = "memory";

  /**
   * Which `AppApprovalChallenges` driver keeps the approval challenges: `memory` (the default, the only driver here).
   * A product registers its own (a records driver) and selects it here in production. The port has no key and this
   * package declares no `DriverRegistry` entry for it: a product's generated wiring declares the names it has, and a
   * second, narrower declaration here would clash with it (TS2717).
   */
  approvalChallenges: DriverName<AppApprovalChallenges> = "memory";

  /** The flow per target code; gen's wiring picks the `SessionStore` driver of a target from it. */
  flow: Record<string, AuthFlow> = {
    [Target.Web]: AuthFlow.Bff,
    [Target.Pwa]: AuthFlow.Bff,
    [Target.Desktop]: AuthFlow.Pkce,
    [Target.Ios]: AuthFlow.Pkce,
    [Target.Android]: AuthFlow.Pkce,
  };

  /** The public client id a PKCE client presents; never a secret. Empty where only the BFF signs in. */
  clientId = "";

  /** Scopes requested at sign-in; `openid` always, `offline_access` for a refresh token. */
  scopes: string[] = ["openid", "profile", "email", "offline_access"];

  /** The BFF mount, relative to the API origin (`ClientsConfig.baseUrl`). */
  bffEndpoint = "/api/auth";

  /**
   * The CSRF header every BFF call carries, lower case: `app.csrf.headerName` of the API (`CsrfConfig`), which this
   * package cannot import (@stackra/app depends on identity). Keep the two equal.
   */
  csrfHeader = "x-stackra-csrf";

  /** The device redirect path; the platform's `SignInBrowser` turns it into `<scheme>://auth/callback`. */
  nativeRedirectPath = "auth/callback";

  /** Read the session again when a browser window becomes visible. */
  refreshOnFocus = true;

  /** Read the session again when a device app returns to the foreground (read by a device entry). */
  refreshOnForeground = true;

  /** External identity provider key (a market pack's sign-in method, `nafath`) to its id at this deployment's provider. */
  externalProviders: Record<string, string> = {};

  /** The scope that sends the hosted sign-in straight to an external provider; `{id}` is the provider's id. */
  externalProviderScope = "urn:zitadel:iam:org:idp:id:{id}";

  /** The market-pack key listing the sign-in providers a market offers, in order. */
  signInProvidersKey = "identity.sign_in_providers";

  /** Authentication method (`amr`, RFC 8176) to the assurance level it reaches; the strongest method present wins. */
  assuranceByMethod: Record<string, AssuranceLevel> = {
    pwd: AssuranceLevel.Aal1,
    otp: AssuranceLevel.Aal2,
    sms: AssuranceLevel.Aal2,
    mfa: AssuranceLevel.Aal2,
    swk: AssuranceLevel.Aal2,
    user: AssuranceLevel.Aal2,
    hwk: AssuranceLevel.Aal3,
  };

  /** The market-pack key mapping each verification kind to its providers, in the order they are tried. */
  verificationPackKey = "verification.drivers";

  /** The market-pack key listing the built-in sign-in methods a market offers (`SignInMethod`), in order. */
  signInMethodsKey = "identity.sign_in_methods";

  /** Only a device whose credential is bound to the principal may approve (and see the pending list). */
  appApprovalEnrolledDevicesOnly = true;

  /** The assurance an app approval reaches (a bound device plus the app's biometric check). */
  appApprovalAssurance: AssuranceLevel = AssuranceLevel.Aal2;

  /**
   * The running environment, read from `STACKRA_ENVIRONMENT` in the runtime only (never a runway or test value: the
   * values layer refuses it, STA-2844). Only `dev` and `test` may keep `approvalChallenges` `memory`; a deployed one
   * (`isDeployedEnvironment`: `preview`, `staging`, `production`) fails boot until it names a durable driver
   * (`refuseDevOnly`, ADR 0541 amendment of 2026-12-09).
   */
  environment: StackraEnvironment = StackraEnvironment.Dev;
}

registerSchemas([[IdentityOptions, IDENTITY_CONFIG_SCHEMA]]);
