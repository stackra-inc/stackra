#!/usr/bin/env node
/**
 * Stackra file contract:
 * Purpose: `node tools/scripts/consumer-smoke.mjs` (STA-2874), core's clean-consumer smoke, run after a release is on
 *          the registry. It does what a new user does on a clean machine, from the registry alone, at the release's
 *          own version: the documented `npx -y --@stackra:registry=<registry> @stackra/cli@<version> create demo
 *          --yes` (fetch the starter, write, install, gen, type-check, test, first commit). Before that it checks that
 *          the registry serves `@stackra/cli` and `@stackra/starter` at that version (create would otherwise fall back
 *          to `latest`'s starter and prove nothing), and that the machine has Node, npx, pnpm, git and a running
 *          Docker. It puts no engine on PATH: from 0.34.0 the engine is never a tool on PATH or in mise.toml, the CLI
 *          delivers its own pinned copy into the per-user cache (amendment 2026-12-04, loop 1 ruling 6: V6, R16), so a
 *          new HOME starts with an empty cache and that delivery is part of what the smoke proves. After it, the app
 *          must be pinned to the release, installed and committed.
 * Boundary: reads RUNWAY_REGISTRY (the registry URL, ending in /), RUNWAY_RELEASE (a file of `<name> TAB <version>`
 *           lines) and HOME, which must be new and empty; works only under `$HOME/consumer`. Runs `create` with a PATH
 *           of the tool folders alone, HOME, LANG and a git identity: no npm or pnpm setting, CI variable, core
 *           checkout or engine on the caller's PATH reaches it, so it behaves as on a new machine. The release
 *           workflow does not run it yet:
 *           runway-npm.yml moves `latest` after its own install smoke (STA-2938), and this smoke runs code it
 *           downloads, so it belongs in a job that holds no environment, OIDC permission, secret or App token; that
 *           job is a follow-up. Until then a person runs it after a release, on a machine with no release credential
 *           (the release runbook). Reads no secret. Exit 0 the app was made; 1 a check or a step failed (named); 2 a
 *           usage error.
 * Runtime: node (built-ins only)
 * Governing contract: ADR 0515 (decisions 3, 4 and 8: the starter, the pin, the steps); ADR 0453 (the registry);
 *                     STA-2874; amendment 2026-12-04 loop 1 ruling 6 (the delivered engine); the customer guide
 *                     /customers/install (Requirements).
 */
import { spawn, spawnSync } from "node:child_process";
import { accessSync, constants, existsSync, mkdirSync, readFileSync } from "node:fs";
import { delimiter, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

/** The packages a new user's first command reaches by name. */
export const CLI = "@stackra/cli";
export const STARTER = "@stackra/starter";

/** The app's folder name under `$HOME/consumer`. */
export const APP = "demo";

/**
 * The release's version of `@stackra/cli` and `@stackra/starter`, which the fixed group keeps equal.
 * @param {string} text - the RUNWAY_RELEASE file: `<name> TAB <version>` lines.
 * @returns {string} the version.
 * @throws {Error} when either package is missing or their versions differ.
 */
export function releaseVersion(text) {
  const versions = new Map(
    text
      .split("\n")
      .filter((line) => line.trim() !== "")
      .map((line) => line.split("\t")),
  );
  for (const name of [CLI, STARTER])
    if (!versions.get(name))
      throw new Error(
        `the release has no ${name}; stackra create needs the CLI and the starter of one version`,
      );
  if (versions.get(CLI) !== versions.get(STARTER))
    throw new Error(
      `the release has ${CLI}@${versions.get(CLI)} and ${STARTER}@${versions.get(STARTER)}; the fixed group keeps them equal`,
    );
  return String(versions.get(CLI));
}

/**
 * The versions the `stackra` catalog of a pnpm-workspace.yaml pins, one per entry (`catalogs.stackra` only).
 * @param {string} yaml - the text of the app's pnpm-workspace.yaml.
 * @returns {string[]} the pinned versions, in file order.
 */
export function catalogPins(yaml) {
  const pins = [];
  let inCatalogs = false;
  let inStackra = false;
  for (const line of yaml.split("\n")) {
    if (line.trim() === "" || line.trimStart().startsWith("#")) continue;
    const indent = line.length - line.trimStart().length;
    if (indent === 0) {
      inCatalogs = /^catalogs:\s*$/.test(line);
      inStackra = false;
    } else if (inCatalogs && indent === 2) inStackra = /^ {2}stackra:\s*$/.test(line);
    else if (inStackra) {
      const match = /^\s+["']?@stackra\/[^:"']+["']?:\s*["']?([^"'\s#]+)/.exec(line);
      if (match) pins.push(match[1]);
    }
  }
  return pins;
}

/**
 * The first executable called `name` on `path`, or undefined.
 * @param {string} name - the command.
 * @param {string} path - a PATH value.
 * @returns {string | undefined} its absolute path.
 */
export function which(name, path) {
  for (const dir of path.split(delimiter)) {
    if (dir === "") continue;
    const candidate = join(dir, name);
    try {
      accessSync(candidate, constants.X_OK);
      return candidate;
    } catch {
      // not here
    }
  }
  return undefined;
}

/**
 * The registry's version document of name@version, or a named failure.
 * @param {string} registry - the registry URL, ending in /.
 * @param {string} name - the package.
 * @param {string} version - the version.
 * @returns {Promise<Record<string, unknown>>} the document.
 */
async function versionDocument(registry, name, version) {
  let response;
  try {
    response = await fetch(`${registry}${name.replace("/", "%2f")}/${version}`);
  } catch (error) {
    throw new Error(`the registry did not answer for ${name}@${version}: ${String(error)}`, {
      cause: error,
    });
  }
  if (response.status === 404)
    throw new Error(
      `the registry does not serve ${name}@${version}${name === STARTER ? "; stackra create would fall back to latest's starter and prove nothing" : ""}`,
    );
  if (!response.ok)
    throw new Error(`the registry answered HTTP ${response.status} for ${name}@${version}`);
  return await response.json();
}

/**
 * Runs a command with output streamed to ours; resolves with its exit status.
 * @param {string} command - the executable.
 * @param {readonly string[]} args - its arguments.
 * @param {{ cwd: string, env: Record<string, string> }} options - where and with what.
 * @returns {Promise<number>} the status (1 when it could not start or was killed).
 */
function run(command, args, options) {
  return new Promise((done) => {
    const child = spawn(command, args, { ...options, stdio: ["ignore", "inherit", "inherit"] });
    child.on("error", () => done(1));
    child.on("close", (status) => done(status ?? 1));
  });
}

/**
 * The smoke.
 * @param {Record<string, string | undefined>} env - the environment (process.env).
 * @param {(line: string) => void} log - writes one line.
 * @returns {Promise<number>} the exit status.
 */
export async function main(env, log) {
  const registry = env["RUNWAY_REGISTRY"] ?? "";
  const releaseFile = env["RUNWAY_RELEASE"] ?? "";
  const home = env["HOME"] ?? "";
  const path = env["PATH"] ?? "";
  if (!/^https?:\/\/\S+\/$/.test(registry) || releaseFile === "" || home === "") {
    log(
      "consumer-smoke: set RUNWAY_REGISTRY (a URL ending in /), RUNWAY_RELEASE (a release file) and HOME",
    );
    return 2;
  }
  const fail = (message) => {
    log(`consumer-smoke: ${message}`);
    return 1;
  };
  try {
    const version = releaseVersion(readFileSync(releaseFile, "utf8"));
    await versionDocument(registry, CLI, version);
    await versionDocument(registry, STARTER, version);
    log(`consumer-smoke: ${CLI}@${version} and ${STARTER}@${version} are on ${registry}`);
    if (existsSync(join(home, ".npmrc")))
      return fail(`${home}/.npmrc exists; a clean consumer has no npm settings`);

    const tools = {};
    for (const name of ["node", "npx", "pnpm", "git", "docker"]) {
      const found = which(name, path);
      if (!found)
        return fail(`${name} is not on PATH; a new user's machine needs it (customer guide)`);
      tools[name] = found;
    }
    const docker = spawnSync(tools.docker, ["info"], {
      stdio: "ignore",
      env: { PATH: path, HOME: home },
    });
    if (docker.status !== 0)
      return fail("Docker is not running; the app's local Postgres runs in it");

    // The tool folders and the system's only: an engine on the caller's PATH must not stand in for the copy the CLI
    // delivers into the new HOME's cache (0.34.0, ruling 6).
    const cleanPath = [
      ...new Set([...Object.values(tools).map((file) => dirname(file)), "/usr/bin", "/bin"]),
    ].join(delimiter);
    const work = join(home, "consumer");
    mkdirSync(work, { recursive: true });
    const args = [
      "-y",
      `--@stackra:registry=${registry}`,
      `${CLI}@${version}`,
      "create",
      APP,
      "--yes",
    ];
    log(`consumer-smoke: npx ${args.join(" ")}  (in ${work})`);
    const status = await run(tools.npx, args, {
      cwd: work,
      env: {
        PATH: cleanPath,
        HOME: home,
        LANG: "C.UTF-8",
        GIT_AUTHOR_NAME: "consumer-smoke",
        GIT_AUTHOR_EMAIL: "consumer-smoke@example.invalid",
        GIT_COMMITTER_NAME: "consumer-smoke",
        GIT_COMMITTER_EMAIL: "consumer-smoke@example.invalid",
      },
    });
    if (status !== 0)
      return fail(`stackra create exited ${status} (the step above names what failed)`);

    const app = join(work, APP);
    const workspace = existsSync(join(app, "pnpm-workspace.yaml"))
      ? readFileSync(join(app, "pnpm-workspace.yaml"), "utf8")
      : "";
    const pins = catalogPins(workspace);
    if (pins.length === 0 || pins.some((pin) => pin !== version))
      return fail(
        `the app's catalog pins @stackra to ${[...new Set(pins)].join(", ") || "nothing"}, not ${version}`,
      );
    const installed = join(app, "node_modules", "@stackra", "cli", "package.json");
    const installedVersion = existsSync(installed)
      ? JSON.parse(readFileSync(installed, "utf8")).version
      : undefined;
    if (installedVersion !== version)
      return fail(`the app installed ${CLI}@${installedVersion ?? "nothing"}, not ${version}`);
    const head = spawnSync(tools.git, ["-C", app, "rev-parse", "--verify", "HEAD"], {
      stdio: "ignore",
    });
    if (head.status !== 0) return fail("the app has no first commit");
    log(
      `consumer-smoke: passed; ${app} is pinned to ${version}, installed, generated, checked and committed`,
    );
    return 0;
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href)
  process.exitCode = await main(process.env, (line) => console.log(line));
