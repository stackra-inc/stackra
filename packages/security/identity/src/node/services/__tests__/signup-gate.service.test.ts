/**
 * Stackra file contract:
 * Purpose: unit tests of `SignupGateService` (STA-3546): `open` lets every email in; `waitlist` and `invite_only` let
 *          in only an email with an admitted entry or one the host vouches for (`invited: true`), and refuse every
 *          other with one `SignupClosedError` carrying only the mode; the mode is read per call, so a change applies
 *          to the next sign-up.
 * Boundary: test only; the settings are `fakeSettings`, and the waitlist a stand-in that answers `isAdmitted` from a
 *           set of admitted emails, so no database runs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0140; STA-3546.
 */
import { fakeSettings } from "@stackra/settings/testing";
import { describe, expect, it } from "@stackra/testing";

import { SignupMode } from "#contracts/enums/signup-mode.enum";
import { SignupClosedError } from "#core/errors/signup-closed.error";
import { IdentitySettings } from "#node/identity.settings";
import { SignupGateService } from "#node/services/signup-gate.service";
import type { WaitlistService } from "#node/services/waitlist.service";

/** A gate in `mode` whose waitlist has admitted only `admitted`. */
const gateIn = (mode: SignupMode, admitted: readonly string[] = []) =>
  new SignupGateService(fakeSettings([[IdentitySettings, { signup: { mode } }]]), {
    isAdmitted: async (email: string) => admitted.includes(email),
  } as unknown as WaitlistService);

describe("SignupGateService", () => {
  it("lets every email in while sign-up is open", async () => {
    const gate = gateIn(SignupMode.Open);
    expect(await gate.mode()).toBe(SignupMode.Open);
    expect(await gate.allows("anyone@example.com")).toBe(true);
    await expect(gate.check("anyone@example.com")).resolves.toBeUndefined();
  });

  it.each([SignupMode.Waitlist, SignupMode.InviteOnly])(
    "lets only an admitted or host-invited email in while sign-up is %s",
    async (mode) => {
      const gate = gateIn(mode, ["in@example.com"]);

      expect(await gate.allows("in@example.com")).toBe(true);
      expect(await gate.allows("out@example.com")).toBe(false);
      expect(await gate.allows("out@example.com", { invited: true })).toBe(true);
      await expect(gate.check("in@example.com")).resolves.toBeUndefined();
      await expect(gate.check("out@example.com", { invited: true })).resolves.toBeUndefined();
      await expect(gate.check("out@example.com")).rejects.toEqual(
        SignupClosedError.create({ mode }),
      );
    },
  );

  it("reads the mode per call, so a change applies to the next sign-up", async () => {
    const gate = gateIn(SignupMode.Waitlist);
    await expect(gate.check("out@example.com")).rejects.toBeInstanceOf(SignupClosedError);

    Object.assign(gate, {
      settings: fakeSettings([[IdentitySettings, { signup: { mode: SignupMode.Open } }]]),
    });

    await expect(gate.check("out@example.com")).resolves.toBeUndefined();
  });
});
