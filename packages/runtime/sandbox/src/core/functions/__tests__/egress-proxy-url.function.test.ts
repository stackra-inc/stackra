/**
 * Stackra file contract:
 * Purpose: unit tests of `egressProxyToken` and `egressProxyUrl`: the token is the base64url HMAC-SHA-256 of the
 *          reference (checked against Node's own HMAC), differs per reference and key, and refuses an empty key; the
 *          URL carries the reference and token as user info on an `http:` gateway and refuses any other scheme.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0543 (decision 4).
 */
import { createHmac } from "node:crypto";

import { describe, expect, it } from "@stackra/testing";

import { egressProxyToken } from "#core/functions/egress-proxy-token.function";
import { egressProxyUrl } from "#core/functions/egress-proxy-url.function";

describe(egressProxyToken, () => {
  it("is the base64url HMAC-SHA-256 of the reference", async () => {
    const expected = createHmac("sha256", "key").update("task_7").digest("base64url");
    expect(await egressProxyToken("key", "task_7")).toBe(expected);
    expect(await egressProxyToken("key", "task_8")).not.toBe(expected);
    expect(await egressProxyToken("other", "task_7")).not.toBe(expected);
    await expect(egressProxyToken("", "task_7")).rejects.toThrow(TypeError);
  });
});

describe(egressProxyUrl, () => {
  it("puts the reference and token in the gateway URL", async () => {
    const url = new URL(await egressProxyUrl("http://egress.internal:3128", "task 7", "key"));
    expect(url.host).toBe("egress.internal:3128");
    expect(decodeURIComponent(url.username)).toBe("task 7");
    expect(url.password).toBe(await egressProxyToken("key", "task 7"));
    await expect(egressProxyUrl("https://egress.internal", "task_7", "key")).rejects.toThrow(
      TypeError,
    );
  });
});
