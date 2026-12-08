/**
 * Stackra file contract:
 * Purpose: `doctorChecks(root, workspace, options?, deps?)`, the `stackra doctor` checklist of the workspace at `root`,
 *          in order: the supported system (`platformCheck`, a warning naming WSL 2 on native Windows, kept by `quick`
 *          and `fresh`), the base checks (mise tools, pnpm install, disk, network, GitHub), then one group per need
 *          `doctorNeeds` finds (Docker, the service runtime and its ports; the `@stackra` and `@figentra` registry reads
 *          and the effective `.npmrc` mapping of each Stackra scope the workspace installs, `scopeRegistryCheck`;
 *          Pulumi; Xcode and a simulator; the agent tooling, sops, its Google login and the secrets checkout included),
 *          then the members' dev ports. `quick` keeps only what `stackra dev` needs before it starts: mise tools,
 *          Docker and the ports; `docker: false` is a dev run whose services run on local workerd
 *          (`DevServiceRuntime.Worker`, STA-3294 Q10): no Docker row, since it needs no engine, and no probe of the
 *          self-hosted runtime's shared gateway port, since there is no such runtime and each Workers service takes its
 *          own port (the first one the gateway's), so a second service starting beside a running one is not refused
 *          on the first one's port; `wrangler dev` reports its own port in use. The members' own dev ports are still
 *          probed. `fresh` is a workspace not written yet (`stackra create` checks a starter): no install
 *          and no agents:check. The engine is not a tool on PATH: `engineDoctorResults` reports the delivered copy.
 *          A tool counts as installed when `commandOnPath` finds it (no `which`, so Windows
 *          works), and every fix names generic steps, never one organisation's tools, repositories or paths. No row
 *          names the service runtime's vendor (plan item A48). A root runway that still carries the `providers.encore`
 *          block 0.34.0 removed adds the failing row `root runway current` with gen's own refusal
 *          (Runway's `ENGINE_BLOCK_REMOVED`, the text gen repeats), quick included, so `stackra dev` stops before it starts (V13); no row is
 *          added without the block, and no value of the block is read. A root runway with Worker members adds the
 *          row `Worker smoke checks` (`workerSmokeCheck`, the 0.34.0 upgrade hint), outside quick, warning only. A
 *          missing mise is a warning, never a failure (mise is optional for an app, STA-3765); a mise whose pinned
 *          tools are missing is a failure. Without mise, the node and pnpm on PATH are checked against the root
 *          package.json's `engines` and `packageManager` instead (`toolchainRows`, STA-3777): a missing or too-old
 *          node or pnpm fails with a row naming the version that is needed, and when both meet them the
 *          `mise installed` warning says so and what mise adds.
 * Boundary: runs read-only status commands (`mise ls`, `node --version` and `pnpm --version` when mise is missing,
 *           `docker info`, `gh auth status`, `pnpm view`, `pnpm config get` of the registry keys only,
 *           `xcode-select -p`, `xcrun simctl list`, `aws sts get-caller-identity`), probes
 *           hosts (`deps.probe`, `probeHosts` by default) and tries to bind ports on the wildcard and loopback
 *           addresses (`portFree`, so a listener bound only to 127.0.0.1 or ::1 counts as busy); installs and changes
 *           nothing. Secrets: forbidden: output is parsed, never printed; the registry check reads only the exit status
 *           of a version lookup and the scope check reads only `registry` and `<scope>:registry` (URLs, never an auth
 *           key), so no token is read or shown.
 * Runtime: node
 * Governing contract: ADR 0027 (CLI tools pinned in mise); ADR 0121; STA-1952 spec FR-014 to FR-019; ADR 0515;
 *                     STA-2859; plan item A48 (2026-12-04 amendment, step B); plan item V13 (owner ruling 2026-12-04);
 *                     ADR 0453 (decisions 4 and 10: a Stackra scope never resolves from npmjs; STA-2900); STA-2794 (a
 *                     loopback-only listener is busy); STA-2899 (supported systems); STA-3765 (mise optional);
 *                     STA-3777 (without mise, node and pnpm are checked against the app's versions).
 */
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { existsSync, statfsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { ENGINE_BLOCK_REMOVED, holdsEngineBlock } from "@stackra/runway";
import crossSpawn from "cross-spawn";

import { DOCTOR_HOSTS } from "#node/doctor/constants/doctor-hosts.constant";
import { awsIdentityOk } from "#node/doctor/functions/aws-identity-ok.function";
import { commandOnPath } from "#node/doctor/functions/command-on-path.function";
import { dockerState } from "#node/doctor/functions/docker-state.function";
import { doctorNeeds } from "#node/doctor/functions/doctor-needs.function";
import { googleCredentialsPath } from "#node/doctor/functions/google-credentials-path.function";
import { networkCheck } from "#node/doctor/functions/network-check.function";
import { platformCheck } from "#node/doctor/functions/platform-check.function";
import { portFree } from "#node/doctor/functions/port-free.function";
import { publishedDependency } from "#node/doctor/functions/published-dependency.function";
import { missingMiseTools } from "#node/doctor/functions/missing-mise-tools.function";
import { npmConfigValue } from "#node/doctor/functions/npm-config-value.function";
import { probeHosts } from "#node/doctor/functions/probe-hosts.function";
import { scopeRegistryCheck } from "#node/doctor/functions/scope-registry-check.function";
import { stackraScopesUsed } from "#node/doctor/functions/stackra-scopes-used.function";
import { engineDoctorResults } from "#node/engine/functions/engine-doctor-results.function";
import { simulatorAvailable } from "#node/doctor/functions/simulator-available.function";
import { toolchainRows } from "#node/doctor/functions/toolchain-rows.function";
import { workerSmokeCheck } from "#node/doctor/functions/worker-smoke-check.function";
import type { DoctorNeed } from "#node/doctor/types/doctor-need.type";
import type { DoctorResult } from "#node/doctor/types/doctor-result.type";
import type { DoctorWorkspace } from "#node/doctor/types/doctor-workspace.type";
import type { HostProbe } from "#node/doctor/types/host-probe.type";
import { registryOrigin } from "#node/functions/registry-origin.function";

/** The service runtime's own gateway port when the root runway names none (`environments.dev.infra.gateway.port`). */
const RUNTIME_GATEWAY_PORT = 4000;

/** A plain object, or an empty one: the runway is read loosely here, since `readRunway` checks it elsewhere. */
const mapping = (value: unknown): Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

/**
 * How far every per-lane port of `lane` moves, and the service runtime's gateway port before the move, from the root
 * runway's `environments.dev` (`lanes.portStep` unless `lanes.enabled` is false; `infra.gateway.port`): the same sum
 * `writeDevFacts` writes and `stackra dev` passes as `--port`, so lane 1 is probed where it will listen (M2).
 */
function lanePorts(
  runway: unknown,
  lane: number,
): { readonly shift: number; readonly gateway: number } {
  const dev = mapping(mapping(mapping(runway)["environments"])["dev"]);
  const lanes = mapping(dev["lanes"]);
  const step =
    lanes["enabled"] === false || typeof lanes["portStep"] !== "number" ? 0 : lanes["portStep"];
  const port = mapping(mapping(dev["infra"])["gateway"])["port"];
  return { shift: lane * step, gateway: typeof port === "number" ? port : RUNTIME_GATEWAY_PORT };
}

/** Below this much free disk, an install or an image pull may fail. */
const MIN_FREE_BYTES = 5 * 1024 ** 3;

const sh = (cmd: string, args: string[], cwd?: string): SpawnSyncReturns<string> =>
  spawnSync(cmd, args, { encoding: "utf8", timeout: 30_000, ...(cwd ? { cwd } : {}) });
const has = (cmd: string): boolean => commandOnPath(cmd);

/**
 * The checklist of a workspace.
 *
 * @param root - the workspace root.
 * @param workspace - the workspace as `readDoctorWorkspace` describes it.
 * @param options - `quick` keeps the checks `stackra dev` runs before it starts; `fresh` skips what needs the
 *                  workspace on disk (the install, agents:check); `lane` (0 by default) is the dev lane whose ports
 *                  are probed; `docker: false` skips the Docker engine check and the shared gateway port (a
 *                  Workers dev run has neither).
 * @param deps - `probe` replaces the network probe (`probeHosts`); `onPath` replaces the PATH lookup of mise, node and
 *               pnpm (`commandOnPath`); `versionOf` replaces running `node --version` and `pnpm --version`. All three
 *               are for tests.
 * @example
 * const results = await doctorChecks(root, readDoctorWorkspace(root));
 */
export async function doctorChecks(
  root: string,
  workspace: DoctorWorkspace,
  options: {
    readonly quick?: boolean;
    readonly fresh?: boolean;
    readonly lane?: number;
    readonly docker?: boolean;
  } = {},
  deps: {
    readonly probe?: (hosts: readonly string[]) => Promise<HostProbe[]>;
    readonly onPath?: (command: string) => boolean;
    readonly versionOf?: (tool: "node" | "pnpm") => string | undefined;
  } = {},
): Promise<DoctorResult[]> {
  const needs = doctorNeeds(workspace);
  const quick = options.quick === true;
  const out: DoctorResult[] = [];
  const add = (result: DoctorResult): void => {
    out.push(result);
  };

  add(platformCheck());

  // mise is optional for an app (the customer docs: "optional, recommended"): without it the machine's own Node and
  // pnpm run the app and `stackra dev` fetches the engine itself, so a missing mise warns and never stops
  // `stackra dev` (STA-3765: a clean machine following the docs was refused here). What does stop it is a node or
  // pnpm on PATH that is missing or older than the root package.json asks: those rows fail and name the version
  // (STA-3777). With mise on PATH, the tools its mise.toml pins must be installed (`mise tools` below).
  const onPath = deps.onPath ?? has;
  if (!onPath("mise")) {
    const versionOf =
      deps.versionOf ??
      ((tool: "node" | "pnpm"): string | undefined => {
        if (!onPath(tool)) return undefined;
        // cross-spawn, so a `pnpm.cmd` shim answers on Windows as the bare `pnpm` does elsewhere.
        const r = crossSpawn.sync(tool, ["--version"], {
          cwd: root,
          encoding: "utf8",
          timeout: 30_000,
        });
        return r.error === undefined && r.status === 0 ? String(r.stdout) : undefined;
      });
    const toolchain = toolchainRows(workspace.rootManifest, versionOf);
    const found = (name: string): string =>
      toolchain.rows.find((row) => row.name === name)?.detail ?? "";
    add({
      name: "mise installed",
      status: "warn",
      detail: toolchain.met
        ? `not on PATH; Node.js ${found("Node.js version")} and pnpm ${found("pnpm version")} meet the app's versions`
        : "not on PATH: the app's mise.toml pins are not checked",
      fix:
        "optional: mise installs every tool at the version mise.toml pins, so each machine runs the same ones; " +
        'install it (https://mise.jdx.dev), eval "$(mise activate zsh)", then mise install',
    });
    for (const row of toolchain.rows) add(row);
  } else {
    const r = sh("mise", ["ls", "--current", "--json"], root);
    let missing = ["(mise could not read mise.toml — run `mise trust`)"];
    try {
      missing = missingMiseTools(JSON.parse(r.stdout) as Parameters<typeof missingMiseTools>[0]);
    } catch {
      // unreadable output: keep the `mise trust` hint
    }
    add({
      name: "mise tools",
      status: missing.length ? "fail" : "ok",
      detail: missing.join(", ") || undefined,
      fix: "mise trust && mise install",
      run: ["mise", "install"],
    });
  }

  // The runway's removed engine block stops `stackra dev` before it starts, with Runway's own refusal text (V13):
  // the message leads with the code and ends with the fix, so the row carries no separate fix.
  if (holdsEngineBlock(workspace.runway))
    add({
      name: "root runway current",
      status: "fail",
      detail: ENGINE_BLOCK_REMOVED.message,
    });

  // A Workers dev run (`docker: false`) has no engine and no shared gateway: each service serves on its own port.
  const engine = options.docker !== false;
  if (needs.has("services") && engine) {
    const r = sh("docker", ["info", "--format", "json"]);
    const state = dockerState(r.error === undefined ? r.status : null, r.stdout ?? "");
    add({
      name: "Docker engine running",
      status: state === "running" ? "ok" : "fail",
      detail:
        state === "missing"
          ? "no docker CLI; the services' local infrastructure and Testcontainers need an engine"
          : state === "stopped"
            ? "the docker CLI is installed but no engine answers"
            : undefined,
      fix:
        state === "missing"
          ? "install OrbStack (https://orbstack.dev) or Docker Desktop (https://www.docker.com/products/docker-desktop/)"
          : "start OrbStack or Docker Desktop",
    });
  }

  // The lane's own ports: the runtime's gateway and each member's dev port, moved by lane × portStep. The runtime's
  // dashboard port is not probed: one daemon serves every lane there and may keep it bound between runs, and
  // `--browser=never` means nothing opens it.
  const { shift, gateway } = lanePorts(workspace.runway, options.lane ?? 0);
  const ports = [
    ...(needs.has("services") && engine ? [gateway + shift] : []),
    ...workspace.devPorts.map((port) => port + shift),
  ];
  const busy: number[] = [];
  for (const port of ports) if (!(await portFree(port))) busy.push(port);
  if (ports.length > 0)
    add({
      name: "dev ports free",
      status: busy.length ? "fail" : "ok",
      detail: busy.length ? `in use: ${busy.join(", ")}` : undefined,
      fix: `stop what listens there (lsof -nP -iTCP:${busy[0] ?? ports[0]} -sTCP:LISTEN)`,
    });

  if (quick) return out;

  // An upgrade hint for 0.34.0: a Worker member with no smoke check is refused at deploy, so say so here first. It
  // warns only, after the quick checks, so `stackra dev` never stops on a deploy concern.
  const workerSmoke = workerSmokeCheck(workspace.runway);
  if (workerSmoke !== undefined) add(workerSmoke);

  if (options.fresh !== true)
    add({
      name: "pnpm install done",
      status: existsSync(join(root, "node_modules/.modules.yaml")) ? "ok" : "fail",
      fix: "pnpm install",
      run: ["pnpm", "install"],
    });

  const free = (() => {
    try {
      const stats = statfsSync(root);
      return stats.bavail * stats.bsize;
    } catch {
      return undefined;
    }
  })();
  if (free !== undefined)
    add({
      name: "disk space",
      status: free >= MIN_FREE_BYTES ? "ok" : "warn",
      detail: `${(free / 1024 ** 3).toFixed(1)} GB free`,
      fix: "free at least 5 GB (installs, Docker images and the service runtime's build cache)",
    });

  // The registry is named explicitly, so the check also works before the app (and its .npmrc) exists.
  const origin = registryOrigin(root, undefined);
  const groups: readonly (DoctorNeed | "base")[] = ["base", ...needs];
  // The host the workspace's .npmrc names is probed too: an older workspace keeps npm.stackra.figentra.com (STA-2892).
  const hosts = [
    ...new Set([...groups.flatMap((group) => DOCTOR_HOSTS[group] ?? []), new URL(origin).hostname]),
  ];
  add(networkCheck(hosts, await (deps.probe ?? probeHosts)(hosts)));

  const registry = (name: string) =>
    sh("pnpm", ["view", name, "version", "--json", `--registry=${origin}`], root).status === 0;
  const stackraName = publishedDependency(workspace.manifests, "@stackra");
  if (stackraName !== undefined)
    add({
      name: "@stackra registry readable",
      status: registry(stackraName) ? "ok" : "fail",
      detail: origin,
      fix: "@stackra reads need no token: check the network row above, and that .npmrc maps `@stackra:registry` to the Stackra registry",
    });

  // The scope mapping the install itself uses (the check above names the registry, so it passes without one). An
  // unmapped Stackra scope installs from the default registry, npmjs, where anyone can publish under that name (ADR
  // 0453). A fresh workspace has no .npmrc yet: `stackra create` checks the app's own config before it installs.
  if (options.fresh !== true) {
    const config = (key: string): { ok: boolean; value: string | undefined } => {
      const r = sh("pnpm", ["config", "get", key, "--json"], root);
      return { ok: r.error === undefined && r.status === 0, value: npmConfigValue(r.stdout ?? "") };
    };
    const scopes = stackraScopesUsed(workspace.manifests);
    // The default registry is read once, and only when a scope needs it.
    const fallback = scopes.length > 0 ? config("registry") : undefined;
    for (const scope of scopes) {
      const scoped = config(`${scope}:registry`);
      add(
        scopeRegistryCheck(
          scope,
          scoped.ok && fallback?.ok === true
            ? { scoped: scoped.value, registry: fallback.value }
            : undefined,
          origin,
        ),
      );
    }
  }

  if (!has("gh"))
    add({
      name: "GitHub CLI signed in",
      status: "warn",
      detail: "gh not installed",
      fix: "mise use -g gh, then gh auth login",
    });
  else
    add({
      name: "GitHub CLI signed in",
      status: sh("gh", ["auth", "status"]).status === 0 ? "ok" : "warn",
      fix: "gh auth login",
    });

  if (needs.has("figentra")) {
    const name = publishedDependency(workspace.manifests, "@figentra");
    add({
      name: "@figentra registry readable",
      status: name !== undefined && registry(name) ? "ok" : "fail",
      detail: `@figentra packages need a read token for ${origin}`,
      fix: `add your read token for ${origin} to the user-level ~/.npmrc (pnpm ignores a token in the project's .npmrc); the token is never printed`,
    });
  }

  // The engine is Stackra's own delivered copy, never one on PATH or in mise.toml: its state, the app's pin, other
  // engines on the machine (information only) and the daemon port's holder (V6, R16, loop 1 step 8). These rows
  // replace the `encore CLI` row (quiet dev's `service runtime CLI` rename of it is not needed: nothing is on PATH).
  if (needs.has("services")) for (const row of engineDoctorResults(root)) add(row);

  if (needs.has("infra"))
    add({
      name: "pulumi CLI",
      status: has("pulumi") ? "ok" : "fail",
      detail: "the root runway deploys infrastructure",
      fix: "pin pulumi in mise.toml, then mise install",
      run: ["mise", "install"],
    });

  if (needs.has("mobile")) {
    add({
      name: "Xcode command-line tools",
      status: sh("xcode-select", ["-p"]).status === 0 ? "ok" : "fail",
      fix: "xcode-select --install",
      run: ["xcode-select", "--install"],
    });
    let simulators: Parameters<typeof simulatorAvailable>[0] = null;
    try {
      simulators = JSON.parse(
        sh("xcrun", ["simctl", "list", "devices", "--json"]).stdout ?? "",
      ) as typeof simulators;
    } catch {
      // no Xcode: no simulator
    }
    add({
      name: "iOS simulator",
      status: simulatorAvailable(simulators) ? "ok" : "fail",
      fix: "open Xcode once and add an iOS simulator runtime (Settings → Components)",
    });
  }

  if (needs.has("agents")) {
    if (!has("aws"))
      add({
        name: "aws bedrock profile",
        status: "fail",
        detail: "aws CLI not installed",
        fix: "mise install",
      });
    else {
      const r = sh("aws", [
        "sts",
        "get-caller-identity",
        "--profile",
        "bedrock",
        "--output",
        "json",
      ]);
      add({
        name: "aws bedrock profile",
        status: awsIdentityOk(r.status, r.stdout ?? "") ? "ok" : "fail",
        fix: "aws sso login --profile bedrock (profile `bedrock` must exist in ~/.aws/config)",
      });
    }
    add({
      name: "claude CLI",
      status: has("claude") ? "ok" : "fail",
      fix: "https://claude.com/claude-code (install the CLI)",
    });
    add({
      name: "opencode CLI",
      status: has("opencode") ? "ok" : "fail",
      fix: "https://opencode.ai/install (v2; not pinned by mise)",
    });
    if (options.fresh !== true)
      add({
        name: "agents:check clean",
        status: sh("pnpm", ["agents:check"], root).status === 0 ? "ok" : "fail",
        fix: "pnpm agents:sync, then commit the projection",
      });
    add({
      name: ".mcp.json present",
      status: existsSync(join(root, ".mcp.json")) ? "ok" : "warn",
      detail: "MCP servers for Claude Code",
      fix: "run pnpm agents:sync (renders it, gitignored, from the committed .mcp.yaml)",
    });
  }

  // A root script that runs `secrets-exec.mjs` decrypts the `agents` scope of a sops secrets checkout (ADR 0525).
  if (
    needs.has("agents") &&
    Object.values(workspace.scripts).some(
      (s) => typeof s === "string" && s.includes("secrets-exec"),
    )
  ) {
    // The ambient environment of the machine being checked, as sops and secrets-exec.mjs will see it.
    const env: Readonly<Record<string, string | undefined>> = process.env;
    add({
      name: "sops CLI",
      status: has("sops") ? "ok" : "fail",
      fix: "mise install",
      run: ["mise", "install"],
    });
    add({
      name: "Google login for sops",
      // Only the file's presence is checked: the credential is never read here.
      status: existsSync(googleCredentialsPath(env, homedir())) ? "ok" : "fail",
      detail: has("gcloud") ? undefined : "gcloud not installed",
      fix: "gcloud auth application-default login, as a Google account the secrets' KMS key lets decrypt the agents scope",
    });
    const secretsDir = env["STACKRA_SECRETS_DIR"] || join(homedir(), ".stackra", "secrets");
    add({
      name: "secrets checkout",
      status: existsSync(join(secretsDir, "agents")) ? "ok" : "fail",
      detail: secretsDir,
      fix: `clone the repository that holds your sops-encrypted secrets to ${secretsDir}, or set STACKRA_SECRETS_DIR to where it is`,
    });
  }
  return out;
}
