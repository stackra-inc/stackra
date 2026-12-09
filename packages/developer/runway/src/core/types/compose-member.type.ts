/**
 * Stackra file contract:
 * Purpose: `ComposeMember`, one service member of a build as the Compose target names it (STA-3273, round 6): its
 *          member key (`shop`), which names everything Runway sets per member, and its engine service name (`orders`
 *          when the member adopts one), which only the engine's build and service discovery use.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: the 2026-12-04 loop 1 plan, step 10; STA-3273.
 */

/** One service member: its member key and its engine service name. */
export type ComposeMember = {
  /** The member key (`shop`): the Compose service `app-<member>`, its hosted list, namespaces and image. */
  readonly member: string;
  /** The engine service name (`orders` when adopted): what the engine's build selects and discovery is keyed by. */
  readonly service: string;
};
