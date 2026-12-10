/**
 * Stackra file contract:
 * Purpose: `IDENTITY_BOOTSTRAP_SETTINGS`, the defaults of `runway identity` (STA-3856, gap G2 of the identity
 *          staging plan): the job variable that holds the bootstrap token, the vault names each IdP-issued value goes
 *          under when the root runway's `providers.zitadel.bootstrap` block does not rename it (the names
 *          `@stackra/app` and `@stackra/identity` read: `STACKRA_BEARER_AUDIENCE`, `IDENTITY_BFF_CLIENT_SECRET`,
 *          `IDENTITY_IDP_ADMIN_TOKEN`, `IDENTITY_IDP_EVENTS_SIGNING_KEY`, `ZITADEL_CLAIMS_SIGNING_KEY`), the admin
 *          machine user's default name, role and token life, the renewal window of its token, the auth-events Actions
 *          v2 target's default name, timeout and event types, and the claims target's name, timeout and function
 *          executions (STA-4010).
 * Boundary: data only; frozen. Names, never values: the bootstrap token is read per request from the job's
 *           environment by the name here, and every value the IdP issues goes straight into the vault.
 *           `eventTypes` mirrors the keys of `@stackra/identity`'s `ZITADEL_AUTH_EVENTS` (the events its
 *           `ZitadelAuthEventsService` records); runway does not depend on `@stackra/identity`, so a new row there is
 *           a new row here, or the root runway's `events.types` lists it. `claimsTarget`, `claimsTimeoutSeconds` and
 *           `claimsFunctions` mirror `@stackra/identity`'s `ZITADEL_CLAIMS_ACTION` (what its `installClaimsAction`
 *           sends), so Runway and the runtime install the same target; a test imports that constant and pins the two
 *           equal.
 * Runtime: isomorphic
 * Governing contract: ADR 0206 (ZITADEL); ADR 0173 (secrets are names); ADR 0212 (decision 3: auth events);
 *                     ADR 0209 (decision 3: the provisioner); ADR 0206 (amendment of 2026-12-09: the claims
 *                     target); STA-1579; STA-3856; STA-4010.
 */

/** The names and defaults `runway identity` uses. */
export const IDENTITY_BOOTSTRAP_SETTINGS = Object.freeze({
  /**
   * The job variable holding a token of a ZITADEL user that may create organisations, projects, apps, machine users,
   * instance members and Actions v2 targets on the instance (the first instance's machine user, an instance owner).
   * A secret: read per request, never printed.
   */
  tokenVariable: "STACKRA_ZITADEL_BOOTSTRAP_TOKEN",
  /** The vault names each issued value takes unless `providers.zitadel.bootstrap` renames it. */
  names: Object.freeze({
    /** The project id, the bearer audience (`@stackra/app`'s `app.bearer.audience`); public, kept beside secrets. */
    audience: "STACKRA_BEARER_AUDIENCE",
    /** A BFF app's OIDC client secret (`@stackra/identity`'s `BffOptions.clientSecret`). */
    bffSecret: "IDENTITY_BFF_CLIENT_SECRET",
    /** The admin machine user's personal access token (`IdpAdminOptions.token`). */
    adminToken: "IDENTITY_IDP_ADMIN_TOKEN",
    /** The signing key of the auth-events Actions v2 target (`IdpAdminOptions.eventsSigningKey`). */
    eventsKey: "IDENTITY_IDP_EVENTS_SIGNING_KEY",
    /**
     * The HMAC-SHA-256 key ZITADEL signs each claims call with (`ZITADEL-Signature`); the identity service reads it
     * as a `@Secret` to check the call. ZITADEL answers it once, when the claims target is made, so no vault
     * generator can make it.
     */
    claimsKey: "ZITADEL_CLAIMS_SIGNING_KEY",
  }),
  /** The admin machine user's default user name. */
  adminUserName: "identity-admin",
  /**
   * The admin's default instance roles, as the snake_case codes `@stackra/infra-identity`'s `InstanceRole` uses:
   * organisation manager (the identity service creates each tenant's organisation), never instance owner.
   */
  adminRoles: Object.freeze(["org_manager"] as const),
  /** How long an issued admin token lives unless the block or the command says otherwise, in days. */
  tokenDays: 365,
  /**
   * An admin token that expires within this many days (or within half the asked token life, if shorter) is renewed
   * on an applied run without `--rotate`, so a scheduled run keeps it from running out.
   */
  renewWithinDays: 30,
  /** The Actions v2 target's default name. */
  eventsTarget: "auth-events",
  /** How long ZITADEL waits for the events endpoint, in seconds. */
  eventsTimeoutSeconds: 10,
  /** The ZITADEL event types the target receives: the keys of `@stackra/identity`'s `ZITADEL_AUTH_EVENTS`. */
  eventTypes: Object.freeze([
    "user.human.password.check.succeeded",
    "user.human.password.check.failed",
    "user.human.passwordless.token.check.succeeded",
    "user.human.passwordless.token.check.failed",
    "user.human.externallogin.check.succeeded",
    "user.human.mfa.otp.check.succeeded",
    "user.human.mfa.otp.check.failed",
    "user.human.u2f.token.check.succeeded",
    "user.human.u2f.token.check.failed",
    "user.human.otp.sms.check.succeeded",
    "user.human.otp.sms.check.failed",
    "user.human.otp.email.check.succeeded",
    "user.human.otp.email.check.failed",
    "user.locked",
    "user.human.signed.out",
    "session.terminated",
  ] as const),
  /** The claims target's name: `@stackra/identity`'s `installClaimsAction` finds its own target by the same name. */
  claimsTarget: "stackra-claims",
  /** How long ZITADEL waits for the claims endpoint, in seconds (the runtime install's default). */
  claimsTimeoutSeconds: 10,
  /**
   * The function executions that call the claims target: before ZITADEL answers userinfo and before it issues an
   * access token, so both carry the Stackra claims. The target is a call (`IdentityTargetKind.Call`): a failed
   * claims call fails the token.
   */
  claimsFunctions: Object.freeze(["preuserinfo", "preaccesstoken"] as const),
});
