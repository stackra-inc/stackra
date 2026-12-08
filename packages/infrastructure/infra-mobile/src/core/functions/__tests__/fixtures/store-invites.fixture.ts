/**
 * Stackra file contract:
 * Purpose: fixtures of the invite-flow tests: a Play and an App Store invite for scope `scp_acme`, a recording store
 *          probe that answers from a table, and an in-memory app-claims index whose first claim wins.
 * Boundary: test only; no store is called. The e-mails are the platform's publishing identities, not people.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0439 (decision 8); STA-3666.
 */
import { MobileStore } from "@stackra/integrations/contracts";

import { storeInviteOf } from "#core/functions/store-invite-of.function";
import type { StoreAccessProbe } from "#core/types/store-access-probe.type";
import type { StoreAppClaims } from "#core/types/store-app-claims.type";
import type { StoreInvite } from "#core/types/store-invite.type";

/** The running scope of the tests. */
export const SCOPE = "scp_acme";

/** The fixed time of the tests. */
export const AT = new Date("2026-12-08T09:00:00.000Z");

/** The scope's Play publishing service account. */
export const PUBLISHER = "publisher@acme-publish.iam.gserviceaccount.com";

/** The platform's publishing Apple Account. */
export const APPLE_ACCOUNT = "publishing@acme.example";

/** A Play invite for two packages. */
export const PLAY_INVITE: StoreInvite = storeInviteOf({
  store: MobileStore.GooglePlay,
  scopeId: SCOPE,
  inviteEmail: PUBLISHER,
  apps: ["com.acme.field", "com.acme.shop"],
  addedBy: "usr_sara",
  at: AT,
});

/** An App Store invite for one bundle id. */
export const APP_STORE_INVITE: StoreInvite = storeInviteOf({
  store: MobileStore.AppStore,
  scopeId: SCOPE,
  inviteEmail: APPLE_ACCOUNT,
  apps: ["com.acme.field"],
  addedBy: "usr_sara",
  at: AT,
});

/** A probe that answers each app from `table` (`missing` when absent) and records what it was asked. */
export function probeOf(
  table: Readonly<Record<string, "granted" | "missing" | "refused">>,
): StoreAccessProbe & { readonly asked: string[] } {
  const asked: string[] = [];
  return {
    asked,
    canRelease: async (appId) => {
      asked.push(appId);
      return table[appId] ?? "missing";
    },
  };
}

/** An in-memory app-claims index seeded with `held` (`<store>:<app>` to scope id); first claim wins. */
export function claimsOf(
  held: Readonly<Record<string, string>> = {},
): StoreAppClaims & { readonly held: Record<string, string> } {
  const index: Record<string, string> = { ...held };
  return {
    held: index,
    claim: async (store, appId, scopeId) => {
      const key = `${store}:${appId}`;
      index[key] ??= scopeId;
      return index[key] === scopeId;
    },
  };
}
