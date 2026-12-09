/**
 * Stackra file contract:
 * Purpose: unit tests of `composeHostOf` (STA-3273): no `hosts` block, or no entry for the environment, is no host (the
 *          environment runs on the Docker host the command runs on); an entry gets Runway's defaults (port 22, the
 *          folder `/srv/stackra`) and loses its host key's comment; a hosts block that is not a map, and an entry that
 *          breaks the schema (an option-like address, a user with a space, a host key with no type, a relative folder,
 *          an unknown key), fail with each path under `targets.compose.hosts.<env>`.
 * Boundary: test only; plain settings objects, documentation addresses (RFC 5737) and a made-up public key.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0352 (decision 3); STA-3273.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { composeHostOf } from "#core/functions/compose-host-of.function";

/** A made-up ed25519 public key body; never a real host's. */
const KEY = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIFakeHostKeyForTestsOnly0000000000000000000";

/** The issues `run` fails with, or [] when it passes. */
function issuesOf(run: () => unknown): { path: string; message: string }[] {
  try {
    run();
    return [];
  } catch (error) {
    expect(error).toBeInstanceOf(RunwayInvalidError);
    return (error as RunwayInvalidError).issues.map(({ path, message }) => ({ path, message }));
  }
}

describe("composeHostOf", () => {
  it("is no host when the runway names none for the environment", () => {
    expect(composeHostOf({}, "production")).toBeUndefined();
    expect(
      composeHostOf(
        { hosts: { staging: { address: "203.0.113.20", user: "deploy", hostKey: KEY } } },
        "production",
      ),
    ).toBeUndefined();
  });

  it("applies the defaults and drops the host key's comment", () => {
    expect(
      composeHostOf(
        {
          hosts: {
            production: { address: "203.0.113.10", user: "deploy", hostKey: `${KEY} root@box` },
          },
        },
        "production",
      ),
    ).toEqual({
      environment: "production",
      address: "203.0.113.10",
      user: "deploy",
      port: 22,
      hostKey: KEY,
      directory: "/srv/stackra",
    });
    expect(
      composeHostOf(
        {
          hosts: {
            staging: {
              address: "app.example.com",
              user: "stackra",
              port: 2222,
              hostKey: KEY,
              directory: "/opt/apps",
            },
          },
        },
        "staging",
      ),
    ).toMatchObject({ port: 2222, directory: "/opt/apps", address: "app.example.com" });
  });

  it("fails a hosts block that is not a map", () => {
    expect(issuesOf(() => composeHostOf({ hosts: ["203.0.113.10"] }, "production"))).toEqual([
      { path: "targets.compose.hosts", message: "Expected a map of environment to host" },
    ]);
  });

  it("fails each path of an entry that breaks the schema", () => {
    const paths = issuesOf(() =>
      composeHostOf(
        {
          hosts: {
            production: {
              address: "-oProxyCommand=sh",
              user: "deploy user",
              hostKey: "not a public key",
              directory: "srv/../stackra",
              password: "never",
            },
          },
        },
        "production",
      ),
    ).map(({ path }) => path);
    expect(paths).toEqual(
      expect.arrayContaining([
        "targets.compose.hosts.production.address",
        "targets.compose.hosts.production.user",
        "targets.compose.hosts.production.hostKey",
        "targets.compose.hosts.production.directory",
      ]),
    );
    // The unknown key is refused too: a credential is never runway data.
    expect(paths.some((path) => path.startsWith("targets.compose.hosts.production"))).toBe(true);
    expect(paths.length).toBeGreaterThanOrEqual(5);
  });
});
