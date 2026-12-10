/**
 * Stackra file contract:
 * Purpose: `IdentityApplyPlan`, what `runway identity apply <env>` makes on one ZITADEL instance (STA-3856): the
 *          environment asked and the instance serving it, its issuer, the environments it serves, the bootstrap token's
 *          variable, the organisation, the project with the vault names of its id, each OIDC app, the admin machine
 *          user, the auth-events target, the claims target (STA-4010), and the vault locations every value is copied
 *          into.
 * Boundary: a type only; `identityApplyPlan` builds it from the root runway, `applyIdentity` carries it out, and
 *           `stackra runway up` (G7) passes it on. Names, URIs and ids only: no field holds a secret value.
 * Runtime: isomorphic
 * Governing contract: ADR 0206 (decisions 4, 5 and 8); ADR 0290 (decision 8); ADR 0173; STA-3856; STA-4010.
 */
import type { RunwayEnvironment } from "#core/enums/runway-environment.enum";
import type { IdentityAppSpec } from "#core/types/identity-app-spec.type";
import type { IdentityClaimsSpec } from "#core/types/identity-claims-spec.type";
import type { IdentityEventsSpec } from "#core/types/identity-events-spec.type";

/** One instance's bootstrap. */
export type IdentityApplyPlan = {
  /** The environment the run was asked for (`staging`). */
  readonly environment: RunwayEnvironment;
  /** The instance serving it, its name in `providers.zitadel.instances` (`nonprod`). */
  readonly instance: string;
  /** The instance's issuer and API root (`https://id.staging.acme.example`). */
  readonly issuer: string;
  /** Every environment the instance serves, in promotion order; their vault locations all receive the values. */
  readonly environments: readonly RunwayEnvironment[];
  /** The job variable holding the bootstrap token (`STACKRA_ZITADEL_BOOTSTRAP_TOKEN`). */
  readonly tokenVariable: string;
  /** The staff organisation's name. */
  readonly org: string;
  /** The project's name; its id is the bearer audience. */
  readonly project: string;
  /** The vault names the project id goes under (`STACKRA_BEARER_AUDIENCE`). */
  readonly audience: readonly string[];
  /** The OIDC apps with a callback (or the device code) on this instance. */
  readonly apps: readonly IdentityAppSpec[];
  /** The admin machine user, or `null` when the block turns it off. */
  readonly admin: {
    /** Its user name. */
    readonly userName: string;
    /** Its instance roles, as ZITADEL names them (`IAM_ORG_MANAGER`). */
    readonly roles: readonly string[];
    /** The vault names its token goes under (`IDENTITY_IDP_ADMIN_TOKEN`). */
    readonly secret: readonly string[];
    /** How long an issued token lives, in days. */
    readonly tokenDays: number;
  } | null;
  /** The auth-events target, or `null` when the block declares none. */
  readonly events: IdentityEventsSpec | null;
  /** The claims target, or `null` when the block declares none. */
  readonly claims: IdentityClaimsSpec | null;
  /** The vault locations, de-duplicated, each with the names it takes (`null`: every name). */
  readonly vault: readonly { readonly path: string; readonly names: readonly string[] | null }[];
};
