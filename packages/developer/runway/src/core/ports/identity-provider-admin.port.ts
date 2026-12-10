/**
 * Stackra file contract:
 * Purpose: the `IdentityProviderAdmin` port (STA-3856): what `runway identity apply` needs of an identity provider's
 *          management API to bootstrap one instance from the root runway: find or create the staff organisation and
 *          its project, find, create or bring in line an OIDC app and issue its client secret again, find or create a
 *          machine user, give it instance roles, tell when its last personal access token expires and issue one, find,
 *          create or update an Actions v2 target of either kind (a `webhook` for auth events, a `call` for the claims
 *          action, STA-4010), answering its signing key when one is made or rotated, subscribe a target to event types,
 *          and set the function executions that call it.
 * Boundary: an abstract class that is its own token. The ZITADEL driver (`ZitadelIdentityProviderAdminDriver`,
 *           `./node`) calls the instance with the job's bootstrap token; the memory driver keeps state in the process
 *           and serves tests. Ids and client ids are public; a client secret, a token and a signing key are secrets
 *           that the port answers once, when it makes them, and the caller writes blind through the `VaultWriter` port.
 *           Every find answers `null` for none and refuses two of the same name, so a re-run never makes a second one.
 * Runtime: isomorphic
 * Governing contract: ADR 0206 (ZITADEL); ADR 0173 (secrets are names); ADR 0263 (ports resolve by type); ADR 0212
 *                     (decision 3: auth events); ADR 0206 (amendment of 2026-12-09: the claims
 *                     target); STA-3856; STA-4010.
 */
import { Port } from "@stackra/contracts";

import type { IdentityAppLive } from "#core/types/identity-app-live.type";
import type { IdentityAppSpec } from "#core/types/identity-app-spec.type";
import type { IdentityTargetSpec } from "#core/types/identity-target-spec.type";

/** An identity provider's management API, as the bootstrap uses it. */
export abstract class IdentityProviderAdmin extends Port {
  /** The id of the organisation named `name`, or `null`. */
  abstract findOrganization(name: string): Promise<string | null>;

  /** Creates the organisation `name` and answers its id. */
  abstract createOrganization(name: string): Promise<string>;

  /** The id of the project named `name` in `organization`, or `null`. */
  abstract findProject(organization: string, name: string): Promise<string | null>;

  /** Creates the project `name` in `organization` and answers its id (the bearer audience). */
  abstract createProject(organization: string, name: string): Promise<string>;

  /** The app named `name` in the project, or `null`. */
  abstract findApp(
    organization: string,
    project: string,
    name: string,
  ): Promise<IdentityAppLive | null>;

  /**
   * Creates the app and answers it with its client secret: a string for a BFF, `undefined` for a native app. The
   * secret is answered this once.
   */
  abstract createApp(
    organization: string,
    project: string,
    spec: IdentityAppSpec,
  ): Promise<{ readonly app: IdentityAppLive; readonly secret: string | undefined }>;

  /** Brings an existing app's URIs, dev mode and grants in line with `spec`. */
  abstract updateApp(
    organization: string,
    project: string,
    appId: string,
    spec: IdentityAppSpec,
  ): Promise<void>;

  /** Issues a new client secret for a BFF app and answers it; the old one stops working. */
  abstract rotateAppSecret(organization: string, project: string, appId: string): Promise<string>;

  /** The user id of the machine user named `userName` in `organization`, or `null`. */
  abstract findMachineUser(organization: string, userName: string): Promise<string | null>;

  /** Creates the machine user and answers its user id. */
  abstract createMachineUser(
    organization: string,
    userName: string,
    description: string,
  ): Promise<string>;

  /** Makes `userId` an instance member holding exactly `roles` (`IAM_ORG_MANAGER`); a re-run changes nothing. */
  abstract grantInstanceRoles(userId: string, roles: readonly string[]): Promise<void>;

  /** When the user's longest-lived personal access token expires, or `null` when it has none. Metadata only. */
  abstract tokenExpiry(organization: string, userId: string): Promise<Date | null>;

  /** Issues a personal access token valid until `expiresAt` and answers its id and the token. */
  abstract issueToken(
    organization: string,
    userId: string,
    expiresAt: Date,
  ): Promise<{ readonly id: string; readonly token: string }>;

  /** The target named `name`, with its endpoint, or `null`. */
  abstract findTarget(
    name: string,
  ): Promise<{ readonly id: string; readonly endpoint: string } | null>;

  /**
   * Creates the target, a webhook or a call as `spec.kind` says, and answers its id and signing key (answered this
   * once).
   */
  abstract createTarget(
    spec: IdentityTargetSpec,
  ): Promise<{ readonly id: string; readonly signingKey: string }>;

  /**
   * Brings the target's endpoint, timeout and kind in line with `spec`; with `rotateKey`, also replaces its signing
   * key and answers the new one (else `undefined`).
   */
  abstract updateTarget(
    id: string,
    spec: IdentityTargetSpec,
    rotateKey: boolean,
  ): Promise<string | undefined>;

  /** Sends each of `types` to the target; a re-run changes nothing. */
  abstract setEventExecutions(targetId: string, types: readonly string[]): Promise<void>;

  /**
   * Makes each of `functions` (`preuserinfo`, `preaccesstoken`) call the target; a re-run changes nothing. A function
   * execution is the claims action's hook: the target's answer changes what ZITADEL issues.
   */
  abstract setFunctionExecutions(targetId: string, functions: readonly string[]): Promise<void>;
}
