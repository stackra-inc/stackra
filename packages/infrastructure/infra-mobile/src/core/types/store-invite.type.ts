/**
 * Stackra file contract:
 * Purpose: `StoreInvite`, one scope's invite-first store account for one store: who the member invites (the platform's
 *          publishing service account or Apple Account), the apps the scope named, where the invite stands, what the
 *          last check saw, and (App Store only) the reference to the individual API key the platform created.
 * Boundary: type only; a plain record the caller keeps in the scope's own store. Ids and e-mails of the platform's
 *           publishing identities only: never a key, and nothing about the member's people.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); app-shells D14; STA-3666 (owner's note of 8 Dec 2026).
 */
import type { MobileStore } from "@stackra/integrations/contracts";

import type { StoreAccountStatus } from "#core/enums/store-account-status.enum";
import type { AppStoreKeyRef } from "#core/types/app-store-key-ref.type";

/** A scope's invite-first store account. */
export type StoreInvite = {
  /** The app store this invite is for. */
  readonly store: MobileStore;
  /** The scope the invite belongs to; every change checks it against the running call's scope. */
  readonly scopeId: string;
  /** Where the invite stands. */
  readonly status: StoreAccountStatus;
  /** The e-mail the member invites: the publishing service account (Play) or Apple Account (App Store). */
  readonly inviteEmail: string;
  /** The apps the scope publishes under this account: package names (Play) or bundle ids (App Store). */
  readonly apps: readonly string[];
  /** The apps the last check saw, reachable by this scope only. */
  readonly verifiedApps: readonly string[];
  /** The apps the last check could not reach yet. */
  readonly missingApps: readonly string[];
  /** The apps the store shows but another scope already verified; never published from here. */
  readonly claimedApps: readonly string[];
  /**
   * The scope's individual API key, once the platform created it (App Store only). A revoked invite still names it,
   * so the caller deletes the sealed key from the vault and revokes it in App Store Connect.
   */
  readonly key?: AppStoreKeyRef | undefined;
  /** The public id of the member who started the invite. */
  readonly addedBy: string;
  /** When the invite was started (ISO 8601). */
  readonly invitedAt: string;
  /** When the member said the store invite was sent (ISO 8601). */
  readonly sentAt?: string | undefined;
  /** When the last check ran (ISO 8601). */
  readonly checkedAt?: string | undefined;
  /** When it was first verified (ISO 8601). */
  readonly verifiedAt?: string | undefined;
  /** When the store first refused the scope's App Store key; a second refusal in a row revokes (ISO 8601). */
  readonly keyRefusedAt?: string | undefined;
  /** When it was revoked (ISO 8601). */
  readonly revokedAt?: string | undefined;
};
