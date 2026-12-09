/**
 * Stackra file contract:
 * Purpose: `ServedCallOptions`, what a served call carries to the action pipeline beside its actor: an API key's call
 *          options (`KeyCallOptions`: credential, origin, sandbox) and the scope the transport resolved for a signed-in
 *          user, agent or service (`servedCallOptions`), and the network client it came from (`resolveCallClient`).
 * Boundary: a type only, the `CallOptions` fields of the same names, so a generated endpoint spreads it into the
 *           pipeline call as it is. Every field comes from the verified credential or from the resolver chain run
 *           inside the caller's grants, never from a body, a path parameter or an unchecked header.
 * Runtime: node
 * Governing contract: ADR 0327 (decision 7 and its amendment of 2026-12-05); ADR 0278 (as amended: the gateway path);
 *                     ADR 0098 (the actor from the credential); ADR 0217 (amendment of 2026-12-09: the client, STA-3968).
 */
import type { ScopeRef } from "@stackra/contracts";

import type { KeyCallOptions } from "#server/types/key-call-options.type";
import type { ServedCallClient } from "#server/types/served-call-client.type";

/**
 * The call options of one served call.
 *
 * @example
 * const options: ServedCallOptions = { scope: { id: "scp_…", path: "platform.acme" } };
 * await pipeline.execute(CreateNoteAction, input, { actor, ...requestCallOptions(request), ...options });
 */
export interface ServedCallOptions extends Partial<KeyCallOptions> {
  /** The scope node the call acts in, resolved from the verified caller; absent for an anonymous or API key call. */
  readonly scope?: ScopeRef;

  /**
   * The network client the call came from (`resolveCallClient`: a verified edge-signed address, the host's trusted
   * proxy header, or the transport's peer); the pipeline keys an anonymous caller's rate limits by it (STA-3968).
   */
  readonly client?: ServedCallClient;
}
