/**
 * Stackra file contract:
 * Purpose: unit tests of `ComposeProviderDriver` (STA-3273, plan A16 and A17): the plan lists the `stackra runway
 *          compose` steps (export, build, up) for the environment; plan, apply and rollback refuse a target with a
 *          region or a dedicated deployment, and a target of any kind but `services`; apply refuses another checkout
 *          and a provider with no exporter before anything is built, stops at an export refusal, and otherwise exports
 *          the `services/` members, builds, then ups with the commit and the record's time, answering a record whose
 *          reference is that time; `current` reads the commit of the last good up (null with no record, or a bare up's
 *          record) and names the record file when its last line is not JSON; rollback ups the record's time again
 *          with its commit; verify is down when the environment runs another commit, and otherwise asks
 *          the probe owner's published port, over a real HTTP server, for `/healthz` and `/readyz`: up when both
 *          answer as gen's probe routes do, down on a 503 readyz. Under `promote` on a host that runs production
 *          only (staging on another host): with no staging record the promotion refuses and asks for the commit,
 *          with `--sha` it exports, builds, ups and verifies, and an older staging record of this host is refused
 *          at the checkout, never shipped. On a host the runway names (`targets.compose.hosts`, over SSH): the plan is
 *          the same and a broken host entry is refused; apply exports here, then takes the host's lock, reads its
 *          records, sends the build, builds as the SSH user, ups with the host's secrets check and sends the records
 *          back; `current` reads the host's history; verify asks the probe routes through a tunnel to the published
 *          port, and is down when the host runs another commit or the tunnel does not open; rollback runs with the
 *          lock held and the host's last build facts.
 * Boundary: test only; temporary repositories in the Compose proof's shape; `git` is a fake runner, the build and
 *           the up are fakes, the SSH connection is a recording fake, and the probe routes are a real server on
 *           127.0.0.1. No Docker and no host is reached.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0352 (decision 3); ADR 0179 (amendment of 2026-12-06);
 *                     STA-3273.
 */
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { HealthStatus } from "@stackra/contracts";
import { afterEach, describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { composeHostFoldersOf } from "#core/functions/compose-host-folders-of.function";
import { promote } from "#core/functions/promote.function";
import type { DeployTarget } from "#core/types/deploy-target.type";
import type { RootRunway } from "#core/types/root-runway.type";
import { ComposeProviderDriver } from "#node/drivers/compose-provider.driver";
import {
  composeRepository,
  fakeDocker,
} from "#node/functions/__tests__/fixtures/compose-repository.fixture";
import { HEALTHY, probeServer } from "#node/functions/__tests__/fixtures/probe-server.fixture";
import type { openComposeHost } from "#node/functions/open-compose-host.function";
import { readComposeContext } from "#node/functions/read-compose-context.function";
import type { ComposeContext } from "#node/types/compose-context.type";
import type { ComposeExporter } from "#node/types/compose-exporter.type";
import type { ComposeHostConnection } from "#node/types/compose-host-connection.type";

const SHA = "a".repeat(40);

const OTHER = "b".repeat(40);

/** The services target of production, as `deployTargets` gives it for a compose environment. */
const PRODUCTION: DeployTarget = {
  id: "production/services",
  environment: "production",
  kind: "services",
  destination: "compose",
  settings: {},
  scope: {},
};

/** The servers a case started, closed after it. */
const servers: { close: () => Promise<void> }[] = [];

afterEach(async () => {
  for (const server of servers.splice(0)) await server.close();
});

/** A repository with a built image, whose two members have a package.json. */
function repository(): string {
  const root = composeRepository({ image: true });
  for (const member of ["catalogue", "channels"])
    writeFileSync(join(root, "services", member, "package.json"), `{"name":"@acme/${member}"}\n`);
  return root;
}

/** Appends one line to the environment's deploy record. */
function record(root: string, line: Record<string, unknown>, environment = "production"): void {
  const folder = join(root, ".stackra/deploy/compose", environment);
  mkdirSync(folder, { recursive: true });
  appendFileSync(join(folder, "deploys.jsonl"), `${JSON.stringify(line)}\n`);
}

/** A driver over `root` whose `git rev-parse HEAD` answers `head`, with recording fakes for the export, build and up. */
function driver(root: string, head = SHA) {
  const steps: string[] = [];
  const ups: Parameters<ComposeProviderDriver["steps"]["up"]>[1][] = [];
  const exporter: ComposeExporter = (repositoryRoot, members) => {
    steps.push(
      `export ${repositoryRoot === root ? "<root>" : repositoryRoot} ${members.join(",")}`,
    );
    return { folder: ".stackra/build/app", errors: [] };
  };
  const git = fakeDocker([[/^rev-parse HEAD$/, head]]);
  const compose = Object.assign(new ComposeProviderDriver(), {
    root,
    exportBuildFolder: exporter,
    run: git.run,
    now: () => new Date("2026-12-06T06:00:00.000Z"),
    steps: {
      build: async (context: ComposeContext) => {
        steps.push(`build ${context.environment}`);
        return {} as never;
      },
      up: async (context: ComposeContext, options: (typeof ups)[number]) => {
        steps.push(`up ${context.environment}`);
        ups.push(options);
        return "";
      },
    },
  });
  return { compose, steps, ups, git };
}

describe("ComposeProviderDriver plan and shape", () => {
  it("serves compose and plans the stackra runway compose steps for the environment", () => {
    const { compose } = driver(repository());
    expect(compose.destination).toBe("compose");
    expect(
      compose.plan(PRODUCTION, SHA).map((step) => [step.command, ...step.args].join(" ")),
    ).toEqual([
      "git rev-parse HEAD",
      "stackra runway compose export --env production",
      "stackra runway compose build --env production",
      "stackra runway compose up --env production",
    ]);
  });

  it("refuses a target with a region or a dedicated deployment in plan, apply and rollback", async () => {
    const { compose, steps } = driver(repository());
    const regional = {
      ...PRODUCTION,
      id: "production/services/eu",
      region: { key: "eu" },
    } as unknown as DeployTarget;
    const dedicated = {
      ...PRODUCTION,
      id: "production/services/dedicated:firm",
      dedicated: { key: "firm", scope: "firm" },
    } as unknown as DeployTarget;
    expect(() => compose.plan(regional, SHA)).toThrow(/takes no region/);
    expect(() => compose.plan(dedicated, SHA)).toThrow(/has no dedicated deployments/);
    await expect(compose.apply(regional, SHA)).rejects.toThrow(RunwayUnresolvedError);
    await expect(
      compose.rollback(dedicated, { target: dedicated.id, sha: SHA, reference: "x" }),
    ).rejects.toThrow(RunwayUnresolvedError);
    expect(steps).toEqual([]);
  });

  it("refuses a target of any kind but services, so a web: compose never re-ships the services", async () => {
    const { compose, steps } = driver(repository());
    const web = { ...PRODUCTION, id: "production/web", kind: "web" } as DeployTarget;
    expect(() => compose.plan(web, SHA)).toThrow(
      "production/web: compose ships only services; set environments.production.destinations.web",
    );
    await expect(compose.apply(web, SHA)).rejects.toThrow(RunwayUnresolvedError);
    await expect(
      compose.rollback(web, { target: web.id, sha: SHA, reference: "x" }),
    ).rejects.toThrow(RunwayUnresolvedError);
    expect(steps).toEqual([]);
  });
});

describe("ComposeProviderDriver apply", () => {
  it("exports the services members, builds, then ups with the commit, and records the up's time", async () => {
    const root = repository();
    const { compose, steps, ups } = driver(root);
    expect(await compose.apply(PRODUCTION, SHA)).toEqual({
      target: "production/services",
      sha: SHA,
      reference: "2026-12-06T06:00:00.000Z",
    });
    expect(steps).toEqual([
      "export <root> services/catalogue,services/channels",
      "build production",
      "up production",
    ]);
    expect(ups[0]?.sha).toBe(SHA);
    expect(ups[0]?.now?.().toISOString()).toBe("2026-12-06T06:00:00.000Z");
    expect(ups[0]?.rollback).toBeUndefined();
  });

  it("refuses another checkout, and a provider with no exporter, before anything is built", async () => {
    const other = driver(repository(), OTHER);
    await expect(other.compose.apply(PRODUCTION, SHA)).rejects.toThrow(
      `check out ${SHA} (now ${OTHER})`,
    );
    expect(other.steps).toEqual([]);

    const bare = driver(repository());
    (bare.compose as ComposeProviderDriver).exportBuildFolder = undefined;
    await expect(bare.compose.apply(PRODUCTION, SHA)).rejects.toThrow(/no build-folder exporter/);
    expect(bare.steps).toEqual([]);
  });

  it("stops at a refused export, naming the code, and builds nothing", async () => {
    const { compose, steps } = driver(repository());
    compose.exportBuildFolder = () => ({
      folder: ".stackra/build/app",
      errors: [{ code: "build_lockfile_drift", message: "run pnpm install first" }],
    });
    await expect(compose.apply(PRODUCTION, SHA)).rejects.toThrow(
      "build_lockfile_drift: run pnpm install first",
    );
    expect(steps).toEqual([]);
  });
});

describe("ComposeProviderDriver current and rollback", () => {
  it("reads the commit of the last good up, null with no record or a bare up's record", async () => {
    const root = repository();
    const { compose } = driver(root);
    expect(await compose.current(PRODUCTION)).toBeNull();
    record(root, { at: "2026-12-06T04:00:00.000Z", sha: OTHER });
    record(root, { at: "2026-12-06T05:00:00.000Z", sha: SHA });
    expect(await compose.current(PRODUCTION)).toBe(SHA);
    // staging keeps its own record.
    expect(await compose.current({ ...PRODUCTION, environment: "staging" })).toBeNull();
    record(root, { at: "2026-12-06T05:30:00.000Z" });
    expect(await compose.current(PRODUCTION)).toBeNull();
  });

  it("names the record file when its last line is not JSON, instead of a bare SyntaxError", async () => {
    const root = repository();
    const { compose } = driver(root);
    record(root, { at: "2026-12-06T05:00:00.000Z", sha: SHA });
    appendFileSync(join(root, ".stackra/deploy/compose/production/deploys.jsonl"), "{cut\n");
    await expect(compose.current(PRODUCTION)).rejects.toThrow(RunwayUnresolvedError);
    await expect(compose.current(PRODUCTION)).rejects.toThrow(
      /deploys\.jsonl: the last line is not JSON/,
    );
  });

  it("rolls back by upping the record's time again, with its commit", async () => {
    const { compose, steps, ups } = driver(repository());
    const back = await compose.rollback(PRODUCTION, {
      target: PRODUCTION.id,
      sha: OTHER,
      reference: "2026-12-06T04:00:00.000Z",
    });
    expect(back).toEqual({
      target: PRODUCTION.id,
      sha: OTHER,
      reference: "2026-12-06T06:00:00.000Z",
    });
    expect(steps).toEqual(["up production"]);
    expect(ups[0]).toMatchObject({ rollback: "2026-12-06T04:00:00.000Z", sha: OTHER });
  });
});

/** A repository whose production publishes on a started probe server's port, and has shipped `SHA`. */
async function serving(answers?: Parameters<typeof probeServer>[0]) {
  const server = await probeServer(answers);
  servers.push(server);
  const root = repository();
  const runway = join(root, "runway.yaml");
  writeFileSync(
    runway,
    readFileSync(runway, "utf8").replace("port: 18080", `port: ${server.port}`),
  );
  record(root, { at: "2026-12-06T06:00:00.000Z", sha: SHA });
  return { root, server };
}

describe("ComposeProviderDriver verify (plan A17: the probe routes served end to end)", () => {
  it("is up when the probe owner's published port serves /healthz and /readyz as gen's routes do", async () => {
    const { root, server } = await serving();
    const { compose } = driver(root);
    expect(
      await compose.verify(PRODUCTION, { target: PRODUCTION.id, sha: SHA, reference: "" }),
    ).toEqual({ status: HealthStatus.Up });
    expect(server.requests).toEqual(["GET /healthz", "GET /readyz"]);
  });

  it("is down on a 503 readyz, and when the environment runs another commit", async () => {
    const { root, server } = await serving({
      ...HEALTHY,
      "/readyz": { status: 503, body: JSON.stringify({ status: "not ready" }) },
    });
    const { compose } = driver(root);
    const down = await compose.verify(PRODUCTION, {
      target: PRODUCTION.id,
      sha: SHA,
      reference: "",
    });
    expect(down).toEqual({
      status: HealthStatus.Down,
      detail: `${server.origin}/readyz answered 503`,
    });
    const stale = await compose.verify(PRODUCTION, {
      target: PRODUCTION.id,
      sha: OTHER,
      reference: "",
    });
    expect(stale).toEqual({
      status: HealthStatus.Down,
      detail: `production runs ${SHA} on this host, not ${OTHER}`,
    });
  });
});

/** Staging and production both send their services to compose; production deploys on promotion. */
const PROMOTING = {
  environments: {
    staging: { destinations: { services: "compose" } },
    production: { destinations: { services: "compose" }, deploy: { on: "promote" } },
  },
} as unknown as RootRunway;

describe("ComposeProviderDriver under promote (staging and production on different hosts)", () => {
  it("refuses with no staging record on this host, and ships the commit --sha names", async () => {
    // This host runs production only. The fake up records nothing, so the production line
    // `serving` wrote stands in for the up's own.
    const { root } = await serving();
    const { compose, steps } = driver(root);
    await expect(promote(PROMOTING, "staging", "production", [compose])).rejects.toThrow(
      "staging runs no release to promote; name the commit",
    );
    expect(steps).toEqual([]);

    const [result] = await promote(PROMOTING, "staging", "production", [compose], SHA);
    expect(result).toEqual({
      record: { target: "production/services", sha: SHA, reference: "2026-12-06T06:00:00.000Z" },
      report: { status: HealthStatus.Up },
    });
    expect(steps).toEqual([
      "export <root> services/catalogue,services/channels",
      "build production",
      "up production",
    ]);
  });

  it("reads this host's own staging record, so an older one is refused at the checkout, never shipped", async () => {
    const root = repository();
    record(root, { at: "2026-12-01T00:00:00.000Z", sha: OTHER }, "staging");
    const { compose, steps } = driver(root, SHA);
    await expect(promote(PROMOTING, "staging", "production", [compose])).rejects.toThrow(
      `check out ${OTHER} (now ${SHA})`,
    );
    expect(steps).toEqual([]);
  });
});

/** A made-up ed25519 public key; never a real host's. */
const HOST_KEY = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIFakeHostKeyForTestsOnly0000000000000000000";

/** Production's services target, with its host in the root's `targets.compose.hosts`. */
const HOSTED: DeployTarget = {
  ...PRODUCTION,
  settings: {
    hosts: { production: { address: "203.0.113.10", user: "deploy", hostKey: HOST_KEY } },
  },
};

/**
 * An opener whose connection records each call in `calls`; its `run` is a fake runner, its records read `deploys` (the
 * host's `deploys.jsonl`, or none), and its tunnel forwards every port to `forward` (or fails when it is undefined).
 */
function hostOpener(options: { deploys?: string; forward?: number } = {}) {
  const calls: string[] = [];
  const tunnels: (readonly number[])[] = [];
  const docker = fakeDocker();
  const open: typeof openComposeHost = (host, local) => {
    calls.push(`open ${host.address} ${local.project}`);
    const connection: ComposeHostConnection = {
      destination: `${host.user}@${host.address}`,
      folders: composeHostFoldersOf(host, local.project),
      run: docker.run,
      lock: async (holder) => {
        calls.push(`lock ${holder}`);
      },
      unlock: async () => {
        calls.push("unlock");
      },
      pullRecords: async (pull) => {
        calls.push(`pull facts=${String(pull?.facts === true)}`);
      },
      readDeploys: async () => {
        calls.push("read deploys");
        return options.deploys;
      },
      pushBuild: async () => {
        calls.push("push build");
      },
      pushCompose: async () => {
        calls.push("push compose");
      },
      user: async () => {
        calls.push("user");
        return "1000:1000";
      },
      checkSecrets: async (context) => {
        calls.push("check secrets");
        return join(context.deployDir, "secrets.env");
      },
      writeSecrets: async () => {
        calls.push("write secrets");
      },
      tunnel: async (ports) => {
        tunnels.push(ports);
        if (options.forward === undefined) throw new Error("bind: address already in use");
        const forward = options.forward;
        return {
          ports: new Map(ports.map((port) => [port, forward] as const)),
          close: () => undefined,
        };
      },
      close: () => {
        calls.push("close");
      },
    };
    return connection;
  };
  return { open, calls, tunnels, docker };
}

describe("ComposeProviderDriver on a host over SSH (targets.compose.hosts)", () => {
  it("plans the same steps for a host target, and refuses a broken host entry", () => {
    const { compose } = driver(repository());
    expect(compose.plan(HOSTED, SHA).map((step) => step.args.join(" "))).toEqual(
      compose.plan(PRODUCTION, SHA).map((step) => step.args.join(" ")),
    );
    expect(() =>
      compose.plan(
        {
          ...PRODUCTION,
          settings: { hosts: { production: { address: "-oProxyCommand=x", user: "deploy" } } },
        },
        SHA,
      ),
    ).toThrow(RunwayInvalidError);
  });

  it("exports here, then builds and ups on the host with its lock held, its records read and sent back", async () => {
    const { compose, steps, ups } = driver(repository());
    const host = hostOpener();
    const builds: unknown[] = [];
    Object.assign(compose, {
      openHost: host.open,
      steps: {
        build: async (context: ComposeContext, options: { run: unknown; user?: string }) => {
          steps.push(`build ${context.environment}`);
          builds.push(options);
          return {} as never;
        },
        up: compose.steps.up,
      },
    });
    const shipped = await compose.apply(HOSTED, SHA);
    expect(shipped).toEqual({
      target: "production/services",
      sha: SHA,
      reference: "2026-12-06T06:00:00.000Z",
    });
    expect(steps).toEqual([
      "export <root> services/catalogue,services/channels",
      "build production",
      "up production",
    ]);
    expect(host.calls).toEqual([
      "open 203.0.113.10 compose-proof",
      `lock deploy of ${SHA} at 2026-12-06T06:00:00.000Z`,
      "pull facts=false",
      "push build",
      "user",
      "push compose",
      "unlock",
      "close",
    ]);
    // The host's runner and the SSH user go to the build; the up gets the runner and the host's secrets check.
    expect(builds[0]).toMatchObject({ run: host.docker.run, user: "1000:1000" });
    expect(ups[0]).toMatchObject({ run: host.docker.run, sha: SHA });
    const context = readComposeContext(compose.root, "production");
    await expect(ups[0]?.checkSecrets?.(context)).resolves.toBe(
      join(context.deployDir, "secrets.env"),
    );
    expect(host.calls.at(-1)).toBe("check secrets");
  });

  it("reads the current commit from the host's deploy history", async () => {
    const root = repository();
    const lines = `${JSON.stringify({ sha: OTHER })}\n${JSON.stringify({ sha: SHA })}\n`;
    const { compose } = driver(root);
    compose.openHost = hostOpener({ deploys: lines }).open;
    await expect(compose.current(HOSTED)).resolves.toBe(SHA);
    compose.openHost = hostOpener().open;
    await expect(compose.current(HOSTED)).resolves.toBeNull();
    compose.openHost = hostOpener({ deploys: "{cut" }).open;
    await expect(compose.current(HOSTED)).rejects.toThrow(
      "deploy@203.0.113.10:/srv/stackra/compose-proof/production/compose/deploys.jsonl: the last line is not JSON",
    );
  });

  it("verifies on the host through a tunnel to the port it publishes, and is down without one", async () => {
    const server = await probeServer();
    servers.push(server);
    const { compose } = driver(repository());
    const host = hostOpener({ deploys: `${JSON.stringify({ sha: SHA })}\n`, forward: server.port });
    compose.openHost = host.open;
    expect(await compose.verify(HOSTED, { target: HOSTED.id, sha: SHA, reference: "" })).toEqual({
      status: HealthStatus.Up,
    });
    expect(host.tunnels).toEqual([[18_080]]);
    expect(server.requests).toEqual(["GET /healthz", "GET /readyz"]);
    expect(host.calls).toEqual([
      "open 203.0.113.10 compose-proof",
      "read deploys",
      "pull facts=true",
      "close",
    ]);

    expect(await compose.verify(HOSTED, { target: HOSTED.id, sha: OTHER, reference: "" })).toEqual({
      status: HealthStatus.Down,
      detail: `production runs ${SHA} on deploy@203.0.113.10, not ${OTHER}`,
    });
    compose.openHost = hostOpener({ deploys: `${JSON.stringify({ sha: SHA })}\n` }).open;
    expect(await compose.verify(HOSTED, { target: HOSTED.id, sha: SHA, reference: "" })).toEqual({
      status: HealthStatus.Down,
      detail:
        "the probe routes on deploy@203.0.113.10 could not be reached: bind: address already in use",
    });
  });

  it("rolls back on the host with its lock held and its last build's facts", async () => {
    const { compose, ups } = driver(repository());
    const host = hostOpener();
    compose.openHost = host.open;
    const rolled = await compose.rollback(HOSTED, {
      target: HOSTED.id,
      sha: OTHER,
      reference: "2026-12-06T04:00:00.000Z",
    });
    expect(rolled).toEqual({
      target: HOSTED.id,
      sha: OTHER,
      reference: "2026-12-06T06:00:00.000Z",
    });
    expect(ups[0]).toMatchObject({
      rollback: "2026-12-06T04:00:00.000Z",
      sha: OTHER,
      run: host.docker.run,
    });
    expect(host.calls).toEqual([
      "open 203.0.113.10 compose-proof",
      `lock rollback to ${OTHER} at 2026-12-06T06:00:00.000Z`,
      "pull facts=true",
      "push compose",
      "unlock",
      "close",
    ]);
  });
});
