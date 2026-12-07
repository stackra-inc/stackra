/**
 * Stackra file contract:
 * Purpose: `JoinWaitlistAction`, `identity.waitlist_entry.join@1`: puts an email on the waitlist while sign-up is in
 *          `waitlist` mode (STA-3546); the sign-up screen's "join the waitlist" form.
 * Boundary: anonymous (and signed-in, for a person adding another product), in the public API area with its own
 *           small bucket against list stuffing. It runs in the call's owner: a tenant's host maps the request to its
 *           tenant at the edge, and a call outside any tenant joins the platform's waitlist. Outside `waitlist` mode
 *           it refuses with `WaitlistClosedError` (the mode is public data). Inside it, the answer is the same receipt
 *           for a new, a waiting and an admitted email, so it never tells who is on the list. Not an MCP tool.
 * Runtime: node
 * Governing contract: ADR 0082 (public calls); ADR 0098 (the actor model); ADR 0294 (decisions 16 and 21); STA-3546.
 */
import { Action, Idempotency } from "@stackra/actions";
import { ActorKind, ApiArea } from "@stackra/contracts";

import { SignupMode } from "#contracts/enums/signup-mode.enum";
import { WaitlistClosedError } from "#core/errors/waitlist-closed.error";
import { WaitlistEntryPermissions } from "#node/access/waitlist-entry.permissions";
import type { JoinWaitlistInput } from "#node/schemas/join-waitlist-input.schema";
import { JoinWaitlistOutput } from "#node/schemas/join-waitlist-output.schema";
import type { SignupGateService } from "#node/services/signup-gate.service";
import type { WaitlistService } from "#node/services/waitlist.service";

/**
 * Joins the waitlist.
 *
 * @example
 * await pipeline.execute(JoinWaitlistAction, { email: "rana@example.com" }, { actor });
 */
export class JoinWaitlistAction extends Action({
  key: "waitlist_entry.join",
  permission: WaitlistEntryPermissions.join,
  actors: [ActorKind.Anonymous, ActorKind.User],
  area: ApiArea.Public,
  rateLimit: { perMinute: 5 },
  // a repeat join answers the same receipt and writes nothing new
  idempotency: Idempotency.Optional,
  // reason: joining a waitlist is the person's own step, never an agent's
  tool: false,
}) {
  /** The sign-up gate, for the mode in force. */
  private readonly gate: SignupGateService;

  /** The waitlist. */
  private readonly waitlist: WaitlistService;

  /**
   * @param gate - the sign-up gate, for the mode in force.
   * @param waitlist - the waitlist.
   */
  constructor(gate: SignupGateService, waitlist: WaitlistService) {
    super();
    this.gate = gate;
    this.waitlist = waitlist;
  }

  /**
   * Joins the email, or leaves its existing entry as it is.
   *
   * @throws WaitlistClosedError when sign-up is `open` or `invite_only`.
   */
  async handle(input: JoinWaitlistInput): Promise<JoinWaitlistOutput> {
    const mode = await this.gate.mode();
    if (mode !== SignupMode.Waitlist) throw WaitlistClosedError.create({ mode });
    await this.waitlist.join(input.email);
    return JoinWaitlistOutput.create({ received: true });
  }
}
