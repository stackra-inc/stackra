/**
 * Stackra file contract:
 * Purpose: `MemoryCustomHostnamesDriver`, the in-memory `CustomHostnames`: hostnames in a map, for tests and local runs
 *          (STA-3549). A created hostname waits for ownership with one ownership and one certificate TXT record;
 *          `settle` moves it to any state, as the provider would.
 * Boundary: process memory only; never shared between instances, never calls a network. Ids are `mem_<n>`. The input
 *           is checked as the Cloudflare driver checks it (`customHostnameRequest`), so a test sees the same refusal,
 *           and a host name another scope already holds is `CustomHostnameTakenError`, as the provider answers it.
 *           An active hostname has no records left to add.
 * Runtime: isomorphic
 * Governing contract: ADR 0276 (decisions 3 and 7); ADR 0263 (ports and drivers); STA-3549.
 */
import { Driver } from "@stackra/container";

import { CustomHostnameState } from "#core/enums/custom-hostname-state.enum";
import { DnsTxtRecordPurpose } from "#core/enums/dns-txt-record-purpose.enum";
import { CustomHostnameTakenError } from "#core/errors/custom-hostname-taken.error";
import { customHostnameRequest } from "#core/functions/custom-hostname-request.function";
import { CustomHostnames } from "#core/ports/custom-hostnames.port";
import type { CustomHostname } from "#core/types/custom-hostname.type";

/**
 * Custom hostnames in a map.
 *
 * @example
 * const hostnames = new MemoryCustomHostnamesDriver();
 * const { id } = await hostnames.create({ hostname: "shop.acme.example", scopeId });
 * hostnames.settle(id, CustomHostnameState.Active);
 */
export class MemoryCustomHostnamesDriver extends Driver(CustomHostnames) {
  /** The hostnames by id. */
  private readonly hostnames = new Map<string, CustomHostname>();

  /** The last id handed out. */
  private next = 0;

  /**
   * Implements `CustomHostnames.create`, documented there.
   *
   * @throws CustomHostnameTakenError when another scope holds the host name.
   */
  async create(input: {
    readonly hostname: string;
    readonly scopeId: string;
  }): Promise<CustomHostname> {
    customHostnameRequest({ action: "create", zoneId: "memory", ...input });
    // one host name, one owner: the same scope answers its own, another scope is refused, as Cloudflare does
    const existing = [...this.hostnames.values()].find(
      (hostname) => hostname.hostname === input.hostname,
    );
    if (existing !== undefined) {
      if (existing.scopeId !== input.scopeId) throw CustomHostnameTakenError.create();
      return existing;
    }
    this.next += 1;
    const id = `mem_${this.next}`;
    const created: CustomHostname = {
      id,
      hostname: input.hostname,
      scopeId: input.scopeId,
      state: CustomHostnameState.PendingOwnership,
      records: [
        {
          purpose: DnsTxtRecordPurpose.Ownership,
          name: `_cf-custom-hostname.${input.hostname}`,
          value: `own-${id}`,
        },
        {
          purpose: DnsTxtRecordPurpose.Certificate,
          name: `_acme-challenge.${input.hostname}`,
          value: `cert-${id}`,
        },
      ],
    };
    this.hostnames.set(id, created);
    return created;
  }

  /** Implements `CustomHostnames.get`, documented there. */
  async get(id: string): Promise<CustomHostname | undefined> {
    return this.hostnames.get(id);
  }

  /** Implements `CustomHostnames.remove`, documented there. */
  async remove(id: string): Promise<void> {
    this.hostnames.delete(id);
  }

  /** Moves the hostname `id` to `state`, as the provider would; an active one keeps no records. Returns this driver. */
  settle(id: string, state: CustomHostnameState): this {
    const hostname = this.hostnames.get(id);
    if (hostname !== undefined)
      this.hostnames.set(id, {
        ...hostname,
        state,
        records: state === CustomHostnameState.Active ? [] : hostname.records,
      });
    return this;
  }
}
