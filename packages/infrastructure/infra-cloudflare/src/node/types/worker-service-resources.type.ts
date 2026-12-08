/**
 * Stackra file contract:
 * Purpose: `WorkerServiceResources`, what `workerServiceResources` declares for one generated Workers service: its
 *          queues, its dead letter queues, its Hyperdrive configuration and the Secrets Store names the owner fills
 *          in that environment (resolved by Runway's `secretsStoreNamesOf`, STA-3796).
 * Boundary: a type only.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 3, 4 and 8); STA-3796.
 */
import type * as cloudflare from "@pulumi/cloudflare";

/** What one service's resources are. */
export interface WorkerServiceResources {
  /** The queue each producer binding sends to, by queue name. */
  readonly queues: Readonly<Record<string, cloudflare.Queue>>;
  /** The dead letter queue of each consumed queue, by its name. */
  readonly deadLetterQueues: Readonly<Record<string, cloudflare.Queue>>;
  /** The Hyperdrive configuration of the service database, when it has one. */
  readonly hyperdrive: cloudflare.HyperdriveConfig | undefined;
  /** The Secrets Store secret names the owner fills in this environment (binding to store secret name). */
  readonly storeSecrets: Readonly<Record<string, string>>;
}
