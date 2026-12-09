/**
 * Stackra file contract:
 * Purpose: unit tests of `onComposeHost` (STA-3273): a step takes the lock, reads the host's records (and the build
 *          facts when asked), runs, sends the Compose folder back, releases the lock and closes, in that order, and
 *          answers what the step answered; a step that fails sends nothing back but still releases the lock and
 *          closes; a lock another deploy holds stops it before any record is read; a lock that cannot be released is
 *          a warning and the step's result stands.
 * Boundary: test only; a recording fake connection stands in for `openComposeHost`. No host is reached.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0352 (decision 3); STA-3273.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { ComposeHost } from "#core/types/compose-host.type";
import { onComposeHost } from "#node/functions/on-compose-host.function";
import type { openComposeHost } from "#node/functions/open-compose-host.function";
import type { ComposeHostConnection } from "#node/types/compose-host-connection.type";

const HOST: ComposeHost = {
  environment: "production",
  address: "203.0.113.10",
  user: "deploy",
  port: 22,
  hostKey: "ssh-ed25519 AAAA",
  directory: "/srv/stackra",
};

/** An opener whose connection records each call; `fail` makes the named call throw. */
function opener(fail: { lock?: Error; unlock?: Error } = {}) {
  const calls: string[] = [];
  const open: typeof openComposeHost = (host, local) => {
    calls.push(`open ${host.environment} ${local.project}`);
    const connection: Partial<ComposeHostConnection> = {
      destination: "deploy@203.0.113.10",
      folders: {
        base: "/srv/stackra",
        environment: "/srv/stackra/acme/production",
        build: "/srv/stackra/acme/production/build",
        compose: "/srv/stackra/acme/production/compose",
        lock: "/srv/stackra/acme/production/deploy.lock",
        holder: "/srv/stackra/acme/production/deploy.lock/holder",
      },
      lock: async (holder) => {
        calls.push(`lock ${holder}`);
        if (fail.lock !== undefined) throw fail.lock;
      },
      pullRecords: async (options) => {
        calls.push(`pull facts=${String(options?.facts)}`);
      },
      pushCompose: async () => {
        calls.push("push compose");
      },
      unlock: async () => {
        calls.push("unlock");
        if (fail.unlock !== undefined) throw fail.unlock;
      },
      close: () => {
        calls.push("close");
      },
    };
    return connection as ComposeHostConnection;
  };
  return { open, calls };
}

const LOCAL = { root: "/work/acme", project: "acme" };

describe("onComposeHost", () => {
  it("locks, reads the records, runs, sends the Compose folder back, then unlocks and closes", async () => {
    const { open, calls } = opener();
    const result = await onComposeHost(
      HOST,
      LOCAL,
      { holder: "deploy of a", facts: true, open },
      async () => {
        calls.push("work");
        return 42;
      },
    );
    expect(result).toBe(42);
    expect(calls).toEqual([
      "open production acme",
      "lock deploy of a",
      "pull facts=true",
      "work",
      "push compose",
      "unlock",
      "close",
    ]);
  });

  it("sends nothing back when the step fails, and still unlocks and closes", async () => {
    const { open, calls } = opener();
    await expect(
      onComposeHost(HOST, LOCAL, { holder: "deploy of a", open }, async () => {
        throw new RunwayUnresolvedError("the smoke failed");
      }),
    ).rejects.toThrow("the smoke failed");
    expect(calls).toEqual([
      "open production acme",
      "lock deploy of a",
      "pull facts=false",
      "unlock",
      "close",
    ]);
  });

  it("stops before reading anything when another deploy holds the lock", async () => {
    const { open, calls } = opener({ lock: new RunwayUnresolvedError("another deploy holds it") });
    await expect(
      onComposeHost(HOST, LOCAL, { holder: "deploy of a", open }, async () => 1),
    ).rejects.toThrow("another deploy holds it");
    expect(calls).toEqual(["open production acme", "lock deploy of a", "close"]);
  });

  it("warns when the lock cannot be released, and keeps the step's result", async () => {
    const { open } = opener({ unlock: new Error("connection reset") });
    const lines: string[] = [];
    await expect(
      onComposeHost(
        HOST,
        LOCAL,
        { holder: "deploy of a", open, log: (line) => lines.push(line) },
        async () => "done",
      ),
    ).resolves.toBe("done");
    expect(lines).toEqual([
      "warning: the deploy lock on deploy@203.0.113.10 was not released (connection reset): remove /srv/stackra/acme/production/deploy.lock before the next deploy",
    ]);
  });
});
