/**
 * Stackra file contract:
 * Purpose: `MemoryTenantProfileDriver`, a `TenantProfile` held in memory, for tests, the showcase and local runs:
 *          `set` names the profile; `update` merges the given fields into it, and refuses with `input_invalid` and its
 *          `fieldErrors` an update whose sent fields break `TenantProfileInput` (an empty name, language or time zone,
 *          a malformed language tag, an unknown zone), the validation the server behind the port must hold (STA-3298).
 * Boundary: process-local; never a production store. `get` before `set` rejects, as a tenant that cannot be read does.
 *           Only the fields an update sends are checked (`.partial()`); the logo is an upload and is not checked here.
 * Runtime: isomorphic
 * Governing contract: ADR 0263 (a driver is named by its class: `memory`); ADR 0266 (memory first); ADR 0269
 *                     (decision 3); STA-3298; ADR 0140 (`fieldErrors`).
 */
import { InputInvalidError } from "@stackra/actions";
import { Driver } from "@stackra/container";

import { TENANT_PROFILE_INPUT_SCHEMA } from "#contracts/constants/tenant-profile-input-schema.constant";
import { TenantProfile } from "#contracts/ports/tenant-profile.port";
import type { TenantProfileView } from "#contracts/types/tenant-profile-view.type";
import { fieldErrorsOf } from "#core/functions/field-errors-of.function";

/** The update's checked fields: each one sent must hold, and the ones not sent are left alone. */
const UPDATE_SCHEMA = TENANT_PROFILE_INPUT_SCHEMA.partial();

/**
 * A profile held in memory.
 *
 * @example
 * const profile = new MemoryTenantProfileDriver().set(acme);
 */
export class MemoryTenantProfileDriver extends Driver(TenantProfile) {
  /** Each update's input, oldest first, for a test to read. */
  readonly updates: Parameters<TenantProfile["update"]>[0][] = [];

  /** The profile, once set. */
  private profile: TenantProfileView | undefined;

  /** Replaces the profile; returns this driver. */
  set(profile: TenantProfileView): this {
    this.profile = { ...profile };
    return this;
  }

  /** Answers the profile; rejects while none is set. */
  get(): Promise<TenantProfileView> {
    if (this.profile === undefined) return Promise.reject(new Error("no profile is set"));
    return Promise.resolve(this.profile);
  }

  /**
   * Records the input and merges its defined fields into the profile; rejects while none is set, and refuses with
   * `input_invalid` when a sent field breaks `TenantProfileInput`.
   */
  update(input: Parameters<TenantProfile["update"]>[0]): Promise<TenantProfileView> {
    this.updates.push(input);
    if (this.profile === undefined) return Promise.reject(new Error("no profile is set"));
    const { logo, ...fields } = input;
    // Only the defined fields are sent; `.partial()` leaves an absent one alone but checks a sent empty string.
    const sent = Object.fromEntries(
      Object.entries(fields).filter(([, value]) => value !== undefined),
    );
    const parsed = UPDATE_SCHEMA.safeParse(sent);
    if (!parsed.success)
      return Promise.reject(
        InputInvalidError.create({}, { fieldErrors: fieldErrorsOf(parsed.error) }) as Error,
      );
    // The parsed fields (trimmed, as the server stores them), and the logo as it was sent.
    const defined = {
      ...parsed.data,
      ...(logo === undefined ? {} : { logo }),
    } as Partial<TenantProfileView>;
    this.profile = { ...this.profile, ...defined };
    return Promise.resolve(this.profile);
  }
}
