/**
 * Stackra file contract:
 * Purpose: `CodeSendTier`, which send limits one emailed sign-in code request counts against: a browser's (`web`, the
 *          bot check passed), a native app's (`native`) or a native app's strict ones (`native_unattested`: no
 *          verified device proof while device attestation is enforced).
 * Boundary: an `Enum.of` value plus the type of the same name. The host picks the tier from what it can prove, never
 *           from what the client says: a browser request carries fetch metadata a page cannot remove, and only a
 *           verified App Attest or Play Integrity proof makes a native request more than a claim. The numbers of each
 *           tier are `CodeSendLimitsConfig` values, never code.
 * Runtime: isomorphic
 * Governing contract: STA-3683 (default email-code send limits); STA-3682 (device attestation); lifted from
 *                     tanel-hq/agentic #168 and #172.
 */
import { Enum } from "@stackra/contracts";

/** The limit tiers of an emailed sign-in code request. */
export const CodeSendTier = Enum.of({
  /** A browser whose bot check (Turnstile) passed. */
  Web: "web",
  /** A native app: attested, or unattested while attestation runs monitor-only. */
  Native: "native",
  /** A native app with no verified device proof while attestation is enforced: the strict limits. */
  NativeUnattested: "native_unattested",
});

/** One of the codes above. */
export type CodeSendTier = Enum.Value<typeof CodeSendTier>;
