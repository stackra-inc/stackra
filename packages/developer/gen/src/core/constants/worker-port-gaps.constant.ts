/**
 * Stackra file contract:
 * Purpose: `WORKER_PORT_GAPS`, the ports that are not available on Cloudflare Workers in this release, by port class
 *          name: no driver of theirs runs on workerd, by design rather than by oversight. A `worker_driver_not_loadable`
 *          refusal of one of these ports (`workerDriverRefusal`) says so, why, and what to do instead, so a service
 *          that needs one is stopped at gen time with the real reason, never at its first call on Cloudflare.
 * Boundary: data only. A port leaves this table when a driver of it declares `runtimes: ["node", "worker"]` or a
 *           `./worker` driver ships; an adopter's own Workers driver for the port already gets no refusal, because the
 *           refusal fires only when the Workers wiring would lose the port's production driver. Rows:
 *           - `KeyProvider` (tenant data keys for encrypted fields): `kms` unwraps through a KMS client that signs with
 *             the runtime's cloud role, and `ephemeral` keeps keys in one process, which a Worker's isolates do not
 *             share, so data one isolate sealed another could not open.
 *           - `KmsClient`: the `aws_sdk` driver builds the AWS SDK on the default credential chain (the runtime's
 *             role), which a Worker does not have.
 *           Which key custody a Workers driver should use is an owner decision (STA-3671).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 5); ADR 0188 (decision 2: tenant data keys under KMS); STA-3671.
 */
import type { WorkerPortGap } from "#core/types/worker-port-gap.type";

/** The ports with no Workers driver in this release, by port class name. */
export const WORKER_PORT_GAPS: Readonly<Record<string, WorkerPortGap>> = {
  KeyProvider: {
    why: "its `kms` driver unwraps tenant data keys with the runtime's cloud role, which a Worker has not, and its `ephemeral` driver keeps keys in one process, which a Worker's isolates do not share",
    fix: 'keep a service whose models have encrypted fields on the engine target in runway.yaml, or bind a `KeyProvider` driver of your own that declares `runtimes: ["node", "worker"]`',
    tracked: "STA-3671",
  },
  KmsClient: {
    why: "its `aws_sdk` driver signs every call with the runtime's cloud role, which a Worker has not",
    fix: 'on Workers select a signer that needs no KMS (`config.signer.driver: secret`) and keep tenant data keys on the engine target, or bind a `KmsClient` driver of your own that declares `runtimes: ["node", "worker"]`',
    tracked: "STA-3671",
  },
};
