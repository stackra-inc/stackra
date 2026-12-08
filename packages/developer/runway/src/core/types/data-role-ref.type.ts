/**
 * Stackra file contract:
 * Purpose: `DataRoleRef`, one role group of a database (`<db>_<kind>`), with the endpoint its URL is built for.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
import type { DataRoleKind } from "#core/enums/data-role-kind.enum";
import type { DatabaseRef } from "#core/types/database-ref.type";

/** One role group and how its clients connect. */
export interface DataRoleRef extends DatabaseRef {
  /** The group role (`pay_main_production_app`); its login alternates are `<role>_a` and `<role>_b`. */
  readonly role: string;
  /** The role kind: owner, migrator, app, hd, ro or analytics. */
  readonly kind: DataRoleKind;
  /** The hosts and port its URL names (the pooled `primary` service for `app`, the direct `default` service otherwise). */
  readonly endpoint: { readonly hosts: readonly string[]; readonly port: number };
}
