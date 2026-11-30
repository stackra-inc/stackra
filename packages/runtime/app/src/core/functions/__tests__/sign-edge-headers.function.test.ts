/**
 * Stackra file contract:
 * Purpose: unit tests of `signEdgeHeaders`: a base64url HMAC-SHA256 that matches Node's own HMAC over the documented
 *          label and field order, treats a null scope as empty, lower-cases the host and upper-cases the method, changes
 *          with any covered field or the secret, and never equals the body signature (`signEdgeRequest`) over the same
 *          fields.
 * Boundary: test only; Node's `node:crypto` is the independent reference.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0437 (decision 4; STA-2946 note of 2026-11-30).
 */
import { createHash, createHmac } from "node:crypto";

import { describe, expect, it } from "@stackra/testing";

import type { EdgeHeaderSignatureInput } from "#contracts/types/edge-header-signature-input.type";
import { signEdgeHeaders } from "#core/functions/sign-edge-headers.function";
import { signEdgeRequest } from "#core/functions/sign-edge-request.function";

const input: EdgeHeaderSignatureInput = {
  scope: "scope-1",
  product: "commerce",
  surface: "console",
  realm: "staff",
  host: "App.Acme.Example",
  requestId: "req-1",
  timestamp: 1_800_000_000,
  method: "post",
  path: "/api/orders?x=1",
};

describe("signEdgeHeaders", () => {
  it("is the base64url HMAC-SHA256 of the label and the fields joined by newlines", async () => {
    const bytes =
      "stackra-edge-headers-v1\nscope-1\ncommerce\nconsole\nstaff\napp.acme.example\nreq-1\n1800000000\nPOST\n/api/orders?x=1";
    const reference = createHmac("sha256", "secret").update(bytes).digest("base64url");
    expect(await signEdgeHeaders(input, "secret")).toBe(reference);
  });

  it("signs a platform host's null scope as empty", async () => {
    const bytes =
      "stackra-edge-headers-v1\n\ncommerce\nconsole\nstaff\napp.acme.example\nreq-1\n1800000000\nPOST\n/api/orders?x=1";
    const reference = createHmac("sha256", "secret").update(bytes).digest("base64url");
    expect(await signEdgeHeaders({ ...input, scope: null }, "secret")).toBe(reference);
  });

  it("changes with any covered field or the secret", async () => {
    const base = await signEdgeHeaders(input, "secret");
    const changed: Partial<EdgeHeaderSignatureInput>[] = [
      { scope: "scope-2" },
      { product: "pay" },
      { surface: "till" },
      { realm: "public" },
      { host: "other.acme.example" },
      { requestId: "req-2" },
      { timestamp: input.timestamp + 1 },
      { method: "PUT" },
      { path: "/api/other" },
    ];
    for (const change of changed)
      expect(await signEdgeHeaders({ ...input, ...change }, "secret")).not.toBe(base);
    expect(await signEdgeHeaders(input, "other")).not.toBe(base);
  });

  it("never equals a body signature over the same fields", async () => {
    const { host: _host, ...rest } = input;
    const empty = createHash("sha256").update("").digest("hex");
    expect(await signEdgeHeaders(input, "secret")).not.toBe(
      await signEdgeRequest({ ...rest, bodyHash: empty }, "secret"),
    );
  });
});
