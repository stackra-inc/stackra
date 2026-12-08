/**
 * Stackra file contract:
 * Purpose: unit tests of `CloudflareWorkersForPlatformsDriver` against a faked Cloudflare API: the account id and token
 *          are checked by `connect`, and a driver built without it refuses every call; `script` reads the
 *          script, its tags and the classes of its settings' Durable Object bindings, and answers `null` on a 404;
 *          `upload` sends one multipart PUT with the metadata and every module; `tag`, `secret` and `remove` call
 *          their endpoints (`remove` with `force=true`, `false` on a 404);
 *          the token travels only in the `Authorization` header; a refusal names the status, the method, the path
 *          without its query and Cloudflare's messages.
 * Boundary: test only; the `send` function is a fake, nothing reaches the network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (amendment of 2026-12-08); ADR 0173.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { CloudflareWorkersForPlatformsDriver } from "#node/drivers/cloudflare-workers-for-platforms.driver";

/** The fake account and token. */
const ACCOUNT = "0123456789abcdef0123456789abcdef";
const TOKEN = "fake-token-value";

/** The path prefix of one script. */
const SCRIPT = `/accounts/${ACCOUNT}/workers/dispatch/namespaces/agentic-apps/scripts/shop-production`;

/** One recorded request. */
interface Sent {
  readonly url: string;
  readonly method: string;
  readonly headers: Record<string, string>;
  readonly body: unknown;
}

/** A fake API answering each `METHOD path` from `answers` (404 otherwise), recording every request. */
function fakeApi(answers: Readonly<Record<string, { status?: number; body: unknown }>>): {
  readonly sent: Sent[];
  readonly send: (url: string, init: RequestInit) => Promise<Response>;
} {
  const sent: Sent[] = [];
  return {
    sent,
    send: (url, init) => {
      const path = url.replace("https://api.cloudflare.com/client/v4", "");
      sent.push({
        url,
        method: init.method ?? "GET",
        headers: init.headers as Record<string, string>,
        body: init.body,
      });
      const answer = answers[`${init.method ?? "GET"} ${path}`];
      return Promise.resolve(
        answer === undefined
          ? Response.json({ success: false, errors: [{ message: "not found" }] }, { status: 404 })
          : Response.json(answer.body, { status: answer.status ?? 200 }),
      );
    },
  };
}

describe("CloudflareWorkersForPlatformsDriver", () => {
  it("refuses a malformed account id and an empty token", () => {
    expect(() => CloudflareWorkersForPlatformsDriver.connect("nope", TOKEN)).toThrow(
      RunwayUnresolvedError,
    );
    expect(() => CloudflareWorkersForPlatformsDriver.connect(ACCOUNT, "")).toThrow(
      /token is empty/,
    );
  });

  it("refuses every call of a driver built without connect, before any request", async () => {
    // The container may build the driver with no arguments; it must never send a request with no account.
    await expect(new CloudflareWorkersForPlatformsDriver().script("ns", "app")).rejects.toThrow(
      /build it with connect/,
    );
  });

  it("reads a script with its tags and bound classes, and null when there is none", async () => {
    const api = fakeApi({
      [`GET ${SCRIPT}`]: {
        body: {
          success: true,
          result: { script: { id: "shop-production", etag: "e1", migration_tag: "LockObject-v1" } },
        },
      },
      [`GET ${SCRIPT}/tags`]: { body: { success: true, result: ["app-shop", "sha-abc"] } },
      [`GET ${SCRIPT}/settings`]: {
        body: {
          success: true,
          result: {
            bindings: [
              { type: "durable_object_namespace", name: "LOCKS", class_name: "LockObject" },
              { type: "plain_text", name: "A", text: "b" },
            ],
          },
        },
      },
    });
    const driver = CloudflareWorkersForPlatformsDriver.connect(ACCOUNT, TOKEN, api.send);

    expect(await driver.script("agentic-apps", "shop-production")).toEqual({
      id: "shop-production",
      etag: "e1",
      tags: ["app-shop", "sha-abc"],
      migrationTag: "LockObject-v1",
      classes: ["LockObject"],
    });
    expect(await driver.script("agentic-apps", "other")).toBeNull();
    for (const request of api.sent) {
      expect(request.headers["authorization"]).toBe(`Bearer ${TOKEN}`);
      expect(request.url).not.toContain(TOKEN);
    }
  });

  it("uploads one multipart request with the metadata and every module", async () => {
    const api = fakeApi({
      [`PUT ${SCRIPT}`]: { body: { success: true, result: { id: "shop-production", etag: "e2" } } },
    });
    const driver = CloudflareWorkersForPlatformsDriver.connect(ACCOUNT, TOKEN, api.send);
    const live = await driver.upload("agentic-apps", "shop-production", {
      metadata: {
        main_module: "worker.js",
        compatibility_date: "2026-12-01",
        compatibility_flags: ["nodejs_compat"],
        bindings: [{ type: "durable_object_namespace", name: "LOCKS", class_name: "LockObject" }],
        tags: ["app-shop"],
        migrations: { new_tag: "LockObject-v1", steps: [{ new_sqlite_classes: ["LockObject"] }] },
      },
      modules: [
        {
          name: "worker.js",
          type: "application/javascript+module",
          content: new TextEncoder().encode("export default {}"),
        },
        {
          name: "chunk.js",
          type: "application/javascript+module",
          content: new TextEncoder().encode("export const a = 1"),
        },
      ],
    });

    expect(live).toEqual({
      id: "shop-production",
      etag: "e2",
      tags: ["app-shop"],
      migrationTag: "LockObject-v1",
      classes: ["LockObject"],
    });
    const [request] = api.sent;
    expect(request?.method).toBe("PUT");
    const form = request?.body as FormData;
    expect(JSON.parse(await (form.get("metadata") as Blob).text())).toMatchObject({
      main_module: "worker.js",
    });
    expect(await (form.get("worker.js") as Blob).text()).toBe("export default {}");
    expect((form.get("chunk.js") as Blob).type).toBe("application/javascript+module");
  });

  it("writes tags and a secret, removes with force, and answers false for nothing to remove", async () => {
    const api = fakeApi({
      [`PUT ${SCRIPT}/tags`]: { body: { success: true, result: ["app-shop"] } },
      [`PUT ${SCRIPT}/secrets`]: { body: { success: true, result: { name: "KEY" } } },
      [`DELETE ${SCRIPT}?force=true`]: { body: { success: true, result: null } },
    });
    const driver = CloudflareWorkersForPlatformsDriver.connect(ACCOUNT, TOKEN, api.send);

    await driver.tag("agentic-apps", "shop-production", ["app-shop"]);
    await driver.secret("agentic-apps", "shop-production", { name: "KEY", text: "fake-secret" });
    expect(await driver.remove("agentic-apps", "shop-production")).toBe(true);
    expect(await driver.remove("agentic-apps", "gone")).toBe(false);

    expect(api.sent.map((request) => request.method)).toEqual(["PUT", "PUT", "DELETE", "DELETE"]);
    expect(JSON.parse(api.sent[0]?.body as string)).toEqual(["app-shop"]);
    expect(JSON.parse(api.sent[1]?.body as string)).toEqual({
      name: "KEY",
      text: "fake-secret",
      type: "secret_text",
    });
  });

  it("names the status, method, path and Cloudflare's messages on a refusal", async () => {
    const api = fakeApi({
      [`PUT ${SCRIPT}/tags`]: {
        status: 403,
        body: { success: false, errors: [{ message: "Authentication error" }] },
      },
    });
    const driver = CloudflareWorkersForPlatformsDriver.connect(ACCOUNT, TOKEN, api.send);

    const failed = driver.tag("agentic-apps", "shop-production", []);
    await expect(failed).rejects.toThrow(RunwayUnresolvedError);
    await expect(driver.tag("agentic-apps", "shop-production", [])).rejects.toThrow(
      `Cloudflare answered 403 to PUT ${SCRIPT}/tags: Authentication error`,
    );
  });
});
