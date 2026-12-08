/**
 * Stackra file contract:
 * Purpose: unit tests of `resolveHostRecords`: a DNS-only CNAME answers its target, a proxied Custom Domain (no CNAME,
 *          addresses) answers found, a name with no record (ENOTFOUND, ENODATA) answers not found, and any other
 *          resolver failure answers unknown (STA-3722).
 * Boundary: test only; the resolver is a fake, so no lookup reaches the network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3722.
 */
import { describe, expect, it } from "@stackra/testing";

import { resolveHostRecords } from "#node/functions/resolve-host-records.function";
import type { HostResolver } from "#node/types/host-resolver.type";

/** A node:dns error with `code`. */
const failure = (code: string): Error => Object.assign(new Error(`query ${code}`), { code });

/** A resolver answering `cname` (or failing with `cnameError`) and `addresses` (or failing with `lookupError`). */
function resolver(answers: {
  cname?: string[];
  cnameError?: string;
  addresses?: unknown[];
  lookupError?: string;
}): HostResolver {
  return {
    resolveCname: async () => {
      if (answers.cname === undefined) throw failure(answers.cnameError ?? "ENODATA");
      return answers.cname;
    },
    lookup: async () => {
      if (answers.addresses === undefined) throw failure(answers.lookupError ?? "ENOTFOUND");
      return answers.addresses;
    },
  };
}

describe("resolveHostRecords", () => {
  it("answers the target of a DNS-only CNAME", async () => {
    expect(
      await resolveHostRecords(
        "docs.stackra.figentra.com",
        resolver({ cname: ["cname.mintlify.builders"] }),
      ),
    ).toEqual({ cname: "cname.mintlify.builders", found: true });
  });

  it("answers found for a proxied Custom Domain, which has addresses and no CNAME", async () => {
    expect(
      await resolveHostRecords(
        "static.stackra.figentra.com",
        resolver({ addresses: [{ address: "104.21.0.1", family: 4 }] }),
      ),
    ).toEqual({ found: true });
  });

  it("answers not found for a name with no record", async () => {
    for (const code of ["ENOTFOUND", "ENODATA"])
      expect(
        await resolveHostRecords(
          "static.figentra.com",
          resolver({ cnameError: "ENOTFOUND", lookupError: code }),
        ),
      ).toEqual({ found: false });
  });

  it("answers unknown when the resolver fails for another reason", async () => {
    expect(
      await resolveHostRecords("static.figentra.com", resolver({ lookupError: "ETIMEOUT" })),
    ).toEqual({ found: undefined });
  });
});
