/**
 * Stackra file contract:
 * Purpose: unit tests of the `runway compose …` commands (STA-3273) through `RUNWAY_COMMANDS`, as `stackra runway`
 *          runs them: `compose render` writes the files and prints the services and the secret names (and returns
 *          them as `--json` data); `compose secrets` writes the file from the command's values and prints names only;
 *          `compose smoke`, `compose up`, `compose build` and `compose down` go through their runner (a fake `docker`
 *          here); and a missing build folder fails with a message that says what to run.
 * Boundary: test only; temporary repositories; no Docker is reached; test values only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0506 (decision 8); the 2026-12-04 loop 1 plan, step 10.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

import type { CommandClass } from "@stackra/console";
import { runCommandForTest } from "@stackra/console/testing";
import { describe, expect, it } from "@stackra/testing";

import { RunwayComposeDownCommand } from "#node/commands/runway-compose-down.command";
import { RunwayComposeSecretsCommand } from "#node/commands/runway-compose-secrets.command";
import { RunwayComposeSmokeCommand } from "#node/commands/runway-compose-smoke.command";
import { RunwayComposeUpCommand } from "#node/commands/runway-compose-up.command";
import { RUNWAY_COMMANDS } from "#node/constants/runway-commands.constant";
import {
  composeRepository,
  fakeDocker,
  TEST_VALUES,
} from "#node/functions/__tests__/fixtures/compose-repository.fixture";

/** Runs `argv` with `commands` in `cwd`. */
const run = (commands: readonly CommandClass[], argv: readonly string[], cwd: string) =>
  runCommandForTest(commands, argv, { cwd, requireCommand: true });

/** A Docker whose smoke passes and whose Compose is healthy. */
const docker = fakeDocker([
  [/^inspect /, "exited 1"],
  [/^-c docker logs .*-closed 2>&1$/, "environment variable not found"],
  [/^exec /, '200 {"status":"ok"}'],
  [/^compose .* ps /, "app Up 5 seconds (healthy)\n"],
]);

/** The secrets command with the test values in place of the environment. */
class Secrets extends RunwayComposeSecretsCommand {
  override values = TEST_VALUES;
}
/** The smoke command on the fake Docker. */
class Smoke extends RunwayComposeSmokeCommand {
  override run = docker.run;
}
/** The up command on the fake Docker. */
class Up extends RunwayComposeUpCommand {
  override run = docker.run;
}
/** The down command on the fake Docker. */
class Down extends RunwayComposeDownCommand {
  override run = docker.run;
}

describe("runway compose", () => {
  it("renders, printing the services and secret names, and returns them as --json data", async () => {
    const root = composeRepository({ image: true });
    const printed = await run(RUNWAY_COMMANDS, ["compose", "render"], root);
    expect(printed.exitCode).toBe(0);
    expect(printed.stdout).toContain("postgres, roles, migrate, nsqd, app-catalogue, app-channels");
    expect(printed.stdout).toContain("STACKRA_AUTH_SIGNING_KEY");
    const json = await run(RUNWAY_COMMANDS, ["compose:render", "--json"], root);
    expect((json.json as { data: unknown }).data).toMatchObject({
      services: ["postgres", "roles", "migrate", "nsqd", "app-catalogue", "app-channels"],
    });
  });

  it("writes the secrets file and prints names only, then smokes, starts and stops", async () => {
    const root = composeRepository({ image: true });
    const secrets = await run([Secrets], ["compose", "secrets"], root);
    expect(secrets.exitCode).toBe(0);
    expect(secrets.stdout).toContain("(mode 0600)");
    for (const value of Object.values(TEST_VALUES)) expect(secrets.stdout).not.toContain(value);
    expect(existsSync(join(root, ".stackra/deploy/compose/production/secrets.env"))).toBe(true);
    expect((await run([Smoke], ["compose", "smoke"], root)).exitCode).toBe(0);
    const up = await run([Up], ["compose", "up"], root);
    expect(up.exitCode).toBe(0);
    expect(up.stdout).toContain("app Up 5 seconds (healthy)");
    expect((await run([Down], ["compose", "down", "--volumes"], root)).exitCode).toBe(0);
  });

  it("fails with what to run when the build folder is missing", async () => {
    const result = await run(
      RUNWAY_COMMANDS,
      ["compose", "build"],
      composeRepository({ facts: false }),
    );
    expect(result.exitCode).not.toBe(0);
    expect(`${result.stdout}${result.stderr}`).toContain(
      "has no stackra-build.json: export the build folder",
    );
  });
});
