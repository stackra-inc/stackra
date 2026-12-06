/**
 * Stackra file contract:
 * Purpose: `OUTBOX_ISOLATION_HELPERS_MOVE_CODEMOD`, 0.30.0: `boundIsolation`, `ClaimNotLoadedError` and
 *          `RowIsolationMissingError` move to `@stackra/actions`.
 * Boundary: data only. A note with its manual step: the source codemod engines (ast-grep, ts-morph) are not shipped
 *           yet, so `stackra upgrade` prints this and a person makes the change.
 * Runtime: node
 * Governing contract: ADR 0199 (decision 2); ADR 0013 (decision 5); STA-145; changeset 82dccb3.
 */
import type { UpgradeCodemod } from "#node/upgrade/types/upgrade-codemod.type";

/** boundIsolation and the two isolation errors move from @stackra/outbox to @stackra/actions. */
export const OUTBOX_ISOLATION_HELPERS_MOVE_CODEMOD: UpgradeCodemod = {
  id: "outbox-isolation-helpers-move",
  version: "0.30.0",
  title:
    "boundIsolation and the two isolation errors move from @stackra/outbox to @stackra/actions",
  note: "@stackra/actions exports inRowOwner, boundIsolation, ClaimNotLoadedError and RowIsolationMissingError. @stackra/outbox re-exports the last three for this release only: move their imports and re-exports from @stackra/outbox to @stackra/actions now, so the next minor's removal changes nothing.",
  source: "82dccb3",
};
