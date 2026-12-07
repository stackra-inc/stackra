/**
 * Stackra file contract:
 * Purpose: `Suppression`, one entry of the suppression list as `SuppressionList.find` answers it: the channel, why the
 *          address is suppressed and since when, and whether the entry is the platform's (shared by every tenant) or
 *          the calling tenant's own.
 * Boundary: a type only. It never holds the address: the list keeps a SHA-256 hash of the normalised address
 *           (`suppressionKey`), so a read of the table names nobody (ADR 0134).
 * Runtime: isomorphic
 * Governing contract: ADR 0223; ADR 0134 (personal data); STA-3543.
 */
import type { NotificationChannel } from "#contracts/enums/notification-channel.enum";
import type { SuppressionReason } from "#contracts/types/suppression-reason.type";

/** An address the channel no longer sends to. */
export interface Suppression {
  /** The channel the address is suppressed on (`mail` for a hard bounce or a complaint). */
  readonly channel: NotificationChannel;

  /** Why it is suppressed. */
  readonly reason: SuppressionReason;

  /** When it was suppressed (or last re-suppressed), ISO 8601. */
  readonly at: string;

  /** True when the entry is the platform's, which every tenant honours; false when it is the tenant's own. */
  readonly platform: boolean;
}
