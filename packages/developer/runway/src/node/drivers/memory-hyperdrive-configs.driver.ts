/**
 * Stackra file contract:
 * Purpose: `MemoryHyperdriveConfigsDriver`, the `memory` driver of the `HyperdriveConfigs` port (ADR 0544 Contract):
 *          Hyperdrive configurations in a map, for unit tests and dry runs.
 * Boundary: no network. It keeps the configuration without its password (only `passwordSet`, so a test can see that
 *           `ensure` was given one) and always stores caching off, as the real driver sends it; a test may set
 *           `caching: true` on a stored entry to simulate drift.
 * Runtime: node
 * Governing contract: ADR 0544 (decision 3; Contract; proposed, STA-3616); ADR 0542 (decision 3); ADR 0263.
 */
import { Driver } from "@stackra/container";

import { HyperdriveConfigs } from "#core/ports/hyperdrive-configs.port";
import type { HyperdriveRef } from "#core/types/hyperdrive-ref.type";
import type { HyperdriveSpec } from "#core/types/hyperdrive-spec.type";
import type { HyperdriveState } from "#core/types/hyperdrive-state.type";

/**
 * Hyperdrive in memory.
 *
 * @example
 * const hyperdrive = new MemoryHyperdriveConfigsDriver();
 * await hyperdrive.ensure(spec, password);
 * hyperdrive.configs.get("pay-main-production")?.caching; // false
 */
export class MemoryHyperdriveConfigsDriver extends Driver(HyperdriveConfigs) {
  /** The driver's name. */
  readonly driver: string = "memory";

  /** Configurations by name; `passwordSet` records that a password was given, never the value. */
  readonly configs = new Map<string, HyperdriveState & { passwordSet: boolean }>();

  /** Every call, in order (`ensure pay-main-production`). */
  readonly calls: string[] = [];

  /** Creates or updates `spec.name`, caching off. */
  override async ensure(spec: HyperdriveSpec, password: string): Promise<HyperdriveRef> {
    this.calls.push(`ensure ${spec.name}`);
    const id = this.configs.get(spec.name)?.id ?? `hd-${this.configs.size + 1}`;
    this.configs.set(spec.name, {
      id,
      name: spec.name,
      originHost: spec.originHost,
      database: spec.database,
      user: spec.user,
      originConnectionLimit: spec.originConnectionLimit,
      caching: false,
      passwordSet: password.length > 0,
    });
    return { id, name: spec.name };
  }

  /** The stored configuration without the password flag, or null. */
  override async describe(name: string): Promise<HyperdriveState | null> {
    const found = this.configs.get(name);
    if (found === undefined) return null;
    const { passwordSet: _passwordSet, ...state } = found;
    return state;
  }

  /** Removes the configuration; a missing one is not an error. */
  override async remove(ref: HyperdriveRef): Promise<void> {
    this.calls.push(`remove ${ref.name}`);
    this.configs.delete(ref.name);
  }
}
