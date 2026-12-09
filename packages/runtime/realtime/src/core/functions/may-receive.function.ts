/**
 * Stackra file contract:
 * Purpose: `mayReceive(session, broadcast, realms)`, the delivery check of every broadcast: the session holds the
 *          permission, and the channel is its own principal's or its own tenant's with its realm allowed; on a tenant
 *          channel a session restricted to a subtree (`session.scopePath`) also needs the broadcast's record path
 *          (`broadcast.scopePath`) at or below its own (STA-3980).
 * Boundary: a pure function the hub runs per session; deny by default, so a channel of any other shape reaches nobody,
 *           and a restricted session hears no tenant broadcast that names no path (a tenant-wide occurrence may be
 *           about any branch). `realms` gates tenant channels only: a principal always hears its own channel, whatever
 *           its subtree. Paths compare whole labels, as `ltree`'s `<@` does (`platform.acme_eu` is not within
 *           `platform.acme`).
 * Runtime: isomorphic
 * Governing contract: ADR 0225 (decision 1: IAM authorises each channel; notes of 0294 and 2026-10-23, and the
 *                     amendment of 2026-12-09: subtree paths); ADR 0327 (decision 3: scope paths).
 */
import type { Realm } from "@stackra/contracts";

import type { RealtimeBroadcast } from "#contracts/types/realtime-broadcast.type";
import type { RealtimeSession } from "#contracts/types/realtime-session.type";

/** Whether `path` is `scope` or below it, by whole labels. */
const isWithin = (path: string, scope: string): boolean =>
  path === scope || path.startsWith(`${scope}.`);

/**
 * Whether `session` may receive `broadcast`.
 *
 * @param realms - the realms allowed on tenant channels (`RealtimeConfig.channelRealms`).
 * @example
 * mayReceive(session, { permission: "orders.order.read", message }, [Realm.Staff]);
 * mayReceive({ ...session, scopePath: "platform.acme.cairo" }, { ...broadcast, scopePath: "platform.acme.giza" },
 *   [Realm.Staff]); // false: another branch
 */
export function mayReceive(
  session: RealtimeSession,
  broadcast: RealtimeBroadcast,
  realms: readonly Realm[],
): boolean {
  if (!session.permissions.includes(broadcast.permission)) return false;
  const [scope, id, module, ...rest] = broadcast.message.channel.split(".");
  if (module === undefined || rest.length > 0) return false;
  if (scope === "principal") return id === session.principalId;
  if (scope === "tenant")
    return (
      session.scopeId !== undefined &&
      id === session.scopeId &&
      session.realm !== undefined &&
      realms.includes(session.realm) &&
      // a session below the tenant node hears only its subtree's records, and none that names no path
      (session.scopePath === undefined ||
        (broadcast.scopePath !== undefined && isWithin(broadcast.scopePath, session.scopePath)))
    );
  return false;
}
