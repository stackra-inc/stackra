/**
 * Stackra file contract:
 * Purpose: unit tests of `assertEgress`, the registration and send check: `https://127.0.0.1`,
 *          `https://169.254.169.254` and `https://x.internal` are refused by text, a public name a stub resolver maps
 *          to 10.0.0.1 is refused by address (DNS rebinding), as is any name with one floor address among public ones;
 *          a name that does not resolve is refused; a public name answers every checked address; a trusted host is
 *          resolved but not checked; a runtime without a resolver checks the text only.
 * Boundary: test only; a fake runtime answers DNS, so nothing reaches a resolver or a host.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0546 (decisions 1 and 2).
 */
import { isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { EgressRefusedError } from "#core/errors/egress-refused.error";
import { assertEgress } from "#core/functions/assert-egress.function";
import { fetchEgressRuntime } from "#core/functions/fetch-egress-runtime.function";
import { fakeEgressRuntime } from "#testing/fakes/egress-runtime.fake";

/** DNS as the tests see it. */
const runtime = fakeEgressRuntime({
  "hooks.acme.example": ["93.184.215.14", "2606:2800:21f:cb07:6820:80da:af6b:8b2c"],
  "rebind.acme.example": ["10.0.0.1"],
  "mixed.acme.example": ["93.184.215.14", "127.0.0.1"],
  "metadata.acme.example": ["169.254.169.254"],
  "ula.acme.example": ["fd12:3456:789a::1"],
  "speech.tools.internal": ["10.1.2.3"],
});

/** The refusal `work` rejects with. */
async function refusalOf(work: Promise<unknown>): Promise<EgressRefusedError> {
  const caught: unknown = await work.then(
    () => undefined,
    (error: unknown) => error,
  );
  if (!isRefusal(caught, EgressRefusedError)) throw new Error("expected an egress refusal");
  return caught;
}

describe(assertEgress, () => {
  it("refuses 127.0.0.1, 169.254.169.254 and x.internal before any lookup", async () => {
    for (const [url, host] of [
      ["https://127.0.0.1/hook", "127.0.0.1"],
      ["https://169.254.169.254/latest/meta-data/", "169.254.169.254"],
      ["https://x.internal/hook", "x.internal"],
    ] as const) {
      const refused = await refusalOf(assertEgress(url, {}, runtime));
      expect(refused.toEnvelope().details).toEqual({ host, reason: "floor_host" });
    }
  });

  it("refuses a public name that resolves to 10.0.0.1 (DNS rebinding)", async () => {
    const refused = await refusalOf(assertEgress("https://rebind.acme.example/hook", {}, runtime));
    expect(refused.toEnvelope().details).toEqual({
      host: "rebind.acme.example",
      reason: "floor_address",
    });
  });

  it("refuses a name when any one of its addresses is on the floor", async () => {
    for (const name of ["mixed.acme.example", "metadata.acme.example", "ula.acme.example"])
      expect((await refusalOf(assertEgress(`https://${name}/`, {}, runtime))).reason, name).toBe(
        "floor_address",
      );
  });

  it("refuses a name that does not resolve", async () => {
    const refused = await refusalOf(assertEgress("https://gone.acme.example/", {}, runtime));
    expect(refused.reason).toBe("unresolved");
    expect(refused.cause).toBeInstanceOf(Error);
    const empty = fakeEgressRuntime({ "empty.acme.example": [] });
    expect((await refusalOf(assertEgress("https://empty.acme.example/", {}, empty))).reason).toBe(
      "unresolved",
    );
  });

  it("answers every checked address of a public name, and an IP literal as it is", async () => {
    const check = await assertEgress("https://hooks.acme.example/in", {}, runtime);
    expect(check.url.hostname).toBe("hooks.acme.example");
    expect(check.addresses).toEqual([
      { address: "93.184.215.14", family: 4 },
      { address: "2606:2800:21f:cb07:6820:80da:af6b:8b2c", family: 6 },
    ]);
    expect((await assertEgress("https://93.184.215.14/", {}, runtime)).addresses).toEqual([
      { address: "93.184.215.14", family: 4 },
    ]);
    expect((await assertEgress("https://[2606:4700::1111]/", {}, runtime)).addresses).toEqual([
      { address: "2606:4700::1111", family: 6 },
    ]);
  });

  it("resolves a trusted host without checking its addresses", async () => {
    const check = await assertEgress(
      "http://speech.tools.internal:8080/",
      { schemes: ["http:"], trustedHosts: ["*.tools.internal"] },
      runtime,
    );
    expect(check.addresses).toEqual([{ address: "10.1.2.3", family: 4 }]);
  });

  it("checks the text only where the runtime cannot resolve", async () => {
    const browser = fetchEgressRuntime("fetch");
    expect((await assertEgress("https://rebind.acme.example/", {}, browser)).addresses).toEqual([]);
    expect((await refusalOf(assertEgress("https://127.0.0.1/", {}, browser))).reason).toBe(
      "floor_host",
    );
  });
});
