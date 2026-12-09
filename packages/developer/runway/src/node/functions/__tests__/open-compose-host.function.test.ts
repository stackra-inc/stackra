/**
 * Stackra file contract:
 * Purpose: unit tests of `openComposeHost` (STA-3273): it pins the runway's host key in a known-hosts file of mode 0600
 *          that `close` removes; `lock` takes the deploy lock, and refuses a host whose project folder is missing or
 *          a lock another deploy holds; `pullRecords` writes the host's records here and removes one the host lacks;
 *          `readDeploys` answers the host's history or nothing; `user` reads the SSH user's ids past a login banner;
 *          `checkSecrets` refuses a missing, unreadable, shared or incomplete secrets file and answers its path;
 *          `writeSecrets` sends the text on standard input only; `pushBuild` sends the export without its install and
 *          `pushCompose` the mirrored files, as tar over SSH; and `run` sends the Compose folder first, once per change.
 * Boundary: test only; a temporary repository in the Compose proof's shape, a scripted fake SSH runner and a recording
 *           fake pipe. No host is reached; documentation addresses (RFC 5737), a made-up key and test values only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0352 (decision 3); ADR 0173; STA-3273.
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { ComposeHost } from "#core/types/compose-host.type";
import {
  composeRepository,
  TEST_VALUES,
} from "#node/functions/__tests__/fixtures/compose-repository.fixture";
import { openComposeHost } from "#node/functions/open-compose-host.function";
import { readComposeContext } from "#node/functions/read-compose-context.function";
import type { CommandRunner } from "#node/types/command-runner.type";
import type { PipedProgram } from "#node/types/piped-program.type";

const HOST: ComposeHost = {
  environment: "production",
  address: "203.0.113.10",
  user: "deploy",
  port: 22,
  hostKey: "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIFakeHostKeyForTestsOnly0000000000000000000",
  directory: "/srv/stackra",
};

/** The record separator a host's `read` script prints before each file. */
const RS = "\u001E";

/** One SSH call: its remote command line and its standard input. */
type Call = { line: string; input: string | undefined; args: readonly string[] };

/**
 * A connection to HOST over a fake SSH runner that answers each script by what it does, and a recording pipe.
 *
 * @param answers - the answer of each script, by a word of its text (`nobase`, `\\036`, `id -u`, `unreadable`, …).
 */
function connect(root: string, answers: Readonly<Record<string, string>> = {}) {
  const calls: Call[] = [];
  const pipes: [PipedProgram, PipedProgram][] = [];
  const run: CommandRunner = async (command, args, options) => {
    expect(command).toBe("ssh");
    const line = args.at(-1) ?? "";
    calls.push({ line, input: options.input, args });
    const key = Object.keys(answers).find((word) => line.includes(word));
    return key === undefined ? "" : (answers[key] ?? "");
  };
  const connection = openComposeHost(
    HOST,
    { root, project: "compose-proof" },
    {
      run,
      pipe: async (first, second) => {
        pipes.push([first, second]);
      },
    },
  );
  return { connection, calls, pipes };
}

/** The known-hosts file the SSH options of `call` name. */
const knownHostsOf = (call: Call | undefined): string =>
  (call?.args.find((arg) => arg.startsWith("UserKnownHostsFile=")) ?? "").slice(
    "UserKnownHostsFile=".length,
  );

describe("openComposeHost", () => {
  it("pins the host key in a 0600 known-hosts file that close removes", async () => {
    const { connection, calls } = connect(composeRepository(), { nobase: "taken" });
    await connection.lock("deploy of a at now");
    const file = knownHostsOf(calls[0]);
    expect(readFileSync(file, "utf8")).toBe(`stackra-compose-production ${HOST.hostKey}\n`);
    expect(statSync(file).mode & 0o777).toBe(0o600);
    expect(connection.destination).toBe("deploy@203.0.113.10");
    connection.close();
    expect(existsSync(file)).toBe(false);
  });

  it("takes the lock, and refuses a missing project folder or a lock another deploy holds", async () => {
    const taken = connect(composeRepository(), { nobase: "welcome\ntaken\n" });
    await expect(taken.connection.lock("deploy of a")).resolves.toBeUndefined();
    expect(taken.calls[0]?.line).toContain("/srv/stackra/compose-proof/production/deploy.lock");
    taken.connection.close();

    const missing = connect(composeRepository(), { nobase: "nobase\n" });
    await expect(missing.connection.lock("deploy of a")).rejects.toThrow(
      "has no folder /srv/stackra that deploy can write",
    );
    missing.connection.close();

    const held = connect(composeRepository(), { nobase: "held deploy of b at noon\n" });
    await expect(held.connection.lock("deploy of a")).rejects.toThrow(
      "another deploy of production holds deploy@203.0.113.10:/srv/stackra/compose-proof/production/deploy.lock (deploy of b at noon)",
    );
    held.connection.close();
  });

  it("reads the host's records here and removes one the host lacks", async () => {
    const root = composeRepository({ image: true });
    const folder = join(root, ".stackra/deploy/compose/production");
    const { connection } = connect(root, {
      "\\036": `motd${RS}y{"at":"t"}\n${RS}y{"sha":"a"}\n${RS}n${RS}n${RS}yname: compose-proof-production\n`,
    });
    await connection.pullRecords();
    expect(readFileSync(join(folder, "state.json"), "utf8")).toBe('{"at":"t"}\n');
    expect(readFileSync(join(folder, "deploys.jsonl"), "utf8")).toBe('{"sha":"a"}\n');
    expect(readFileSync(join(folder, "compose.yaml"), "utf8")).toBe(
      "name: compose-proof-production\n",
    );
    expect(existsSync(join(folder, "image.json"))).toBe(false);
    connection.close();
  });

  it("answers the host's deploy history, or nothing, and refuses a short answer", async () => {
    const some = connect(composeRepository(), { "\\036": `${RS}y{"sha":"a"}\n` });
    await expect(some.connection.readDeploys()).resolves.toBe('{"sha":"a"}\n');
    some.connection.close();
    const none = connect(composeRepository(), { "\\036": `${RS}n` });
    await expect(none.connection.readDeploys()).resolves.toBeUndefined();
    none.connection.close();
    const short = connect(composeRepository(), { "\\036": "a banner only" });
    await expect(short.connection.readDeploys()).rejects.toThrow(RunwayUnresolvedError);
    short.connection.close();
  });

  it("reads the SSH user's ids past a login banner", async () => {
    const { connection } = connect(composeRepository(), { "id -u": "Welcome\n1000:1000\n" });
    await expect(connection.user()).resolves.toBe("1000:1000");
    connection.close();
  });

  it("checks the host's secrets file by its mode and names, never its values", async () => {
    const root = composeRepository();
    const context = readComposeContext(root, "production");
    const names = Object.keys(TEST_VALUES).map((name) => `name ${name}`);
    const check = (answer: string) => {
      const { connection } = connect(root, { unreadable: answer });
      return connection.checkSecrets(context).finally(() => connection.close());
    };
    await expect(check("missing\n")).rejects.toThrow(
      "stackra runway compose secrets --env production",
    );
    await expect(check("unreadable\n")).rejects.toThrow("cannot be read by deploy");
    await expect(check(`mode 644\n${names.join("\n")}\n`)).rejects.toThrow(
      "can be read by other users (mode 644)",
    );
    await expect(check("mode 600\nname STACKRA_DB_ADMIN_PASSWORD\n")).rejects.toThrow(
      "has no value for",
    );
    await expect(check(`mode 600\n${names.join("\n")}\n`)).resolves.toBe(
      join(context.deployDir, "secrets.env"),
    );
  });

  it("writes the secrets file from standard input only", async () => {
    const { connection, calls } = connect(composeRepository());
    await connection.writeSecrets("STACKRA_AUTH_SIGNING_KEY=test-signing-key\n");
    expect(calls[0]?.input).toBe("STACKRA_AUTH_SIGNING_KEY=test-signing-key\n");
    expect(calls[0]?.line).not.toContain("test-signing-key");
    expect(calls[0]?.line).toContain("/srv/stackra/compose-proof/production/compose");
    connection.close();
  });

  it("sends the export without its install, and the mirrored Compose files", async () => {
    const root = composeRepository();
    mkdirSync(join(root, ".stackra/build/app/node_modules"), { recursive: true });
    const { connection, pipes } = connect(root);
    await connection.pushBuild();
    expect(pipes[0]?.[0].args).toEqual([
      "-cf",
      "-",
      "-C",
      join(root, ".stackra/build/app"),
      "./stackra-build.json",
    ]);
    expect(pipes[0]?.[1].command).toBe("ssh");
    expect(pipes[0]?.[1].args.at(-1)).toContain("/srv/stackra/compose-proof/production/build");

    await connection.pushCompose();
    expect(pipes).toHaveLength(1);
    const folder = join(root, ".stackra/deploy/compose/production");
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, "compose.yaml"), "services: {}\n");
    writeFileSync(join(folder, "secrets.env"), "never=sent\n");
    await connection.pushCompose();
    expect(pipes[1]?.[0].args).toEqual(["-cf", "-", "-C", folder, "./compose.yaml"]);
    expect(pipes[1]?.[1].args.at(-1)).toContain("deploys.jsonl");
    connection.close();
  });

  it("sends the Compose folder before a call that names it, once per change", async () => {
    const root = composeRepository();
    const folder = join(root, ".stackra/deploy/compose/production");
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, "compose.yaml"), "services: {}\n");
    const { connection, pipes, calls } = connect(root);
    await connection.run("docker", ["compose", "-f", join(folder, "compose.yaml"), "ps"], {
      cwd: folder,
    });
    await connection.run("docker", ["compose", "ps"], { cwd: folder });
    expect(pipes).toHaveLength(1);
    writeFileSync(join(folder, "compose.yaml"), "services: { app: {} }\n");
    await connection.run("docker", ["compose", "ps"], { cwd: folder });
    expect(pipes).toHaveLength(2);
    await connection.run("docker", ["info"], {});
    expect(pipes).toHaveLength(2);
    expect(calls.at(-1)?.line).toBe("exec docker info");
    connection.close();
  });
});
