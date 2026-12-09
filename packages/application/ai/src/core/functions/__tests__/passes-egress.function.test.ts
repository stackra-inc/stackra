/**
 * Stackra file contract:
 * Purpose: unit tests of `aiEgressPolicy` and `passesEgress`: the AI bound becomes https on the default port with the
 *          policy's lists; a public name passes, and `https://127.0.0.1`, `https://169.254.169.254`, `https://x.internal`
 *          and a name resolving to 10.0.0.1 do not.
 * Boundary: test only; a fake egress runtime answers DNS.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0546 (decision 6); ADR 0450 (decision 3).
 */
import { setEgressRuntime } from "@stackra/egress";
import { fakeEgressRuntime } from "@stackra/egress/testing";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { aiEgressPolicy } from "#core/functions/ai-egress-policy.function";
import { passesEgress } from "#core/functions/passes-egress.function";

beforeEach(() => {
  setEgressRuntime(
    fakeEgressRuntime({ "rebind.example.com": ["10.0.0.1"], "*": ["93.184.215.14"] }),
  );
});

afterEach(() => {
  setEgressRuntime(undefined);
});

describe(passesEgress, () => {
  it("builds the AI bound with aiEgressPolicy", () => {
    expect(aiEgressPolicy({})).toEqual({ schemes: ["https:"], defaultPortOnly: true });
    expect(aiEgressPolicy({ allowHosts: ["a.example"], denyHosts: ["b.example"] })).toEqual({
      schemes: ["https:"],
      defaultPortOnly: true,
      allowHosts: ["a.example"],
      denyHosts: ["b.example"],
    });
  });

  it("passes a public name and refuses the floor, by text or by address", async () => {
    expect(await passesEgress("https://shop.example.com/", {})).toBe(true);
    for (const url of [
      "https://127.0.0.1/",
      "https://169.254.169.254/latest/meta-data/",
      "https://x.internal/",
      "https://rebind.example.com/",
      "https://shop.example.com:8443/",
    ])
      expect(await passesEgress(url, {}), url).toBe(false);
  });
});
