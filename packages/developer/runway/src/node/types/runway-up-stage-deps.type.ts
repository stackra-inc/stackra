/**
 * Stackra file contract:
 * Purpose: `RunwayUpStageDeps`, what `runwayUpStages` (STA-3856) builds the stages of `runway up` from: the drivers the
 *          wired stages call (service accounts and the Worker-secret writer of `runway principals`, the gateway probe of
 *          the smoke stage), the bodies of the commands they reuse (`deployData`, `provisionServicePrincipals`,
 *          `syncSecrets`), the CI proof answer, the smoke's retry budget, and `overrides`: a stage put in place of the
 *          built one by name. The CLI overrides `deploy` with `stackra deploy`; a G-lane's release overrides its
 *          placeholder; a test overrides any stage with a fake.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3856.
 */
import type { GatewayProbe } from "#core/ports/gateway-probe.port";
import type { ServiceAccounts } from "#core/ports/service-accounts.port";
import type { VaultWriter } from "#core/ports/vault-writer.port";
import type { RunwayUpStageName } from "#core/types/runway-up-stage-name.type";
import type { RunwayUpStage } from "#core/types/runway-up-stage.type";
import type { deployData } from "#node/functions/deploy-data.function";
import type { provisionServicePrincipals } from "#node/functions/provision-service-principals.function";
import type { syncSecrets } from "#node/functions/sync-secrets.function";

/** What the stages are built from. */
export interface RunwayUpStageDeps {
  /** The identity provider's service accounts (`principals`). */
  readonly accounts: ServiceAccounts;

  /** Where principal keys go as Worker secrets (`principals`). */
  readonly secrets: VaultWriter;

  /** The GET the smoke stage calls the gateway's probes with. */
  readonly probe: GatewayProbe;

  /** A test's answer to "is this a proved CI job"; the GitHub OIDC token answers it by default. */
  readonly ci?: boolean;

  /** The data step (`deployData` by default). */
  readonly deployData?: typeof deployData;

  /** The principals step (`provisionServicePrincipals` by default). */
  readonly provision?: typeof provisionServicePrincipals;

  /** The secret sync (`syncSecrets` by default). */
  readonly sync?: typeof syncSecrets;

  /** How many times the smoke stage asks each probe before it fails (default 5). */
  readonly smokeAttempts?: number;

  /** Waits between two smoke attempts (6 seconds by default); a test passes one that returns at once. */
  readonly sleep?: (ms: number) => Promise<void>;

  /** Stages put in place of the built ones, by name. */
  readonly overrides?: Readonly<Partial<Record<RunwayUpStageName, RunwayUpStage>>>;
}
