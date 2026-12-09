/**
 * Stackra file contract:
 * Purpose: unit tests of `EgressGateway`: an allowed request is sent with the sandbox's headers minus the hop-by-hop
 *          and proxy ones, redirects returned not followed, and one `allowed` audit entry with no query, body or
 *          header; a credentialed host gets the credential set over the sandbox's own and plain HTTP upgraded to
 *          HTTPS; the floor (whatever the policy says), a host off the allow-list, a non-HTTP scheme, user info and an
 *          unreadable URL are denied with one `denied` entry and nothing sent; a response past the size cap is denied
 *          as `too_large`; an upstream failure is audited with status 0; a failing audit rejects the request; a CONNECT
 *          tunnel is checked and audited when it closes; a reference with no policy is denied as `no_policy`.
 *          A server that never answers, or that stops sending its body, is cut off at exactly
 *          `sandbox.egress.timeoutMs` as `RequestTimedOutError`, and still audited with status 0 or the answered one.
 * Boundary: test only; the global `fetch` is replaced (it receives one `Request`), so nothing leaves the process, and
 *           fake timers stand in for the wait.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0543 (decisions 4 and 8); ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { isRefusal } from "@stackra/errors";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { RequestTimedOutError } from "@stackra/transport";
import { vi } from "vitest";

import { EgressDeniedError } from "#core/errors/egress-denied.error";
import { EgressGateway } from "#core/services/egress-gateway.service";
import { POLICY, egressGateway, stubFetch } from "#core/__tests__/fixtures/egress.fixture";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe(EgressGateway, () => {
  it("sends an allowed request, drops hop-by-hop headers, returns redirects and audits it", async () => {
    const seen = stubFetch([
      () =>
        new Response("moved", { status: 302, headers: { location: "https://cdn.npmjs.org/x" } }),
    ]);
    const { gateway, audit } = egressGateway();
    const response = await gateway.send(
      {
        url: "https://registry.npmjs.org/react?token=leak",
        method: "get",
        headers: {
          Accept: "application/json",
          Connection: "keep-alive",
          "Proxy-Authorization": "Basic x",
        },
      },
      POLICY,
    );
    expect(response.status).toBe(302);
    expect(response.headers["location"]).toBe("https://cdn.npmjs.org/x");
    expect(new TextDecoder().decode(response.body)).toBe("moved");
    expect(seen[0]?.url).toBe("https://registry.npmjs.org/react?token=leak");
    expect(seen[0]?.init).toMatchObject({
      method: "GET",
      redirect: "manual",
      headers: { accept: "application/json" },
    });
    expect(audit.entries).toEqual([
      {
        at: "2026-12-08T09:00:00.000Z",
        scopeId: "ten_42",
        taskId: "task_7",
        sandboxId: "sbx_1",
        actor: "agent_build",
        onBehalfOf: "usr_9",
        host: "registry.npmjs.org",
        method: "GET",
        path: "/react",
        bytesOut: 0,
        decision: "allowed",
        status: 302,
        bytesIn: 5,
        durationMs: expect.any(Number),
        credential: false,
      },
    ]);
  });

  it("adds the credential outside the sandbox and starts TLS for a plain HTTP call", async () => {
    const seen = stubFetch([() => new Response("{}", { status: 200 })]);
    const { gateway, audit } = egressGateway();
    await gateway.send(
      {
        url: "http://api.github.com/user",
        method: "POST",
        headers: { authorization: "Bearer from-the-sandbox" },
        body: "{}",
      },
      POLICY,
    );
    expect(seen[0]?.url).toBe("https://api.github.com/user");
    // the Request adds a content-type for a string body, as the platform did on the wire
    expect(seen[0]?.init.headers).toMatchObject({ authorization: "Bearer secret-token" });
    expect(seen[0]?.init.body).toBe("{}");
    expect(audit.entries[0]).toMatchObject({ credential: true, bytesOut: 2, status: 200 });
    expect(JSON.stringify(audit.entries)).not.toContain("secret-token");
  });

  it("denies the floor, other hosts, other schemes, user info and unreadable URLs, sending nothing", async () => {
    const seen = stubFetch([]);
    const { gateway, audit } = egressGateway({ egress: { floorHosts: ["*.control.example"] } });
    const wide = {
      ...POLICY,
      allow: ["*.control.example", "169.254.169.254", "localhost", "api.github.com"],
    };
    const cases: [string, string][] = [
      ["http://169.254.169.254/latest/meta-data/", "floor"],
      ["http://localhost:8080/", "floor"],
      ["https://api.control.example/v1", "floor"],
      ["https://evil.example/", "not_allowed"],
      ["ftp://api.github.com/", "scheme"],
      ["https://user:pass@api.github.com/", "url"],
      ["not a url", "url"],
    ];
    for (const [url, reason] of cases) {
      const refusal = await gateway
        .send({ url, method: "GET", headers: {} }, wide)
        .catch((error: unknown) => error);
      expect(refusal, url).toBeInstanceOf(EgressDeniedError);
      expect(refusal, url).toMatchObject({ code: "egress_denied", reason });
    }
    expect(seen).toEqual([]);
    expect(audit.entries.map((entry) => [entry.decision, entry.reason])).toEqual(
      cases.map(([, reason]) => ["denied", reason]),
    );
  });

  it("denies a response past the size cap and audits an upstream failure", async () => {
    stubFetch([() => new Response("x".repeat(64), { status: 200 })]);
    const { gateway, audit } = egressGateway({ egress: { maxResponseBytes: 16 } });
    await expect(
      gateway.send({ url: "https://registry.npmjs.org/big", method: "GET", headers: {} }, POLICY),
    ).rejects.toMatchObject({ reason: "too_large" });
    await expect(
      gateway.send({ url: "https://registry.npmjs.org/down", method: "GET", headers: {} }, POLICY),
    ).rejects.toMatchObject({ code: "upstream_unreachable" });
    expect(audit.entries.map((entry) => [entry.decision, entry.reason, entry.status])).toEqual([
      ["denied", "too_large", 200],
      ["allowed", undefined, 0],
    ]);
  });

  it("fails closed when the audit cannot be written", async () => {
    stubFetch([() => new Response("ok")]);
    const { gateway, audit } = egressGateway();
    audit.failWrites();
    await expect(
      gateway.send({ url: "https://registry.npmjs.org/a", method: "GET", headers: {} }, POLICY),
    ).rejects.toThrow("the egress audit is failing on purpose");
  });

  it("checks a CONNECT tunnel and audits it once when it closes", async () => {
    const { gateway, audit } = egressGateway();
    const close = await gateway.openTunnel("registry.npmjs.org", 443, POLICY);
    expect(audit.entries).toEqual([]);
    await close(120, 4096);
    expect(audit.entries[0]).toMatchObject({
      method: "CONNECT",
      path: ":443",
      decision: "allowed",
      status: 200,
      bytesOut: 120,
      bytesIn: 4096,
    });
    await expect(gateway.openTunnel("[::1]", 22, POLICY)).rejects.toMatchObject({
      reason: "floor",
    });
    await expect(gateway.openTunnel("evil.example", 443, POLICY)).rejects.toMatchObject({
      reason: "not_allowed",
    });
  });

  it("denies and audits a reference with no policy, and a caller's own refusal", async () => {
    const { gateway, audit } = egressGateway();
    await expect(
      gateway.denyUnknown("task_x", {
        url: "https://api.github.com/a?b=c",
        method: "get",
        headers: {},
      }),
    ).rejects.toMatchObject({ reason: "no_policy" });
    await expect(
      gateway.refuse(
        { url: "https://rebind.example/", method: "GET", headers: {} },
        POLICY,
        "floor",
      ),
    ).rejects.toMatchObject({ reason: "floor" });
    expect(
      audit.entries.map((entry) => [entry.taskId, entry.scopeId, entry.host, entry.reason]),
    ).toEqual([
      ["task_x", "", "api.github.com", "no_policy"],
      ["task_7", "ten_42", "rebind.example", "floor"],
    ]);
  });
  it("cuts off a server that never answers at exactly the configured timeoutMs, and audits it", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      (request: Request) =>
        new Promise<Response>((_resolve, reject) => {
          request.signal.addEventListener(
            "abort",
            () => reject(new DOMException("The operation was aborted.", "AbortError")),
            { once: true },
          );
        }),
    );
    const { gateway, audit } = egressGateway({ egress: { timeoutMs: 4000 } });
    const sending = gateway
      .send({ url: "https://registry.npmjs.org/slow", method: "GET", headers: {} }, POLICY)
      .catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(4000);
    expect(isRefusal(await sending, RequestTimedOutError)).toBe(true);
    expect(audit.entries.map((entry) => [entry.decision, entry.status])).toEqual([["allowed", 0]]);
  });

  it("cuts off a body that stops arriving at the configured timeoutMs, keeping the answered status", async () => {
    vi.useFakeTimers();
    stubFetch([
      () =>
        new Response(new ReadableStream<Uint8Array>({ start: () => undefined }), { status: 200 }),
    ]);
    const { gateway, audit } = egressGateway({ egress: { timeoutMs: 3000 } });
    const sending = gateway
      .send({ url: "https://registry.npmjs.org/drip", method: "GET", headers: {} }, POLICY)
      .catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(3000);
    expect(isRefusal(await sending, RequestTimedOutError)).toBe(true);
    expect(audit.entries.map((entry) => [entry.decision, entry.status])).toEqual([
      ["allowed", 200],
    ]);
  });
});
