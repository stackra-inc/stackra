/**
 * Stackra file contract:
 * Purpose: `ComposeStackDeps`, what `deployCompose` and `rollbackCompose` run with (STA-3856 gap G1): the host the
 *          stack runs on, the vault its secret names are read from and its outputs are written to, the tunnel's routes, whether to apply or only
 *          print names, and where progress lines go.
 * Boundary: type only; ports and a logger, no value. `runway compose deploy` passes the SSH, Infisical and report
 *           drivers; tests pass the memory drivers; `stackra runway up` (G7) passes its own.
 * Runtime: node
 * Governing contract: ADR 0263 (ports resolve by type); STA-3856.
 */
import type { ComposeHost } from "#core/ports/compose-host.port";
import type { TunnelIngress } from "#core/ports/tunnel-ingress.port";
import type { VaultReader } from "#core/ports/vault-reader.port";
import type { VaultWriter } from "#core/ports/vault-writer.port";

/** The ports and switches of a Compose stack deploy. */
export type ComposeStackDeps = {
  /** The machine the stack runs on. */
  readonly host: ComposeHost;
  /** Where the stack's secret names are read. */
  readonly vault: VaultReader;
  /** Where the stack's outputs are written, by name; needed only by a stack that declares outputs. */
  readonly writer?: VaultWriter | undefined;
  /** The tunnel's routes; the ingress step is skipped when absent. */
  readonly ingress?: TunnelIngress | undefined;
  /** True to touch the vault and the host; false (the default) prints names only (`--names`). */
  readonly apply?: boolean | undefined;
  /** Where progress lines go: names, revisions and states only. */
  readonly log?: ((line: string) => void) | undefined;
};
