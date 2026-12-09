/**
 * Stackra file contract:
 * Purpose: `ScopeMobileJobRequest`, one mobile job a tenant starts for its white-label app: the OS event, the
 *          running call's connection store (bound to the event's scope), whose store accounts the build may use
 *          (`own`: only the scope's own, refused without them; `own-or-managed`: the scope's own where connected, else
 *          the platform's), the ADR 0545 store-connection facts runway checks for an own-account build
 *          (`connectionFacts`, passed on as the white-label job's `connections`), and everything else the white-label
 *          job takes except the store accounts, which this job resolves itself.
 * Boundary: type only; `startScopeMobileJob` takes it. No key: the store holds the scope's connections encrypted.
 * Runtime: node
 * Governing contract: ADR 0439 (decision 8); app-shells D14; STA-3666; ADR 0545 (decision 6); STA-3734.
 */
import type { ConnectionStore } from "@stackra/integrations";
import type {
  MobileConnectionLookup,
  MobileJobResult,
  WhiteLabelJobRequest,
} from "@stackra/runway/node";

/** A tenant-started mobile job. */
export type ScopeMobileJobRequest = Omit<WhiteLabelJobRequest, "stores" | "connections"> & {
  /** The running call's connection store, bound to the event's scope; it never reaches another tenant's. */
  readonly connections: ConnectionStore;
  /**
   * Runway's ADR 0545 store-connection port (is each Connection in the vault, which Apple team it belongs to), passed
   * on as the white-label job's `connections`. Without it, a build under the scope's own accounts is refused (fail
   * closed); a build under the platform's accounts never asks it.
   */
  readonly connectionFacts?: MobileConnectionLookup;
  /** `own` publishes only under the scope's own accounts and refuses without them; `own-or-managed` is the default. */
  readonly accounts?: "own" | "own-or-managed";
  /** The white-label job starter; `startWhiteLabelJob` when absent. */
  readonly start?: (request: WhiteLabelJobRequest) => Promise<MobileJobResult>;
};
