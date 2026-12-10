/**
 * Stackra file contract:
 * Purpose: `IdentityTargetKind`, how an identity provider calls an Actions v2 target `runway identity apply` makes
 *          (STA-3856, STA-4010): a `webhook` is told of an event and cannot change the flow, so ZITADEL goes on when it
 *          fails (the auth-events target); a `call` answers the flow (the claims target appends the token's claims), so
 *          ZITADEL fails the token when it fails, never issuing one without the claims it expects.
 * Boundary: an `Enum.of` value plus the type of the same name. The ZITADEL driver renders `webhook` as
 *           `restWebhook: { interruptOnError: false }` and `call` as `restCall: { interruptOnError: true }`, the body
 *           `@stackra/identity`'s `installClaimsAction` sends for the same target.
 * Runtime: isomorphic
 * Governing contract: ADR 0206 (decisions 2 and 3: the claims action; amendment of 2026-12-09); ADR 0212 (decision 3:
 *                     auth events); STA-3856; STA-4010.
 */
import { Enum } from "@stackra/contracts";

/** One case per way the identity provider calls a target. */
export const IdentityTargetKind = Enum.of({
  /** Told of an event; its failure never holds up the flow (`restWebhook`, `interruptOnError: false`). */
  Webhook: "webhook",
  /** Answers the flow; its failure fails the flow (`restCall`, `interruptOnError: true`). */
  Call: "call",
});

/** One of the codes above. */
export type IdentityTargetKind = Enum.Value<typeof IdentityTargetKind>;
