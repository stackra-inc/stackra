/**
 * Stackra file contract:
 * Purpose: `CustomHostname`, one scope's own domain as the custom-hostname provider reports it (STA-3549): its provider
 *          id, the host name, the owning scope, its verification state, and the DNS TXT records the scope's owner adds
 *          to prove ownership and to validate the certificate.
 * Boundary: type only; what `CustomHostnames` answers. The state is one of `CustomHostnameState`'s codes the provider
 *           can see (never `pending_dns` or `removed`, which are the tenancy service's own checks). The records are
 *           public DNS values, never a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0276 (decisions 2, 3 and 7; open detail 1); STA-3549.
 */
import type { CustomHostnameState } from "#core/enums/custom-hostname-state.enum";
import type { DnsTxtRecord } from "#core/types/dns-txt-record.type";

/** One custom hostname at the provider. */
export type CustomHostname = {
  /** The provider's id of the custom hostname (Cloudflare's custom hostname id). */
  readonly id: string;
  /** The lower-case host name, such as `shop.acme.example`. */
  readonly hostname: string;
  /** The owning scope's id, from the hostname's custom metadata; empty when the provider has none. */
  readonly scopeId: string;
  /** Where the hostname stands. */
  readonly state: CustomHostnameState;
  /** The TXT records still to add: the ownership proof and the certificate's validation; empty once active. */
  readonly records: readonly DnsTxtRecord[];
};
