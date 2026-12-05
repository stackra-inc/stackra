/**
 * Stackra file contract:
 * Purpose: unit tests of `isHostedService` and of `createApp` for a member the process does not host (STA-3273): with
 *          no `STACKRA_HOSTED_SERVICES` every member is hosted; with a list, only the listed members; `createApp` of an
 *          unlisted member boots nothing and answers a placeholder app (`hosted: false`) whose calls are refused.
 * Boundary: test only; the environment is passed in, or set and restored around the one `createApp` call.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3273.
 */
import { describe, expect, it } from "@stackra/testing";

import { ServiceNotHostedError } from "#server/errors/service-not-hosted.error";
import { createApp } from "#server/functions/create-app.function";
import { isHostedService } from "#server/functions/is-hosted-service.function";

describe("isHostedService", () => {
  it("hosts every member without a list, and only the listed members with one", () => {
    expect(isHostedService("example", {})).toBe(true);
    expect(isHostedService("example", { STACKRA_HOSTED_SERVICES: "" })).toBe(true);
    expect(isHostedService("digest", { STACKRA_HOSTED_SERVICES: "digest" })).toBe(true);
    expect(isHostedService("example", { STACKRA_HOSTED_SERVICES: "digest" })).toBe(false);
    expect(isHostedService("example", { STACKRA_HOSTED_SERVICES: "digest, example" })).toBe(true);
  });
});

describe("createApp of a member this process does not host", () => {
  it("boots nothing and refuses every call", async () => {
    const before = process.env["STACKRA_HOSTED_SERVICES"];
    process.env["STACKRA_HOSTED_SERVICES"] = "digest";
    try {
      // The wiring is never read past its member key: nothing boots for an unhosted member.
      const app = await createApp(class {} as never, { wiring: { member: "example" } as never });
      expect(app.key).toBe("example");
      expect(app.hosted).toBe(false);
      expect(app.ready()).toBe(false);
      await expect(app.probe("GET", "/healthz")).resolves.toBeUndefined();
      await expect(app.handlers.run(() => 1)).rejects.toBeInstanceOf(ServiceNotHostedError);
      await expect(app.close()).resolves.toBeUndefined();
    } finally {
      if (before === undefined) delete process.env["STACKRA_HOSTED_SERVICES"];
      else process.env["STACKRA_HOSTED_SERVICES"] = before;
    }
  });
});
