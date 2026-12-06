/**
 * Stackra file contract:
 * Purpose: unit tests of `composeUp` and `composeDown` (STA-3273), with a fake `docker`: `up` refuses before anything
 *          runs when the secrets file is missing, otherwise renders, smokes the image with no network first and then
 *          runs `docker compose up --detach --wait` with the secrets file, returning each service's state; a failed
 *          `up` carries the services' last log lines; a good `up` is recorded (`deploys.jsonl`, `state.json`, with the
 *          commit as `sha` when a provider passes one, STA-3273) and a
 *          Postgres major change on the same data is refused, as is Postgres below 16; the images pinned with `render
 *          --image` (one per member) are the ones `up` smokes and runs, each member as itself; one image for an app of
 *          two members is refused; each `up` records every member's image, and `--rollback previous|<at>` brings all
 *          of them back together (R4-H2), refusing an unknown time, both flags, and a one-image record; staging and production keep their own folder, project, port and secrets file, and `down`
 *          acts only on the named one (refusing a file that names another project); `down` removes the project, its
 *          volumes only when asked, and the app and builder images only when asked.
 * Boundary: test only; no Docker is reached; temporary repositories; test values only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); the 2026-12-04 loop 1 plan, step 10.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { RunwayComposeFailedError } from "#core/errors/runway-compose-failed.error";
import {
  composeRepository,
  fakeDocker,
  TEST_VALUES,
} from "#node/functions/__tests__/fixtures/compose-repository.fixture";
import { composeDown } from "#node/functions/compose-down.function";
import { composeRender } from "#node/functions/compose-render.function";
import { composeUp } from "#node/functions/compose-up.function";
import { readComposeContext } from "#node/functions/read-compose-context.function";
import { writeComposeSecrets } from "#node/functions/write-compose-secrets.function";

/** A repository with a built image and a written secrets file in both environments. */
function ready(): string {
  const root = composeRepository({ image: true });
  for (const environment of ["production", "staging"])
    writeComposeSecrets(readComposeContext(root, environment), TEST_VALUES);
  return root;
}

/** The environment's folder in `root`. */
const folderOf = (root: string, environment: string): string =>
  join(root, ".stackra/deploy/compose", environment);

/** A Docker whose smoke passes and whose Compose answers `compose`. */
const healthy = (compose: string | Error = "") =>
  fakeDocker([
    [/^inspect /, "exited 1"],
    [
      /^-c docker logs .*-closed 2>&1$/,
      "Error: failed to resolve password: environment variable not found",
    ],
    [/^exec /, '200 {"status":"ok"}'],
    [/^compose .* up /, compose],
    [/^compose .* ps /, "app Up 5 seconds (healthy)\nmigrate Exited (0) 6 seconds ago\n"],
    [/^compose .* logs /, "migrate-1 | [migrate] refused: boom"],
  ]);

/** One image per member: `catalogue` on digit `n`, `channels` on the next digit. */
const map = (n: string) =>
  `catalogue=sha256:${n.repeat(64)},channels=sha256:${String(Number(n) + 1).repeat(64)}`;

describe("composeUp", () => {
  it("refuses before anything runs when there is no secrets file", async () => {
    const docker = healthy();
    await expect(
      composeUp(readComposeContext(composeRepository({ image: true }), "production"), {
        run: docker.run,
        log: () => undefined,
      }),
    ).rejects.toThrow(/no secrets\.env yet/);
    expect(docker.calls).toEqual([]);
  });

  it("smokes the image with no network first, then starts the project and waits for it", async () => {
    const root = ready();
    const docker = healthy();
    const status = await composeUp(readComposeContext(root, "production"), {
      run: docker.run,
      log: () => undefined,
    });
    expect(status).toContain("app Up 5 seconds (healthy)");
    const first = docker.calls.findIndex((call) => call.includes("--network"));
    const up = docker.calls.findIndex((call) => call.includes("up"));
    expect(first).toBeGreaterThanOrEqual(0);
    expect(up).toBeGreaterThan(first);
    const deploy = join(root, ".stackra/deploy/compose/production");
    expect(docker.calls[up]).toEqual([
      "docker",
      "compose",
      "-f",
      join(deploy, "compose.yaml"),
      "--env-file",
      join(deploy, "secrets.env"),
      "up",
      "--detach",
      "--wait",
      "--wait-timeout",
      "180",
    ]);
  });

  it("carries the last log lines when a service fails", async () => {
    const docker = healthy(new Error("service migrate exited 1"));
    await expect(
      composeUp(readComposeContext(ready(), "production"), {
        run: docker.run,
        log: () => undefined,
      }),
    ).rejects.toSatisfy(
      (error: unknown) =>
        error instanceof RunwayComposeFailedError &&
        /\[migrate\] refused: boom/.test(error.message),
    );
  });
});

describe("composeUp records and pins", () => {
  it("records each good up, and refuses a Postgres major change on the same data", async () => {
    const root = ready();
    await composeUp(readComposeContext(root, "production"), {
      run: healthy().run,
      log: () => undefined,
      now: () => new Date("2026-12-05T04:00:00.000Z"),
    });
    const folder = folderOf(root, "production");
    const line = JSON.parse(readFileSync(join(folder, "deploys.jsonl"), "utf8").trim());
    expect(line).toMatchObject({
      at: "2026-12-05T04:00:00.000Z",
      environment: "production",
      image: `sha256:${"f".repeat(64)}`,
      replicas: 1,
    });
    const state = join(folder, "state.json");
    writeFileSync(state, JSON.stringify({ postgresImage: "postgres:15-alpine@sha256:abc" }));
    const docker = healthy();
    await expect(
      composeUp(readComposeContext(root, "production"), { run: docker.run, log: () => undefined }),
    ).rejects.toThrow(/written by Postgres 15 .* would start Postgres 16/);
    expect(docker.calls).toEqual([]);
  });

  it("records the commit a provider ships as sha, and no sha for a bare up (STA-3273)", async () => {
    const root = ready();
    const sha = "a".repeat(40);
    await composeUp(readComposeContext(root, "production"), {
      run: healthy().run,
      log: () => undefined,
      sha,
      now: () => new Date("2026-12-06T04:00:00.000Z"),
    });
    await composeUp(readComposeContext(root, "production"), {
      run: healthy().run,
      log: () => undefined,
      now: () => new Date("2026-12-06T05:00:00.000Z"),
    });
    const [shipped, bare] = readFileSync(
      join(folderOf(root, "production"), "deploys.jsonl"),
      "utf8",
    )
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(shipped).toMatchObject({ at: "2026-12-06T04:00:00.000Z", sha });
    expect(bare?.["sha"]).toBeUndefined();
  });

  it("refuses a Postgres image whose tag names no major, and data with no record of what wrote it", async () => {
    const root = ready();
    const folder = folderOf(root, "production");
    const runway = join(root, "runway.yaml");
    writeFileSync(runway, readFileSync(runway, "utf8").replace(/postgres:16-alpine@/, "postgres@"));
    await expect(
      composeUp(readComposeContext(root, "production"), {
        run: healthy().run,
        log: () => undefined,
      }),
    ).rejects.toThrow(/names no major version in its tag/);
    // The data volume is there, but its record is not: up will not guess which major wrote it.
    const withVolume = fakeDocker([[/^volume ls /, "compose-proof-staging_postgres-data\n"]]);
    await expect(
      composeUp(readComposeContext(root, "staging"), { run: withVolume.run, log: () => undefined }),
    ).rejects.toThrow(/holds staging's data but state\.json is gone/);
    expect(existsSync(join(folder, "state.json"))).toBe(false);
  });

  it("refuses a Postgres image below 16 before anything runs (R3b-L1)", async () => {
    const root = ready();
    const runway = join(root, "runway.yaml");
    writeFileSync(
      runway,
      readFileSync(runway, "utf8").replace(/postgres:16-alpine@/, "postgres:15-alpine@"),
    );
    const docker = healthy();
    await expect(
      composeUp(readComposeContext(root, "production"), { run: docker.run, log: () => undefined }),
    ).rejects.toThrow(/is Postgres 15, and the Compose target needs Postgres 16 or later/);
    expect(docker.calls).toEqual([]);
  });

  it("forgets the Postgres record when down removes the data", async () => {
    const root = ready();
    await composeUp(readComposeContext(root, "production"), {
      run: healthy().run,
      log: () => undefined,
    });
    const state = join(folderOf(root, "production"), "state.json");
    expect(existsSync(state)).toBe(true);
    await composeDown(readComposeContext(root, "production"), {
      run: fakeDocker().run,
      log: () => undefined,
      volumes: true,
    });
    expect(existsSync(state)).toBe(false);
  });

  it("keeps the images pinned with render --image for up and its smoke, each member on its own image", async () => {
    const root = ready();
    const catalogue = `registry.example.com/acme@sha256:${"1".repeat(64)}`;
    const channels = `registry.example.com/acme@sha256:${"2".repeat(64)}`;
    composeRender(
      readComposeContext(root, "production"),
      `catalogue=${catalogue},channels=${channels}`,
    );
    const docker = healthy();
    await composeUp(readComposeContext(root, "production"), {
      run: docker.run,
      log: () => undefined,
    });
    // each smoke run boots one member's image as that member
    const runs = docker.calls.filter((call) => call[1] === "run");
    expect(runs.filter((call) => call.at(-1) === catalogue).length).toBeGreaterThan(0);
    expect(runs.filter((call) => call.at(-1) === channels).length).toBeGreaterThan(0);
    for (const call of runs)
      expect(call).toContain(
        `STACKRA_HOSTED_SERVICES=${call.at(-1) === catalogue ? "catalogue" : "channels"}`,
      );
    const text = readFileSync(join(folderOf(root, "production"), "compose.yaml"), "utf8");
    expect(text).toContain(`image: ${catalogue}`);
    expect(text).toContain(`image: ${channels}`);
  });

  it("refuses a single pinned image for an app of two members before anything runs (R4-H2)", async () => {
    const root = ready();
    const docker = healthy();
    await expect(
      composeUp(readComposeContext(root, "production"), {
        run: docker.run,
        log: () => undefined,
        image: `registry.example.com/acme@sha256:${"1".repeat(64)}`,
      }),
    ).rejects.toThrow(/compose_image_single/);
    expect(docker.calls.filter((call) => call.includes("up"))).toEqual([]);
  });

  it("records every member's image per up, and rolls all of them back together to a record (R4-H2)", async () => {
    const root = ready();
    const folder = folderOf(root, "production");
    const first = { catalogue: `sha256:${"f".repeat(64)}`, channels: `sha256:${"9".repeat(64)}` };
    await composeUp(readComposeContext(root, "production"), {
      run: healthy().run,
      log: () => undefined,
      now: () => new Date("2026-12-05T04:00:00.000Z"),
    });
    const second = {
      catalogue: `registry.example.com/acme@sha256:${"3".repeat(64)}`,
      channels: `registry.example.com/acme@sha256:${"4".repeat(64)}`,
    };
    await composeUp(readComposeContext(root, "production"), {
      run: healthy().run,
      log: () => undefined,
      image: `catalogue=${second.catalogue},channels=${second.channels}`,
      now: () => new Date("2026-12-05T05:00:00.000Z"),
    });
    const lines = () =>
      readFileSync(join(folder, "deploys.jsonl"), "utf8")
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line) as { at: string; image: string; images: unknown });
    expect(lines().map((line) => line.images)).toEqual([first, second]);
    expect(lines()[0]?.image).toBe(first.catalogue);
    // previous: the record before the last, every member's image together
    const docker = healthy();
    await composeUp(readComposeContext(root, "production"), {
      run: docker.run,
      log: () => undefined,
      rollback: "previous",
      now: () => new Date("2026-12-05T06:00:00.000Z"),
    });
    const text = readFileSync(join(folder, "compose.yaml"), "utf8");
    expect(text).toContain(`image: ${first.catalogue}`);
    expect(text).toContain(`image: ${first.channels}`);
    expect(text).not.toContain(second.channels);
    expect(JSON.parse(readFileSync(join(folder, "pin.json"), "utf8")).images).toEqual(first);
    expect(lines().at(-1)?.images).toEqual(first);
    // an `at` time names one record; an unknown time, or both flags, is refused
    await composeUp(readComposeContext(root, "production"), {
      run: healthy().run,
      log: () => undefined,
      rollback: "2026-12-05T05:00:00.000Z",
    });
    expect(lines().at(-1)?.images).toEqual(second);
    await expect(
      composeUp(readComposeContext(root, "production"), {
        run: healthy().run,
        log: () => undefined,
        rollback: "2026-01-01T00:00:00.000Z",
      }),
    ).rejects.toThrow(/no good up of production at 2026-01-01/);
    await expect(
      composeUp(readComposeContext(root, "production"), {
        run: healthy().run,
        log: () => undefined,
        rollback: "previous",
        image: first.catalogue,
      }),
    ).rejects.toThrow(/--image or --rollback, not both/);
  });

  it("steps back through the history on each --rollback previous, and warns when the code is older than the schema (round 7)", async () => {
    const root = ready();
    const folder = folderOf(root, "production");
    // each up reads each database's applied version: it grows with each deploy
    let version = 10;
    const docker = () =>
      fakeDocker([
        [/^inspect /, "exited 1"],
        [
          /^-c docker logs .*-closed 2>&1$/,
          "Error: failed to resolve password: environment variable not found",
        ],
        [/^exec /, '200 {"status":"ok"}'],
        [/^compose .* exec -T postgres psql /, () => `${version}\n`],
        [/^compose .* ps /, "app Up 5 seconds (healthy)\n"],
      ]);
    for (const [index, n] of ["1", "3", "5"].entries()) {
      version = 10 + index;
      await composeUp(readComposeContext(root, "production"), {
        run: docker().run,
        log: () => undefined,
        image: map(n),
        now: () => new Date(`2026-12-05T0${index + 1}:00:00.000Z`),
      });
    }
    const lines = () =>
      readFileSync(join(folder, "deploys.jsonl"), "utf8")
        .trim()
        .split("\n")
        .map(
          (line) =>
            JSON.parse(line) as {
              images: Record<string, string>;
              schema?: unknown;
              rollbackOf?: string;
            },
        );
    expect(lines().at(-1)?.schema).toEqual({ channels: 12 });
    const logged: string[] = [];
    await composeUp(readComposeContext(root, "production"), {
      run: docker().run,
      log: (line) => logged.push(line),
      rollback: "previous",
    });
    // to the second deploy, with a warning: its code was built for schema 11, the database is at 12
    expect(lines().at(-1)?.images["catalogue"]).toBe(`sha256:${"3".repeat(64)}`);
    expect(lines().at(-1)?.rollbackOf).toBe("2026-12-05T02:00:00.000Z");
    expect(logged.join("\n")).toContain(
      "warning: the code at 2026-12-05T02:00:00.000Z is older than the database schema (channels 11 < 12)",
    );
    // a second previous goes further back, not back to the third deploy
    await composeUp(readComposeContext(root, "production"), {
      run: docker().run,
      log: () => undefined,
      rollback: "previous",
    });
    expect(lines().at(-1)?.images["catalogue"]).toBe(`sha256:${"1".repeat(64)}`);
    await expect(
      composeUp(readComposeContext(root, "production"), {
        run: docker().run,
        log: () => undefined,
        rollback: "previous",
      }),
    ).rejects.toThrow(/no earlier good up/);
  });

  it("makes the migration role's password for each up, outside the secrets file, and removes the one-offs after it (round 7)", async () => {
    const root = ready();
    const docker = healthy();
    const seen: (Readonly<Record<string, string>> | undefined)[] = [];
    await composeUp(readComposeContext(root, "production"), {
      run: async (command, args, options) => {
        if (args.includes("up")) seen.push(options.env);
        return docker.run(command, args, options);
      },
      log: () => undefined,
    });
    expect(Object.keys(seen[0] ?? {})).toEqual(["STACKRA_DB_MIGRATOR_PASSWORD"]);
    expect(seen[0]?.["STACKRA_DB_MIGRATOR_PASSWORD"]).toMatch(/^[\w-]{43}$/);
    const secrets = readFileSync(join(folderOf(root, "production"), "secrets.env"), "utf8");
    expect(secrets).not.toContain("STACKRA_DB_MIGRATOR_PASSWORD");
    expect(
      docker.calls.some((call) => call.join(" ").endsWith("rm --force --stop roles migrate")),
    ).toBe(true);
  });

  it("refuses to roll an app of two members back to a record of one image", async () => {
    const root = ready();
    const folder = folderOf(root, "production");
    writeFileSync(
      join(folder, "deploys.jsonl"),
      `${JSON.stringify({ at: "2026-12-01T00:00:00.000Z", image: `sha256:${"7".repeat(64)}` })}\n${JSON.stringify({ at: "2026-12-02T00:00:00.000Z", image: `sha256:${"8".repeat(64)}` })}\n`,
    );
    await expect(
      composeUp(readComposeContext(root, "production"), {
        run: healthy().run,
        log: () => undefined,
        rollback: "previous",
      }),
    ).rejects.toThrow(/names one image, from before each member's image was recorded/);
  });
});

describe("environments stay apart (review H2)", () => {
  it("gives staging and production their own folder, project, port and secrets file", async () => {
    const root = ready();
    for (const environment of ["production", "staging"])
      await composeUp(readComposeContext(root, environment), {
        run: healthy().run,
        log: () => undefined,
      });
    const production = readFileSync(join(folderOf(root, "production"), "compose.yaml"), "utf8");
    const staging = readFileSync(join(folderOf(root, "staging"), "compose.yaml"), "utf8");
    expect(production).toContain("name: compose-proof-production");
    expect(production).toContain("127.0.0.1:18080:8080");
    expect(staging).toContain("name: compose-proof-staging");
    expect(staging).toContain("127.0.0.1:18090:8080");
    // Rewriting staging's secrets leaves production's file as it was.
    const productionSecrets = readFileSync(
      join(folderOf(root, "production"), "secrets.env"),
      "utf8",
    );
    writeComposeSecrets(readComposeContext(root, "staging"), {
      ...TEST_VALUES,
      STACKRA_AUTH_SIGNING_KEY: "another-test-key",
    });
    expect(readFileSync(join(folderOf(root, "production"), "secrets.env"), "utf8")).toBe(
      productionSecrets,
    );
  });

  it("downs only the named environment, with only its own Compose file", async () => {
    const root = ready();
    for (const environment of ["production", "staging"])
      await composeUp(readComposeContext(root, environment), {
        run: healthy().run,
        log: () => undefined,
      });
    const docker = fakeDocker();
    await composeDown(readComposeContext(root, "staging"), {
      run: docker.run,
      log: () => undefined,
      volumes: true,
    });
    expect(docker.calls).toHaveLength(1);
    const call = docker.calls[0]?.join(" ") ?? "";
    expect(call).toContain(join(folderOf(root, "staging"), "compose.yaml"));
    expect(call).not.toContain(folderOf(root, "production"));
    expect(existsSync(join(folderOf(root, "production"), "compose.yaml"))).toBe(true);
  });

  it("refuses a down whose Compose file names another environment's project", async () => {
    const root = ready();
    await composeUp(readComposeContext(root, "staging"), {
      run: healthy().run,
      log: () => undefined,
    });
    const file = join(folderOf(root, "staging"), "compose.yaml");
    writeFileSync(
      file,
      readFileSync(file, "utf8").replace("compose-proof-staging", "compose-proof-production"),
    );
    const docker = fakeDocker();
    await expect(
      composeDown(readComposeContext(root, "staging"), {
        run: docker.run,
        log: () => undefined,
        volumes: true,
      }),
    ).rejects.toThrow(/runs the project compose-proof-production, not compose-proof-staging/);
    expect(docker.calls).toEqual([]);
  });
});

describe("composeDown", () => {
  it("removes the project, and the volumes and images only when asked", async () => {
    const root = ready();
    const docker = healthy();
    await composeUp(readComposeContext(root, "production"), {
      run: docker.run,
      log: () => undefined,
    });
    const plain = fakeDocker();
    await composeDown(readComposeContext(root, "production"), {
      run: plain.run,
      log: () => undefined,
    });
    expect(plain.calls).toHaveLength(1);
    expect(plain.calls[0]).toContain("down");
    expect(plain.calls[0]).not.toContain("--volumes");
    const all = fakeDocker();
    await composeDown(readComposeContext(root, "production"), {
      run: all.run,
      log: () => undefined,
      volumes: true,
      images: true,
    });
    expect(all.calls.map((call) => call.slice(1).join(" "))).toEqual([
      expect.stringMatching(/ down --remove-orphans --volumes$/),
      "image rm stackra-compose-proof:0123456789ab",
      "image rm stackra-compose-proof-production-catalogue:0123456789ab",
      "image rm stackra-compose-proof-production-channels:0123456789ab",
      "image rm stackra-compose-proof-builder:1.58.10-linux_arm64",
    ]);
  });
});
