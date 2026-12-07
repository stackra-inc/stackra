/**
 * Stackra file contract:
 * Purpose: `SignupGateService`, the sign-up gate (STA-3546): reads `identity.signup.mode` for the running call's
 *          owner (the platform, or a tenant) and decides whether an email may create an account. `open` lets anyone
 *          in; `waitlist` and `invite_only` let in only an email with an admitted waitlist entry (admitted from the
 *          list, or invited by an admin), or one the host vouches for with its own invitation (`invited: true`, such
 *          as a tenant membership invitation the host checked).
 * Boundary: the one reader that decides with the mode. The host calls `check` on its account-creation path (its
 *           BFF's sign-up handler, or the identity provider's pre-creation callback) before the provider user is made;
 *           this package never creates users here. One refusal for every closed case (`SignupClosedError`, carrying
 *           only the mode), so the answer never tells whether an email is on the list. The mode is read per call,
 *           so a dashboard change applies to the next sign-up. Never logs the email.
 * Runtime: node
 * Governing contract: ADR 0213 (settings); ADR 0206 (sign-in through the provider); ADR 0140 (refusals); STA-3546.
 */
import { Service } from "@stackra/container";
import type { SettingsReader } from "@stackra/settings";

import { SignupMode } from "#contracts/enums/signup-mode.enum";
import { SignupClosedError } from "#core/errors/signup-closed.error";
import { IdentitySettings } from "#node/identity.settings";
import type { WaitlistService } from "#node/services/waitlist.service";

/** What the host knows about the person signing up. */
type SignupCheckOptions = {
  /** True when the host holds its own valid invitation for this email (a tenant membership invitation, say). */
  readonly invited?: boolean;
};

/**
 * Decides one sign-up.
 *
 * @example
 * await this.gate.check(input.email); // throws SignupClosedError while gated and not admitted
 */
export class SignupGateService extends Service {
  /** The owner's identity settings, read per call. */
  private readonly settings: SettingsReader;

  /** The waitlist, for the admitted-entry read. */
  private readonly waitlist: WaitlistService;

  /**
   * @param settings - the owner's identity settings, read per call.
   * @param waitlist - the waitlist, for the admitted-entry read.
   */
  constructor(settings: SettingsReader, waitlist: WaitlistService) {
    super();
    this.settings = settings;
    this.waitlist = waitlist;
  }

  /** The sign-up mode in force for the running call's owner. */
  async mode(): Promise<SignupMode> {
    const { signup } = await this.settings.get(IdentitySettings);
    return signup.mode;
  }

  /** Whether `email` may create an account now; `options.invited` is the host's own invitation. */
  async allows(email: string, options: SignupCheckOptions = {}): Promise<boolean> {
    const mode = await this.mode();
    if (mode === SignupMode.Open || options.invited === true) return true;
    return this.waitlist.isAdmitted(email);
  }

  /**
   * Refuses a sign-up the gate does not let through.
   *
   * @throws SignupClosedError while sign-up is `waitlist` or `invite_only` and `email` holds no admitted entry and
   *         the host vouched for no invitation.
   */
  async check(email: string, options: SignupCheckOptions = {}): Promise<void> {
    const mode = await this.mode();
    if (mode === SignupMode.Open || options.invited === true) return;
    if (await this.waitlist.isAdmitted(email)) return;
    throw SignupClosedError.create({ mode });
  }
}
