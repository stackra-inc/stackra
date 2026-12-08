/**
 * Stackra file contract:
 * Purpose: `DataChangeKind`, how `runway data plan` labels each line (ADR 0544 decision 8): an object to create, a
 *          setting to alter, a grant to revoke, a server setting that waits for a restart, or a change that cannot be
 *          made in place (`replace-refused`, which stops `apply` before any write).
 * Boundary: an `Enum.of` value plus the type of the same name; `planData` is the one writer of plan lines.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 8; proposed, STA-3616), ADR 0352 (decision 6: plan before apply), ADR 0231.
 */
import { Enum } from "@stackra/contracts";

/** One case per kind of plan line. */
export const DataChangeKind = Enum.of({
  /** The object does not exist yet. */
  Create: "create",
  /** The object exists and one of its declared settings differs. */
  Alter: "alter",
  /** A grant or membership exists on a managed object that the declaration does not hold. */
  Revoke: "revoke",
  /** A server setting whose new value takes effect only after a restart in the maintenance window. */
  RestartRequired: "restart-required",
  /** A change no driver makes in place (locale, collation, encoding, a rename): it names its manual runbook. */
  ReplaceRefused: "replace-refused",
});

/** One of the codes above. */
export type DataChangeKind = Enum.Value<typeof DataChangeKind>;
