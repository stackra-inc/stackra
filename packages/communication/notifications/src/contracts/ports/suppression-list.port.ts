/**
 * Stackra file contract:
 * Purpose: the `SuppressionList` port: the addresses a channel must no longer send to, because the provider reported a
 *          hard bounce or a complaint, or a person suppressed one by hand. The `connection` mail transport asks it
 *          before every send and refuses a suppressed recipient (`RecipientSuppressedError`); the delivery callbacks
 *          add to it.
 * Boundary: an abstract class that is its own token. Drivers: `memory` (this package's core, dev and tests) and
 *           `postgres` (`./node`, the `notifications.suppressions` table). Callers pass the address; a driver keeps
 *           only `suppressionKey(channel, address)`, the SHA-256 hash of the trimmed, lower-cased address, never the
 *           address itself (ADR 0134). Entries are owned by the call's tenant, or by the platform outside one, and a
 *           platform entry is honoured by every tenant (a bounce of the platform's sending domain is a bounce for
 *           all). Adding an entry again keeps one entry with the newest reason and time. `addKey` adds an entry by
 *           its stored key alone, for a caller that never holds the address: a provider's delivery callback relayed
 *           from the service that received it carries `suppressionKey`'s hash, so no address crosses the event bus
 *           (STA-3554).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 15, 16 and 17); ADR 0305 (rule 8); ADR 0266; ADR 0134; ADR 0239 (platform
 *                     form); STA-3543; STA-3554 (`addKey`, the delivery callbacks).
 */
import { Port } from "@stackra/contracts";

import type { NotificationChannel } from "#contracts/enums/notification-channel.enum";
import type { Suppression } from "#contracts/types/suppression.type";
import type { SuppressionReason } from "#contracts/types/suppression-reason.type";

/**
 * The addresses a channel no longer sends to.
 *
 * @example
 * await suppressions.add(NotificationChannel.Mail, "ada@example.com", "bounced");
 * await suppressions.addKey(NotificationChannel.Mail, report.recipientKey, "complained"); // a relayed callback
 * const entry = await suppressions.find(NotificationChannel.Mail, "Ada@Example.com"); // { reason: "bounced", ... }
 */
export abstract class SuppressionList extends Port {
  /** Suppresses `address` on `channel` for the call's owner; an existing entry takes the new reason and time. */
  abstract add(
    channel: NotificationChannel,
    address: string,
    reason: SuppressionReason,
  ): Promise<void>;

  /**
   * Suppresses the address whose `suppressionKey(channel, address)` is `key`, for the call's owner, exactly as `add`
   * would; an existing entry takes the new reason and time.
   *
   * @throws TypeError when `key` is not 64 lower-case hex characters (a SHA-256 hex digest).
   */
  abstract addKey(
    channel: NotificationChannel,
    key: string,
    reason: SuppressionReason,
  ): Promise<void>;

  /** The entry that suppresses `address` on `channel` (the caller's own first, else the platform's), or `null`. */
  abstract find(channel: NotificationChannel, address: string): Promise<Suppression | null>;

  /** Lifts the call's owner's own entry for `address` on `channel`; false when there was none. */
  abstract remove(channel: NotificationChannel, address: string): Promise<boolean>;
}
