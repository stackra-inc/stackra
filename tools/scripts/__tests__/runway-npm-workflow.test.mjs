/**
 * Stackra file contract:
 * Purpose: hold `.github/workflows/runway-npm.yml`'s publish script to the all-or-nothing `latest` rule (STA-2938):
 *          0.33.1 stopped part way and left `latest` of @stackra/app pinning csp, identity and settings at a version
 *          that was never published. The script refuses before publishing when a public package depends on a private
 *          workspace package, publishes under `staged`, and moves `latest` only after the registry holds every public
 *          package and every workspace dependency they pin and the install smoke passes at the release version; it
 *          never moves `latest` backwards, and a re-run finishes a stopped release: it publishes what is missing and
 *          tags (one git-tag event each) every version the stopped run published but never pushed a tag for.
 *          With `tag-mode: release` (STA-2662) the run emits one `v<version>` git-tag event for the whole fixed group
 *          instead, and lists every package it published or tagged for the SBOM job.
 * Boundary: extracts the Registry step's `registry-publish.sh` and runs it with bash in a temp folder against an
 *           in-process fake registry over loopback HTTP, with `pnpm` and `git` stubbed on PATH (the `git` stub keeps
 *           the checkout's tags in a file: the tags of origin a fresh checkout fetches); real curl and jq. No network
 *           beyond 127.0.0.1, never writes this checkout.
 * Runtime: node
 * Governing contract: ADR 0453 (decisions 6, 7); ADR 0177 (PK5, the fixed version group); ADR 0022 (tests live in
 *                     tests folders); STA-2938; STA-2662.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const WORKFLOW_FILE = fileURLToPath(
  new URL("../../../.github/workflows/runway-npm.yml", import.meta.url),
);
const WORKFLOW = readFileSync(WORKFLOW_FILE, "utf8");
const RELEASE = readFileSync(
  fileURLToPath(new URL("../../../.github/workflows/release.yml", import.meta.url)),
  "utf8",
);
const root = mkdtempSync(join(tmpdir(), "runway-npm-workflow-"));
after(() => rmSync(root, { recursive: true, force: true }));

/** The `registry-publish.sh` the Registry step writes, dedented as the shell receives it. */
function publishScript() {
  const lines = WORKFLOW.split("\n");
  const start = lines.findIndex((line) =>
    line.includes(`> "$RUNNER_TEMP/registry-publish.sh" <<'SH'`),
  );
  assert.ok(start >= 0, "the Registry step writes registry-publish.sh");
  const indent = lines[start].length - lines[start].trimStart().length;
  const body = [];
  for (const line of lines.slice(start + 1)) {
    if (line.trim() === "SH") break;
    body.push(line.slice(indent));
  }
  return body.join("\n");
}

// ---------------------------------------------------------------------------------------------------------------
// The fake registry: versions, dist-tags, the OIDC exchange and dist-tag writes, as workers/registry answers them.
// ---------------------------------------------------------------------------------------------------------------

/** name -> { versions: { [version]: manifest }, tags: { [tag]: version } } */
let packages = new Map();
/** Package names whose next publish answers 500 (the 0.33.1 "publish request failed"). */
let failPublish = new Set();
/**
 * Package names whose exchange the registry refuses: `403` answers as exchange-token.ts does for a workflow that is
 * not the scope's trusted publisher, `empty` answers 201 with no token (A9: the template's starter job warned and
 * exited 0 on a refusal).
 */
let refuseExchange = new Map();
let server;
let base;

function json(res, status, body) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

before(async () => {
  server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const path = decodeURIComponent(url.pathname);
    const body = await readBody(req);
    if (path === "/idtoken") return json(res, 200, { value: "id-token" });
    let match = /^\/-\/npm\/v1\/oidc\/token\/exchange\/package\/(.+)$/.exec(path);
    if (match && req.method === "POST") {
      const refusal = refuseExchange.get(match[1]);
      if (refusal === "403")
        return json(res, 403, { error: "this workflow is not the trusted publisher of @stackra" });
      if (refusal === "empty") return json(res, 201, {});
      return json(res, 201, { token: `token:${match[1]}` });
    }
    match = /^\/-\/package\/(.+)\/dist-tags\/([^/]+)$/.exec(path);
    if (match) {
      const [, name, tag] = match;
      if (req.headers.authorization !== `Bearer token:${name}`) return json(res, 401, {});
      const pkg = packages.get(name);
      if (!pkg) return json(res, 404, {});
      if (req.method === "DELETE") {
        if (tag === "latest") return json(res, 400, {});
        Reflect.deleteProperty(pkg.tags, tag);
      } else {
        const target = JSON.parse(body);
        if (!(target in pkg.versions)) return json(res, 404, {});
        pkg.tags[tag] = target;
      }
      return json(res, 201, { ok: true });
    }
    match = /^\/(@[^/]+\/[^/]+)(?:\/([^/]+))?$/.exec(path);
    if (!match) return json(res, 404, {});
    const [, name, version] = match;
    if (req.method === "PUT") {
      if (req.headers.authorization !== `Bearer token:${name}`) return json(res, 401, {});
      if (failPublish.has(name)) {
        failPublish.delete(name);
        return json(res, 500, { error: "the publish request failed" });
      }
      const { manifest, tag } = JSON.parse(body);
      const pkg = packages.get(name) ?? { versions: {}, tags: {} };
      if (manifest.version in pkg.versions) return json(res, 409, {});
      pkg.versions[manifest.version] = manifest;
      // As put-package.ts: the offered tag, or `latest` for a package that has none.
      const tags = tag ? [tag] : [];
      if (tags.length === 0 && !("latest" in pkg.tags)) tags.push("latest");
      for (const t of tags) pkg.tags[t] = manifest.version;
      packages.set(name, pkg);
      return json(res, 201, { ok: true });
    }
    const pkg = packages.get(name);
    if (!pkg) return json(res, 404, {});
    if (version === undefined)
      return json(res, 200, { name, "dist-tags": pkg.tags, versions: pkg.versions });
    if (!(version in pkg.versions)) return json(res, 404, {});
    return json(res, 200, pkg.versions[version]);
  });
  await new Promise((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  base = `http://127.0.0.1:${server.address().port}/`;
});
after(() => server.close());

// ---------------------------------------------------------------------------------------------------------------
// The stubs: `pnpm` (ls, publish, add), logging each call, and `git` (rev-parse and tag over a tags file).
// ---------------------------------------------------------------------------------------------------------------

const PNPM_STUB = String.raw`#!/usr/bin/env node
const { readFileSync, appendFileSync, existsSync } = require("node:fs");
const args = process.argv.slice(2);
const log = (entry) => appendFileSync(process.env.STUB_LOG, JSON.stringify(entry) + "\n");
const workspace = JSON.parse(readFileSync(process.env.STUB_WORKSPACE, "utf8"));
const option = (flag) => { const i = args.indexOf(flag); return i < 0 ? undefined : args[i + 1]; };
const registry = process.env.REGISTRY;
(async () => {
  if (args[0] === "-r" && args[1] === "ls") {
    process.stdout.write(JSON.stringify(workspace.map(({ manifest, ...row }) => row)));
    return;
  }
  if (args[0] === "publish") {
    const manifest = JSON.parse(readFileSync("package.json", "utf8"));
    for (const field of ["dependencies", "optionalDependencies", "peerDependencies"]) {
      for (const [dep, spec] of Object.entries(manifest[field] ?? {})) {
        if (!spec.startsWith("workspace:")) continue;
        manifest[field][dep] = workspace.find((row) => row.name === dep).version;
      }
    }
    log({ cmd: "publish", name: manifest.name, version: manifest.version, tag: option("--tag") ?? null,
      token: process.env.NODE_AUTH_TOKEN ?? null });
    const res = await fetch(registry + manifest.name.replace("/", "%2f"), {
      method: "PUT",
      headers: { authorization: "Bearer " + process.env.NODE_AUTH_TOKEN, "content-type": "application/json" },
      // As pnpm publish: dist-tags names the --tag, or latest without one.
      body: JSON.stringify({ manifest, tag: option("--tag") ?? "latest" }),
    });
    if (!res.ok) { console.error("Error: the publish request failed: " + res.status); process.exit(1); }
    return;
  }
  if (args[0] === "add") {
    const specs = args.slice(1).filter((arg) => !arg.startsWith("--"));
    log({ cmd: "add", specs, npmrc: existsSync(".npmrc") ? readFileSync(".npmrc", "utf8") : null,
      home: process.env.HOME, flags: args.filter((arg) => arg.startsWith("--")) });
    const seen = new Set();
    const resolve = async (name, range) => {
      if (!name.startsWith("@stackra/")) return; // third-party packages come from npmjs
      const res = await fetch(registry + name.replace("/", "%2f"));
      if (!res.ok) throw new Error("ERR_PNPM_FETCH_404 " + name);
      const doc = await res.json();
      const version = range in doc["dist-tags"] ? doc["dist-tags"][range] : range;
      const manifest = doc.versions[version];
      if (!manifest) throw new Error("ERR_PNPM_NO_MATCHING_VERSION " + name + "@" + range);
      if (seen.has(name + "@" + version)) return;
      seen.add(name + "@" + version);
      for (const [dep, spec] of Object.entries({ ...manifest.dependencies, ...manifest.peerDependencies }))
        await resolve(dep, spec);
    };
    try {
      for (const spec of specs) {
        const at = spec.lastIndexOf("@");
        await resolve(spec.slice(0, at), spec.slice(at + 1));
      }
    } catch (error) { console.error(error.message); process.exit(1); }
    return;
  }
  console.error("unexpected pnpm " + args.join(" "));
  process.exit(2);
})();
`;

/** `git rev-parse -q --verify refs/tags/<tag>` and `git tag -a <tag> -m …` over the file STUB_TAGS. */
const GIT_STUB = [
  "#!/bin/sh",
  'case "$1" in',
  '  rev-parse) grep -qxF -- "${4#refs/tags/}" "$STUB_TAGS"; exit $? ;;',
  '  tag) printf \'%s\\n\' "$3" >> "$STUB_TAGS"; exit 0 ;;',
  "esac",
  "exit 0",
  "",
].join("\n");

/** A workspace row; `deps` are the manifest's dependencies. */
function member(name, version, { deps = {}, isPrivate = false } = {}) {
  return { name, version, private: isPrivate, deps };
}

/**
 * Writes the workspace to disk and runs the publish script once against the fake registry, in a fresh checkout
 * whose tags are `tagged` (what origin holds: a stopped run never pushed its tags).
 *
 * `tagMode` is the workflow's `tag-mode` input (`package` when omitted, as the workflow's default).
 *
 * @returns {Promise<{ status: number, out: string, calls: object[], tags: string, events: string[],
 *   eventPackages: string[], published: string[] }>}
 */
async function release(
  members,
  { installSmoke = "@stackra/app @stackra/cli", tagged = [], tagMode = "package" } = {},
) {
  const dir = mkdtempSync(join(root, "run-"));
  const bin = join(dir, "bin");
  mkdirSync(bin);
  writeFileSync(join(bin, "pnpm"), PNPM_STUB);
  writeFileSync(join(bin, "git"), GIT_STUB);
  const gitTags = join(dir, "git-tags");
  writeFileSync(gitTags, tagged.map((tag) => `${tag}\n`).join(""));
  chmodSync(join(bin, "pnpm"), 0o755);
  chmodSync(join(bin, "git"), 0o755);
  const workspace = members.map((m) => {
    const path = join(dir, "ws", m.name.replace("/", "__"));
    mkdirSync(path, { recursive: true });
    const manifest = { name: m.name, version: m.version, dependencies: m.deps };
    if (m.private) manifest.private = true;
    writeFileSync(join(path, "package.json"), JSON.stringify(manifest));
    return { name: m.name, version: m.version, private: m.private, path, manifest };
  });
  writeFileSync(join(dir, "workspace.json"), JSON.stringify(workspace));
  writeFileSync(join(dir, "registry-publish.sh"), publishScript());
  const log = join(dir, "calls.jsonl");
  writeFileSync(log, "");
  const tags = join(dir, "changesets.ndjson");
  const child = spawn("bash", [join(dir, "registry-publish.sh")], {
    cwd: dir,
    env: {
      PATH: `${bin}:${process.env.PATH}`,
      HOME: dir,
      TMPDIR: dir,
      REGISTRY: base,
      INSTALL_SMOKE: installSmoke,
      CHANGESETS_OUTPUT: tags,
      // The Actions runner's temp folder, where the script leaves the published list for the SBOM job.
      RUNNER_TEMP: dir,
      TAG_MODE: tagMode,
      ACTIONS_ID_TOKEN_REQUEST_URL: `${base}idtoken?api-version=2.0`,
      ACTIONS_ID_TOKEN_REQUEST_TOKEN: "request-token",
      STUB_LOG: log,
      STUB_WORKSPACE: join(dir, "workspace.json"),
      STUB_TAGS: gitTags,
    },
  });
  let out = "";
  child.stdout.on("data", (chunk) => (out += chunk));
  child.stderr.on("data", (chunk) => (out += chunk));
  const status = await new Promise((resolve) => {
    child.on("close", resolve);
  });
  const calls = readFileSync(log, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
  const ndjson = readFileSync(tags, "utf8");
  const parsed = ndjson
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
  const events = parsed
    .map((event) => {
      assert.equal(event.type, "git-tag");
      // A package's own tag, or the one `v<version>` of a `release`-mode publish (STA-2662).
      assert.ok(
        event.tag.startsWith(`${event.packageName}@`) || /^v\d+\.\d+\.\d+/.test(event.tag),
        event.tag,
      );
      return event.tag;
    })
    .sort();
  const eventPackages = parsed.map((event) => event.packageName);
  // The script's own list, which the "Published packages" step hands the SBOM job.
  const published = readFileSync(join(dir, "published.ndjson"), "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .map(({ name, version }) => `${name}@${version}`)
    .sort();
  return { status, out, calls, tags: ndjson, events, eventPackages, published };
}

/** A registry holding a complete release at `version` with `latest` on it. */
function seed(names, version) {
  packages = new Map();
  failPublish = new Set();
  refuseExchange = new Map();
  for (const name of names) {
    const deps = name === "@stackra/app" ? { "@stackra/csp": version } : {};
    packages.set(name, {
      versions: { [version]: { name, version, dependencies: deps } },
      tags: { latest: version },
    });
  }
}

const NAMES = ["@stackra/app", "@stackra/cli", "@stackra/csp"];
/** The 0.34.0 workspace: app pins csp through the workspace protocol, a private member is never published. */
function nextRelease(extra = {}) {
  return [
    member("@stackra/app", "0.34.0", {
      deps: { "@stackra/csp": "workspace:*", zod: "4.6.7" },
      ...extra,
    }),
    member("@stackra/cli", "0.34.0", { deps: { "@stackra/app": "workspace:*" } }),
    member("@stackra/csp", "0.34.0"),
    member("@figentra/console", "0.0.1", { isPrivate: true }),
  ];
}
const latestOf = (name) => packages.get(name).tags.latest;
/** The git-tag events a run of the 0.34.0 release should emit: every public package. */
const ALL_TAGS = NAMES.map((name) => `${name}@0.34.0`);

test("runway-npm: a complete release publishes under staged, then moves latest and drops staged", async () => {
  seed(NAMES, "0.33.0");
  const run = await release(nextRelease());
  assert.equal(run.status, 0, run.out);
  const published = run.calls.filter((call) => call.cmd === "publish");
  assert.deepEqual(published.map((call) => call.name).sort(), NAMES);
  for (const call of published) {
    assert.equal(call.tag, "staged", `${call.name} publishes under staged, never latest`);
    assert.equal(call.token, `token:${call.name}`, "a token bound to that one name");
  }
  for (const name of NAMES) {
    assert.equal(latestOf(name), "0.34.0", name);
    assert.equal(packages.get(name).tags.staged, undefined, `${name}: staged is removed`);
  }
  assert.ok(!packages.has("@figentra/console"), "a private member is never published");
  assert.equal(run.tags.trim().split("\n").length, 3, "one git-tag event per publish");
});

test("runway-npm: the install smoke runs at the release version before latest moves, then as @latest", async () => {
  seed(NAMES, "0.33.0");
  const run = await release(nextRelease());
  assert.equal(run.status, 0, run.out);
  const adds = run.calls.filter((call) => call.cmd === "add");
  assert.deepEqual(
    adds.map((call) => call.specs),
    [
      ["@stackra/app@0.34.0", "@stackra/cli@0.34.0"],
      ["@stackra/app@latest", "@stackra/cli@latest"],
    ],
  );
  for (const call of adds) {
    assert.equal(
      call.npmrc,
      `@stackra:registry=${base}\n`,
      "the consumer reads the scope from the registry",
    );
    assert.ok(call.flags.includes("--ignore-scripts"), "scripts off");
    assert.ok(
      call.flags.includes("--config.minimum-release-age=0"),
      "minutes-old versions install",
    );
    assert.match(call.home, /\/home$/, "a HOME of its own, so ~/.npmrc is never read");
  }
  assert.match(
    run.out,
    /::notice title=Install smoke::@stackra\/app@latest @stackra\/cli@latest \(latest\)/,
  );
});

test("runway-npm: a publish that stops part way (0.33.1) leaves latest on the last complete release", async () => {
  seed(NAMES, "0.33.0");
  failPublish.add("@stackra/csp");
  const run = await release(nextRelease());
  assert.notEqual(run.status, 0, "the run fails");
  assert.ok(
    "0.34.0" in packages.get("@stackra/app").versions,
    "app was published before csp failed",
  );
  for (const name of NAMES) assert.equal(latestOf(name), "0.33.0", `${name}: latest did not move`);
  assert.equal(packages.get("@stackra/app").tags.staged, "0.34.0");
  assert.ok(!run.calls.some((call) => call.cmd === "add"), "no smoke of an incomplete release");

  // The re-run skips what is there, publishes the rest and finishes the move.
  const rerun = await release(nextRelease());
  assert.equal(rerun.status, 0, rerun.out);
  assert.deepEqual(
    rerun.calls.filter((call) => call.cmd === "publish").map((call) => call.name),
    ["@stackra/csp"],
  );
  assert.match(
    rerun.out,
    /skip @stackra\/app@0\.34\.0: already on the registry, not tagged; tagging it/,
  );
  for (const name of NAMES) assert.equal(latestOf(name), "0.34.0", name);
  // The stopped run's tags were never pushed: the re-run tags what it published as well as what it publishes, so
  // the release gets every tag, GitHub release, SBOM and sha256sums.txt.
  assert.deepEqual(run.events.sort(), ["@stackra/app@0.34.0", "@stackra/cli@0.34.0"]);
  assert.deepEqual(rerun.events, ALL_TAGS);
});

test("runway-npm: a public package depending on a private workspace package is refused before any publish", async () => {
  seed(NAMES, "0.33.0");
  const members = nextRelease();
  members[2] = member("@stackra/csp", "0.34.0", { deps: { "@figentra/console": "workspace:*" } });
  const run = await release(members);
  assert.equal(run.status, 1);
  assert.match(
    run.out,
    /::error title=Release closure::@stackra\/csp@0\.34\.0 depends on @figentra\/console, a private workspace package that is never published/,
  );
  assert.ok(!run.calls.some((call) => call.cmd === "publish"), "nothing was published");
});

test("runway-npm: an exact internal pin the release does not publish and the registry lacks is refused", async () => {
  seed(NAMES, "0.33.0");
  const members = nextRelease();
  members[1] = member("@stackra/cli", "0.34.0", { deps: { "@stackra/csp": "0.33.1" } });
  const run = await release(members);
  assert.equal(run.status, 1);
  assert.match(
    run.out,
    /@stackra\/cli@0\.34\.0 pins @stackra\/csp@0\.33\.1, which this release does not publish/,
  );
  assert.ok(!run.calls.some((call) => call.cmd === "publish"), "nothing was published");
});

test("runway-npm: a release whose smoke install fails does not move latest", async () => {
  seed(NAMES, "0.33.0");
  // A dependency the closure check cannot see (not a workspace package) and the registry does not have.
  const run = await release(
    nextRelease({ deps: { "@stackra/csp": "workspace:*", "@stackra/ghost": "1.0.0" } }),
  );
  assert.equal(run.status, 1);
  assert.match(
    run.out,
    /::error title=Install smoke::installing @stackra\/app@0\.34\.0 @stackra\/cli@0\.34\.0/,
  );
  for (const name of NAMES) assert.equal(latestOf(name), "0.33.0", `${name}: latest did not move`);
});

test("runway-npm: the re-run after a failed smoke tags every version the stopped run published", async () => {
  seed(NAMES, "0.33.0");
  const members = nextRelease({
    deps: { "@stackra/csp": "workspace:*", "@stackra/ghost": "1.0.0" },
  });
  const run = await release(members);
  assert.equal(run.status, 1);
  // Every package was published before the smoke stopped the run, so a re-run publishes nothing.
  for (const name of NAMES) assert.ok("0.34.0" in packages.get(name).versions, name);
  // The missing dependency appears on the registry; the failed job is re-run on the same commit.
  packages.set("@stackra/ghost", {
    versions: { "1.0.0": { name: "@stackra/ghost", version: "1.0.0" } },
    tags: { latest: "1.0.0" },
  });
  const rerun = await release(members);
  assert.equal(rerun.status, 0, rerun.out);
  assert.ok(!rerun.calls.some((call) => call.cmd === "publish"), "nothing is republished");
  assert.deepEqual(
    rerun.events,
    ALL_TAGS,
    "one git-tag event per version, though none was published",
  );
  for (const name of NAMES) assert.equal(latestOf(name), "0.34.0", name);
});

test("runway-npm: the re-run after a failed closure check tags what was published", async () => {
  seed(NAMES, "0.33.0");
  // cli 0.34.0 is already on the registry from a run before, pinning a csp version that is not there.
  packages.set("@stackra/cli", {
    versions: {
      "0.33.0": { name: "@stackra/cli", version: "0.33.0" },
      "0.34.0": {
        name: "@stackra/cli",
        version: "0.34.0",
        dependencies: { "@stackra/csp": "0.33.9" },
      },
    },
    tags: { latest: "0.33.0" },
  });
  const run = await release(nextRelease());
  assert.equal(run.status, 1);
  assert.match(
    run.out,
    /@stackra\/cli@0\.34\.0 depends on @stackra\/csp@0\.33\.9, which the registry does not have/,
  );
  for (const name of NAMES) assert.equal(latestOf(name), "0.33.0", `${name}: latest did not move`);
  packages.get("@stackra/csp").versions["0.33.9"] = { name: "@stackra/csp", version: "0.33.9" };
  const rerun = await release(nextRelease());
  assert.equal(rerun.status, 0, rerun.out);
  assert.deepEqual(rerun.events, ALL_TAGS);
});

test("runway-npm: a version already on the registry and tagged is skipped with no git-tag event", async () => {
  seed(NAMES, "0.34.0");
  packages.get("@stackra/app").versions["0.34.0"].dependencies = { "@stackra/csp": "0.34.0" };
  const run = await release(nextRelease(), { tagged: ALL_TAGS });
  assert.equal(run.status, 0, run.out);
  assert.ok(!run.calls.some((call) => call.cmd === "publish"), "nothing is republished");
  assert.deepEqual(run.events, [], "nothing to tag: no GitHub release, no SBOM job");
  assert.match(run.out, /skip @stackra\/app@0\.34\.0: already on the registry and tagged/);
});

test("runway-npm: latest never moves backwards", async () => {
  seed(NAMES, "0.35.0");
  const run = await release(nextRelease());
  assert.equal(run.status, 0, run.out);
  for (const name of NAMES) {
    assert.equal(latestOf(name), "0.35.0", name);
    assert.equal(packages.get(name).tags.staged, undefined, `${name}: staged is still removed`);
  }
});

test("runway-npm: an install-smoke name that is not a public workspace package fails the run", async () => {
  seed(NAMES, "0.33.0");
  const run = await release(nextRelease(), { installSmoke: "@figentra/console" });
  assert.equal(run.status, 1);
  assert.match(
    run.out,
    /::error title=Install smoke::@figentra\/console is not a public workspace package/,
  );
  for (const name of NAMES) assert.equal(latestOf(name), "0.33.0", name);
});

test("release.yml: the Stackra release smokes what a new app installs", () => {
  assert.match(RELEASE, /^ {6}install-smoke: "@stackra\/app @stackra\/cli"$/m);
  assert.match(WORKFLOW, /^ {10}INSTALL_SMOKE: \$\{\{ inputs\.install-smoke \}\}$/m);
});

// ---------------------------------------------------------------------------------------------------------------
// `tag-mode: release` (STA-2662): one `v<version>` tag and GitHub release per publish of the fixed group.
// ---------------------------------------------------------------------------------------------------------------

test("runway-npm: tag-mode release emits one v<version> git-tag event and lists every package", async () => {
  seed(NAMES, "0.33.0");
  const run = await release(nextRelease(), { tagMode: "release" });
  assert.equal(run.status, 0, run.out);
  assert.deepEqual(run.events, ["v0.34.0"], "one tag for the whole publish, none per package");
  assert.deepEqual(run.eventPackages, ["@stackra/app"], "its notes are the first package's entry");
  assert.deepEqual(run.published, ALL_TAGS, "the SBOM job still reads every package");
  for (const name of NAMES) assert.equal(latestOf(name), "0.34.0", name);
});

test("runway-npm: tag-mode package (the default) keeps one tag per package and lists the same", async () => {
  seed(NAMES, "0.33.0");
  const run = await release(nextRelease());
  assert.equal(run.status, 0, run.out);
  assert.deepEqual(run.events, ALL_TAGS);
  assert.deepEqual(run.published, ALL_TAGS);
});

test("runway-npm: tag-mode release skips a version whose v<version> tag exists", async () => {
  seed(NAMES, "0.34.0");
  packages.get("@stackra/app").versions["0.34.0"].dependencies = { "@stackra/csp": "0.34.0" };
  const run = await release(nextRelease(), { tagMode: "release", tagged: ["v0.34.0"] });
  assert.equal(run.status, 0, run.out);
  assert.ok(!run.calls.some((call) => call.cmd === "publish"), "nothing is republished");
  assert.deepEqual(run.events, [], "no second v0.34.0 release");
  assert.deepEqual(run.published, [], "no SBOM job");
});

test("runway-npm: tag-mode release re-run after a stopped publish tags v<version> once for all", async () => {
  seed(NAMES, "0.33.0");
  failPublish.add("@stackra/csp");
  const run = await release(nextRelease(), { tagMode: "release" });
  assert.notEqual(run.status, 0, "the run fails");
  const rerun = await release(nextRelease(), { tagMode: "release" });
  assert.equal(rerun.status, 0, rerun.out);
  assert.deepEqual(rerun.events, ["v0.34.0"]);
  assert.deepEqual(rerun.published, ALL_TAGS, "what the stopped run published is listed too");
});

test("runway-npm: tag-mode release with mixed versions falls back to per-package tags", async () => {
  seed(NAMES, "0.33.0");
  const members = nextRelease();
  members[2] = member("@stackra/csp", "0.34.1");
  const run = await release(members, { tagMode: "release" });
  assert.equal(run.status, 0, run.out);
  assert.match(run.out, /::warning title=tag-mode::published versions differ/);
  assert.deepEqual(run.events, [
    "@stackra/app@0.34.0",
    "@stackra/cli@0.34.0",
    "@stackra/csp@0.34.1",
  ]);
});

test("release.yml: the Stackra release tags once per publish", () => {
  assert.match(RELEASE, /^ {6}tag-mode: release$/m);
  assert.match(WORKFLOW, /^ {10}TAG_MODE: \$\{\{ inputs\.tag-mode \}\}$/m);
});

test("release-tags ruleset: a v<version> release tag is as immutable as a package tag", () => {
  // The release-tags ruleset refuses deleting or moving a matching tag; `v*` covers the `release`-mode tag.
  const ruleset = JSON.parse(
    readFileSync(
      fileURLToPath(new URL("../../../.github/rulesets/release-tags.json", import.meta.url)),
      "utf8",
    ),
  );
  const include = ruleset.conditions.ref_name.include;
  assert.ok(include.includes("refs/tags/v*"), "v<version> tags are protected");
  assert.ok(include.includes("refs/tags/@stackra/*@*"), "earlier releases' package tags too");
});

test("runway-npm: a refused exchange fails the run with the registry's reason; latest stays", async () => {
  // A9: the template's starter job logged "the registry refused to publish @stackra/starter" and exited 0.
  seed(NAMES, "0.33.0");
  refuseExchange.set("@stackra/cli", "403");
  const run = await release(nextRelease());
  assert.equal(run.status, 1, run.out);
  assert.match(
    run.out,
    /::error title=Registry refused::the registry refused to publish @stackra\/cli \(HTTP 403: this workflow is not the trusted publisher of @stackra\); its scope's trusted publisher row must name/,
  );
  // Workspace order is app, cli, csp: app published before the refusal, nothing at or after it.
  assert.deepEqual(
    run.calls.filter((call) => call.cmd === "publish").map((call) => call.name),
    ["@stackra/app"],
  );
  for (const name of NAMES) assert.equal(latestOf(name), "0.33.0", `${name}: latest did not move`);
  assert.ok(!run.calls.some((call) => call.cmd === "add"), "no smoke of an incomplete release");
});

test("runway-npm: an exchange answered without a token fails the run, never publishes with an empty one", async () => {
  seed(NAMES, "0.33.0");
  refuseExchange.set("@stackra/app", "empty");
  const run = await release(nextRelease());
  assert.equal(run.status, 1, run.out);
  assert.match(
    run.out,
    /::error title=Registry refused::the registry refused to publish @stackra\/app \(HTTP 201\)/,
  );
  assert.ok(!run.calls.some((call) => call.cmd === "publish"), "nothing was published");
  assert.doesNotMatch(run.out, /::add-mask::null/, "no `null` token is masked or used");
});

test("runway-npm: the exchange's answer, which holds the token, is not left on the runner", async () => {
  // The script keeps it in its own temp folder only as long as it takes to read it.
  const script = publishScript();
  assert.match(script, /answer="\$work\/exchange\.json"/);
  assert.match(script, /rm -f "\$answer"/);
});

test("runway-npm: with test-args, the unit tests pass before the release job starts (E1)", () => {
  assert.match(WORKFLOW, /^ {6}test-args:\n {8}description: >-/m);
  assert.match(WORKFLOW, /^ {2}test:\n {4}name: Unit tests\n {4}if: inputs\.test-args != ''$/m);
  assert.match(
    WORKFLOW,
    /pnpm turbo run test \$TEST_ARGS --continue=dependencies-successful --concurrency=2/,
  );
  // The release job waits for the test job and starts only when it passed or was not asked for.
  assert.match(
    WORKFLOW,
    /^ {2}release:\n {4}name: Release\n {4}needs: test\n(?: {4}#.*\n)* {4}if: \$\{\{ !cancelled\(\) && \(needs\.test\.result == 'success' \|\| needs\.test\.result == 'skipped'\) \}\}$/m,
  );
  // The test job holds no credential: read-only, no environment, no ID token.
  const testJob = WORKFLOW.slice(
    WORKFLOW.indexOf("\n  test:\n"),
    WORKFLOW.indexOf("\n  release:\n"),
  );
  assert.match(testJob, /^ {4}permissions:\n {6}contents: read$/m);
  assert.doesNotMatch(testJob, /environment:|id-token|secrets\.|secrets-decrypt/);
  // The implicit success() reads every ancestor, so a skipped test job would skip the SBOM of a publish: the sbom job
  // carries a status function of its own and reads the release job's result.
  assert.match(
    WORKFLOW,
    /^ {2}sbom:\n(?: {4}.*\n)*? {4}if: \$\{\{ !cancelled\(\) && needs\.release\.result == 'success' && needs\.release\.outputs\.published == 'true' \}\}$/m,
  );
});

test("release.yml: the publishing run and a dry run test every published package; the prerelease tests its own", () => {
  assert.match(
    RELEASE,
    /^ {6}test-args: >-\n {8}\$\{\{ \(needs\.gate\.outputs\.environment == 'release' \|\| inputs\.dry_run == true\) && '--filter=\.\/packages\/\*\*' \|\| '' \}\}$/m,
  );
  assert.match(
    RELEASE,
    /^ {6}build-args: --filter=\.\/packages\/\*\*$/m,
    "tests cover what is built",
  );
  const prerelease = RELEASE.slice(RELEASE.indexOf("\n  prerelease:\n"));
  const tests = prerelease.indexOf("pnpm turbo run test $FILTERS");
  assert.ok(tests > 0, "the prerelease runs the selected packages' tests");
  assert.ok(tests < prerelease.indexOf("- name: Publish"), "before the publish");
  assert.match(
    prerelease,
    /::error title=Registry refused::the registry refused to publish \$\{name\}/,
  );
  assert.match(
    prerelease,
    /::error title=Registry refused::no GitHub ID token to publish \$\{name\}/,
  );
});
