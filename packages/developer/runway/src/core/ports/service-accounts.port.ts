/**
 * Stackra file contract:
 * Purpose: the `ServiceAccounts` port: the identity provider's service accounts, which a calling service authenticates
 *          as (ADR 0209 decision 3, STA-3586). It finds an account by its user name, creates one, and issues a key file
 *          for one, so `runway principals` can give each `service_principal` resource its account and its key.
 * Boundary: an abstract class that is its own token. The ZITADEL driver (`ZitadelServiceAccountsDriver`, `./node`)
 *           calls the management API with the job's provisioner token; the memory driver keeps state in the process.
 *           An account's user id is public configuration (the token's `sub`, which `identity.service_principals` lists);
 *           a key file is a secret: the caller writes it blind through the `VaultWriter` port and never prints it.
 * Runtime: isomorphic
 * Governing contract: ADR 0209 (decision 3); ADR 0206 (ZITADEL); ADR 0173 (secrets are names); ADR 0263 (ports
 *                     resolve by type); STA-3586.
 */
import { Port } from "@stackra/contracts";

import type { ServiceAccountKey } from "#core/types/service-account-key.type";

/** The identity provider's service accounts. */
export abstract class ServiceAccounts extends Port {
  /** The user id (the token's `sub`) of the account named `userName`, or `null` when there is none. */
  abstract find(userName: string): Promise<string | null>;

  /** Creates the account `userName`, described by `description`, and answers its user id. */
  abstract create(userName: string, description: string): Promise<string>;

  /** Issues a new key file for the account `userId`, valid until `expiresAt`. */
  abstract issueKey(userId: string, expiresAt: Date): Promise<ServiceAccountKey>;
}
