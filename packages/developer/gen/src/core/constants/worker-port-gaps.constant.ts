/**
 * Stackra file contract:
 * Purpose: `WORKER_PORT_GAPS`, the ports whose drivers do not all run on Cloudflare Workers in this release, by port
 *          class name, by design rather than by oversight. A `worker_driver_not_loadable` refusal of one of these ports
 *          (`workerDriverRefusal`) says so, why, and what to do instead, so a service is stopped at gen time with the
 *          real reason, never at its first call on Cloudflare. A row with `workers` names the one driver the port runs
 *          on in a Worker: gen also refuses a Workers environment that does not select it
 *          (`workerOnlyDriverRefusals`) and, when the driver reads a secret, one that does not put that secret in the
 *          Secrets Store.
 * Boundary: data only. A port leaves this table when every driver of it runs on Workers; an adopter's own Workers
 *           driver for a port with no `workers` row already gets no refusal, because the refusal fires only when the
 *           Workers wiring would lose the port's production driver. Rows:
 *           - `KeyProvider` (tenant data keys for encrypted fields) runs on Workers on its `secret` driver only (ADR
 *             0188, amendment of 2026-12-08): a root key in the Secrets Store wraps each tenant's data keys with Web
 *             Crypto. `kms` unwraps through a KMS client that signs with the runtime's cloud role, and `ephemeral` keeps
 *             keys in one isolate, so data one isolate sealed another could not open.
 *           - `TenantDataKeyStore` (where the wrapped keys live) takes its `postgres` driver on Workers: `memory` runs
 *             there but keeps the keys in one isolate, which is the same split as `ephemeral`.
 *           - `KmsClient` is not available on Workers in this release: the `aws_sdk` driver builds the AWS SDK on the
 *             default credential chain (the runtime's role), which a Worker does not have, and Figentra products use no
 *             AWS; the `secret` KeyProvider needs no `KmsClient`.
 *           - `ImageTransformer`, `ContentCredentials`, `FileScanner` and `WebhookObjectSink` (STA-3922) have no
 *             driver a Worker can load in this release, by design: each production driver needs a native addon (sharp,
 *             c2pa), a raw socket (clamd) or the AWS SDK on the runtime's role. On Workers the work runs in a service on the engine target that the Worker calls; the planned
 *             Workers drivers (a Cloudflare Images binding, an HTTP scanner, an R2 webhook sink) are listed on
 *             STA-3922. The other ports the 9 Dec audit counted need only `runtimes: ["node", "worker"]` on drivers
 *             whose import closure is already Workers-safe (the node-only-but-Workers-safe lane), not a row here.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 5); ADR 0188 (decision 2 and its amendment of 2026-12-08); STA-3671;
 *                     STA-3922.
 */
import type { WorkerPortGap } from "#core/types/worker-port-gap.type";

/** The ports whose drivers do not all run on Workers in this release, by port class name. */
export const WORKER_PORT_GAPS: Readonly<Record<string, WorkerPortGap>> = {
  KeyProvider: {
    why: "its `kms` driver unwraps tenant data keys with the runtime's cloud role, which a Worker has not, and its `ephemeral` driver keeps keys in one isolate, which other isolates cannot open",
    fix: "select the `secret` driver in each Workers environment of runway.yaml (`config.tenancy.tenant_keys.driver: secret`, with `store: postgres`) and put its root key secret, `STACKRA_TENANT_ROOT_KEYS` (`r1:<32 random bytes, base64url>`), in the Secrets Store (`targets.cloudflare-workers.members.<member>.service.secretsStore.secrets`); ADR 0188, amendment of 2026-12-08",
    tracked: "STA-3671",
    workers: {
      driver: "secret",
      secret: { field: "rootKeysSecret", fallback: "STACKRA_TENANT_ROOT_KEYS" },
    },
  },
  TenantDataKeyStore: {
    why: "its `memory` driver keeps the wrapped keys in one isolate, so another isolate would mint keys of its own and could not open what the first sealed",
    fix: "select the `postgres` store in each Workers environment of runway.yaml (`config.tenancy.tenant_keys.store: postgres`), which reaches Postgres through Hyperdrive; ADR 0188, amendment of 2026-12-08",
    tracked: "STA-3671",
    workers: { driver: "postgres" },
  },
  KmsClient: {
    why: "its `aws_sdk` driver signs every call with the runtime's cloud role, which a Worker has not, and Figentra products use no AWS",
    fix: "on Workers, wrap tenant data keys with the `secret` KeyProvider (`config.tenancy.tenant_keys.driver: secret`, a Secrets Store root key; ADR 0188, amendment of 2026-12-08), which needs no `KmsClient`, and select a signer that needs no KMS (`config.signer.driver: secret`); a class that injects `KmsClient` stays on the engine target",
    tracked: "STA-3671",
  },
  ImageTransformer: {
    why: "its only server driver, `sharp`, is a native addon (libvips), which workerd cannot load",
    fix: "resize and re-encode images in a service on the engine (Node) target, or call one from the Worker; a Cloudflare Images binding driver is planned (STA-3922)",
    tracked: "STA-3922",
  },
  ContentCredentials: {
    why: "its `c2pa` driver signs and reads C2PA manifests with `@contentauth/c2pa-node`, a native addon, and `node:crypto`",
    fix: "sign and read content credentials in a service on the engine (Node) target, which the Worker calls",
    tracked: "STA-3922",
  },
  FileScanner: {
    why: "its `clamav` driver talks to clamd over a raw TCP socket (`node:net`) and its `guard_duty` driver uses the AWS SDK on the runtime's role, neither of which a Worker has; `memory` scans nothing",
    fix: "scan uploads in a service on the engine (Node) target, or call a scanning container from the Worker; an HTTP scanner driver is planned (STA-3922)",
    tracked: "STA-3922",
  },
  WebhookObjectSink: {
    why: "its only driver, `s3`, builds the AWS SDK on the runtime's role, which a Worker has not",
    fix: "deliver `s3:` webhook targets from a service on the engine (Node) target; an R2 binding driver is planned with the webhooks delivery on Workers (STA-3922)",
    tracked: "STA-3922",
  },
};
