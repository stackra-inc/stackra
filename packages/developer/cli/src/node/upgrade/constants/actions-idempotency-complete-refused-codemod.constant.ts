/**
 * Stackra file contract:
 * Purpose: `ACTIONS_IDEMPOTENCY_COMPLETE_REFUSED_CODEMOD`, 0.30.0: `IdempotencyStore` gains
 *          `completeRefused(key, fingerprint, refusal, ttl)`; a custom store must implement it.
 * Boundary: data only. A note with its manual step: the source codemod engines (ast-grep, ts-morph) are not shipped
 *           yet, so `stackra upgrade` prints this and a person makes the change.
 * Runtime: node
 * Governing contract: ADR 0199 (decision 2); STA-145; changeset 0394e56.
 */
import type { UpgradeCodemod } from "#node/upgrade/types/upgrade-codemod.type";

/** A refusal kept under its idempotency key. */
export const ACTIONS_IDEMPOTENCY_COMPLETE_REFUSED_CODEMOD: UpgradeCodemod = {
  id: "actions-idempotency-complete-refused",
  version: "0.30.0",
  title: "IdempotencyStore gains completeRefused",
  note: "A call refused for a reason no retry can change keeps its refusal under its Idempotency-Key, so a retry gets the same refusal. IdempotencyStore gains completeRefused(key, fingerprint, refusal, ttl) and IdempotencyRecord a refusal form; the memory, Valkey and Postgres drivers implement it. Each class that extends IdempotencyStore from @stackra/actions must implement completeRefused too: keep the refusal under the key, as the memory driver does.",
  source: "0394e56",
};
