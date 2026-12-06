/**
 * Stackra file contract:
 * Purpose: `ACTIONS_APPROVAL_GATE_PORT_CODEMOD`, 0.4.0: `ApprovalGate.check` is removed and the port is `decide`,
 *          `park`, `find`, `begin` and `settle`; only a driver's author can port it.
 * Boundary: data only. A note with its manual step: the source codemod engines (ast-grep, ts-morph) are not shipped
 *           yet, so `stackra upgrade` prints this and a person makes the change.
 * Runtime: node
 * Governing contract: ADR 0199 (decision 2); ADR 0509; STA-145; changeset 7a94bc4 (STA-1724).
 */
import type { UpgradeCodemod } from "#node/upgrade/types/upgrade-codemod.type";

/** The declarative approval stage. */
export const ACTIONS_APPROVAL_GATE_PORT_CODEMOD: UpgradeCodemod = {
  id: "actions-approval-gate-port",
  version: "0.4.0",
  title: "ApprovalGate.check is removed: the gate is decide, park, find, begin and settle",
  note: "A custom ApprovalGate driver must implement decide, park, find, begin and settle (ADR 0509), and a park from tenant approval rules alone now needs an ApprovalBindingStore bound (the Postgres driver is in @stackra/tenancy/node). Port each class that extends or implements ApprovalGate from @stackra/actions and has no decide method; nothing is rewritten.",
  source: "7a94bc4, STA-1724",
};
