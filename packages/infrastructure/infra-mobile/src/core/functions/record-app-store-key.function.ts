/**
 * Stackra file contract:
 * Purpose: `recordAppStoreKey(invite, key, { scopeId })`, the platform's last App Store step: after accepting the
 *          member's App Manager invite with its publishing Apple Account, the operator created an individual API key
 *          in the member's team and sealed its `.p8` text in the scope's secret store; this records the key id and the
 *          vault name on the invite. The invite stays `invited` until `checkStoreInvite` sees the apps.
 * Boundary: pure; names only. The `.p8` text never reaches this function: the operator seals it through the scope-bound
 *           secret store, and the key is per scope because it lives in that member's team. An individual key signs
 *           its JWT without an issuer (`sub: "user"`), unlike the team key of the upload flow.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); ADR 0173 (no secret value outside the vault); STA-3666.
 */
import { MobileStore } from "@stackra/integrations/contracts";
import type { RunwayIssue } from "@stackra/runway";

import { StoreAccountStatus } from "#core/enums/store-account-status.enum";
import { MobileInfraInvalidError } from "#core/errors/mobile-infra-invalid.error";
import { StoreInviteRefusedError } from "#core/errors/store-invite-refused.error";
import { ownStoreInvite } from "#core/functions/own-store-invite.function";
import type { AppStoreKeyRef } from "#core/types/app-store-key-ref.type";
import type { StoreInvite } from "#core/types/store-invite.type";

/** An App Store Connect key id: ten upper-case letters and digits. */
const KEY_ID = /^[A-Z0-9]{10}$/;

/** A vault name: SCREAMING_SNAKE. */
const VAULT_NAME = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/;

/**
 * The App Store invite with its individual key's reference.
 *
 * @param invite - the scope's App Store invite.
 * @param key - the key id and the vault name its `.p8` text is sealed under.
 * @param context - the running call's scope.
 * @throws StoreInviteRefusedError (`scope_mismatch`, `revoked`, `wrong_store` for a Play invite, or `key_recorded`
 *         when the invite already names another key: revoke it first, so no sealed key is orphaned).
 * @throws MobileInfraInvalidError naming `keyId` or `vaultName` when either has the wrong shape.
 * @example
 * recordAppStoreKey(invite, { keyId: "2X9R4HXF34", vaultName: "ASC_INDIVIDUAL_KEY" }, { scopeId: "scp_acme" });
 */
export function recordAppStoreKey(
  invite: StoreInvite,
  key: AppStoreKeyRef,
  context: { readonly scopeId: string },
): StoreInvite {
  ownStoreInvite(invite, context.scopeId);
  if (invite.store !== MobileStore.AppStore)
    throw new StoreInviteRefusedError("wrong_store", invite.store);
  if (invite.status === StoreAccountStatus.Revoked)
    throw new StoreInviteRefusedError("revoked", invite.store);
  if (
    invite.key !== undefined &&
    (invite.key.keyId !== key.keyId || invite.key.vaultName !== key.vaultName)
  )
    throw new StoreInviteRefusedError("key_recorded", invite.store);
  const issues: RunwayIssue[] = [];
  if (!KEY_ID.test(key.keyId))
    issues.push({ path: "keyId", message: "ten upper-case letters and digits" });
  if (!VAULT_NAME.test(key.vaultName))
    issues.push({ path: "vaultName", message: "a SCREAMING_SNAKE vault name" });
  if (issues.length > 0) throw new MobileInfraInvalidError("the App Store key reference", issues);
  return { ...invite, key: { keyId: key.keyId, vaultName: key.vaultName } };
}
