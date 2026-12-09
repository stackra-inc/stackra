/**
 * Stackra file contract:
 * Purpose: unit tests of `composeSshArgumentsOf` and `composeHostFoldersOf` (STA-3273): every SSH call reads no
 *          configuration file, never prompts, checks the host strictly against the one pinned key under the
 *          environment's alias, names the port and ends with `<user>@<address>`; a known-hosts path with a space is
 *          refused. One environment's folders sit under `<directory>/<project>/<env>/`, and a project name that is not
 *          one lower-case path part is refused.
 * Boundary: test only; plain values, documentation addresses (RFC 5737) and a made-up public key.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0352 (decision 3); ADR 0173; STA-3273.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { composeHostFoldersOf } from "#core/functions/compose-host-folders-of.function";
import { composeSshArgumentsOf } from "#core/functions/compose-ssh-arguments-of.function";
import type { ComposeHost } from "#core/types/compose-host.type";

const HOST: ComposeHost = {
  environment: "production",
  address: "203.0.113.10",
  user: "deploy",
  port: 2222,
  hostKey: "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIFakeHostKeyForTestsOnly0000000000000000000",
  directory: "/srv/stackra",
};

describe("composeSshArgumentsOf", () => {
  it("pins the host key, never prompts and reads no configuration file", () => {
    const args = composeSshArgumentsOf(HOST, "/tmp/stackra-ssh-1a2b/known_hosts");
    expect(args.slice(0, 2)).toEqual(["-F", "none"]);
    expect(args).toEqual(
      expect.arrayContaining([
        "BatchMode=yes",
        "StrictHostKeyChecking=yes",
        "UserKnownHostsFile=/tmp/stackra-ssh-1a2b/known_hosts",
        "GlobalKnownHostsFile=/dev/null",
        "HostKeyAlias=stackra-compose-production",
      ]),
    );
    expect(args.slice(-3)).toEqual(["-p", "2222", "deploy@203.0.113.10"]);
  });

  it("refuses a known-hosts path SSH would split", () => {
    expect(() => composeSshArgumentsOf(HOST, "/tmp/my folder/known_hosts")).toThrow(
      RunwayUnresolvedError,
    );
  });
});

describe("composeHostFoldersOf", () => {
  it("lays one environment out under the project's folder", () => {
    expect(composeHostFoldersOf(HOST, "acme")).toEqual({
      base: "/srv/stackra",
      environment: "/srv/stackra/acme/production",
      build: "/srv/stackra/acme/production/build",
      compose: "/srv/stackra/acme/production/compose",
      lock: "/srv/stackra/acme/production/deploy.lock",
      holder: "/srv/stackra/acme/production/deploy.lock/holder",
    });
  });

  it("refuses a project that is not one lower-case path part", () => {
    expect(() => composeHostFoldersOf(HOST, "../acme")).toThrow(RunwayUnresolvedError);
  });
});
