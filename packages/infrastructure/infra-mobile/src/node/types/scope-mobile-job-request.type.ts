/**
 * Stackra file contract:
 * Purpose: `ScopeMobileJobRequest`, one mobile job a tenant starts for its white-label app: the OS event, the
 *          running call's connection store (bound to the event's scope), whose store accounts the build may use
 *          (`own`: only the scope's own, refused without them; `own-or-managed`: the scope's own where connected, else
 *          the platform's), and everything else the white-label job takes except the store accounts, which this job
 *          resolves itself.
 * Boundary: type only; `startScopeMobileJob` takes it. No key: the store holds the scope's connections encrypted.
 * Runtime: node
 * Governing contract: ADR 0439 (decision 8); app-shells D14; STA-3666.
 */
import type { ConnectionStore } from "@stackra/integrations";
import type { MobileJobResult, WhiteLabelJobRequest } from "@stackra/runway/node";

/** A tenant-started mobile job. */
export type ScopeMobileJobRequest = Omit<WhiteLabelJobRequest, "stores"> & {
  /** The running call's connection store, bound to the event's scope; it never reaches another tenant's. */
  readonly connections: ConnectionStore;
  /** `own` publishes only under the scope's own accounts and refuses without them; `own-or-managed` is the default. */
  readonly accounts?: "own" | "own-or-managed";
  /** The white-label job starter; `startWhiteLabelJob` when absent. */
  readonly start?: (request: WhiteLabelJobRequest) => Promise<MobileJobResult>;
};
