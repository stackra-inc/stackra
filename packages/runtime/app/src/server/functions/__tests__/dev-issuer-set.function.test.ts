/**
 * Stackra file contract:
 * Purpose: unit tests of `devIssuerSet`'s seeded dev user (STA-2810): the set's `stackra_dev_user` answered in `dev`
 *          only, absent when the set names none, refused with the set in every other environment, and a user that is
 *          not a `usr_` id refused even in `dev`, for the keys too; and its dev scope (STA-2829): `stackra_dev_scope`
 *          answered beside the user, and a scope that is not a `scp_` id refused even in `dev`. The keys' own rules are
 *          `devIssuerKeys`'s tests.
 * Boundary: test only; plain configuration objects and real ES256 public keys.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0206 (amendment of 2026-11-26: the dev issuer); STA-2810; STA-2829.
 */
import { ConfigInvalidError, StackraEnvironment } from "@stackra/config";
import { describe, expect, it } from "@stackra/testing";

import { createDevIssuerKey } from "#core/functions/create-dev-issuer-key.function";
import { devIssuerKeys } from "#server/functions/dev-issuer-keys.function";
import { devIssuerSet } from "#server/functions/dev-issuer-set.function";

const key = await createDevIssuerKey();
const USER = "usr_01j9z3k4m5n6p7q8r9s0t1v2w3";
const SCOPE = "scp_01j9z3k4m5n6p7q8r9s0t1v2w4";

/** A dev set naming `user`. */
const named = (user: unknown): string =>
  JSON.stringify({ keys: [key.publicKey], stackra_dev_user: user });

describe(devIssuerSet, () => {
  it("answers the seeded dev user in dev, and none when the set names none or there are no keys", () => {
    expect(devIssuerSet({ devKeys: named(USER) }, StackraEnvironment.Dev)).toEqual({
      keys: [key.publicKey],
      user: USER,
    });
    const unnamed = JSON.stringify({ keys: [key.publicKey] });
    expect(devIssuerSet({ devKeys: unnamed }, StackraEnvironment.Dev)?.user).toBeUndefined();
    expect(devIssuerSet({ devKeys: "" }, StackraEnvironment.Production)).toBeUndefined();
  });

  it("refuses the set naming a user in every environment but dev", () => {
    for (const environment of [
      StackraEnvironment.Test,
      StackraEnvironment.Preview,
      StackraEnvironment.Staging,
      StackraEnvironment.Production,
    ])
      expect(() => devIssuerSet({ devKeys: named(USER) }, environment)).toThrow(ConfigInvalidError);
  });

  it("refuses a user that is not a usr_ public id, even in dev, for the keys too", () => {
    for (const bad of ["scp_01j9z3k4m5n6p7q8r9s0t1v2w3", "admin", 42]) {
      const devKeys = named(bad);
      expect(() => devIssuerSet({ devKeys }, StackraEnvironment.Dev)).toThrow(ConfigInvalidError);
      expect(() => devIssuerKeys({ devKeys }, StackraEnvironment.Dev)).toThrow(ConfigInvalidError);
    }
  });

  it("answers the dev scope beside the user, and refuses a scope that is not a scp_ public id", () => {
    const devKeys = JSON.stringify({
      keys: [key.publicKey],
      stackra_dev_user: USER,
      stackra_dev_scope: SCOPE,
    });
    expect(devIssuerSet({ devKeys }, StackraEnvironment.Dev)).toEqual({
      keys: [key.publicKey],
      user: USER,
      scope: SCOPE,
    });
    expect(devIssuerSet({ devKeys: named(USER) }, StackraEnvironment.Dev)?.scope).toBeUndefined();
    for (const bad of [USER, "platform.dev", 7]) {
      const refused = JSON.stringify({ keys: [key.publicKey], stackra_dev_scope: bad });
      expect(() => devIssuerSet({ devKeys: refused }, StackraEnvironment.Dev)).toThrow(
        ConfigInvalidError,
      );
    }
  });
});
