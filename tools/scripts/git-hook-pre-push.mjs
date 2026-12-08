#!/usr/bin/env node
/**
 * Stackra file contract:
 * Purpose: the lefthook pre-push check (STA-3766). It stops a push that the Quality Gate would turn red for a process
 *          reason, and says how to fix it, before the branch reaches GitHub:
 *            1. branch name: a pushed branch must be Linear-named, `figentra/sta-<n>-<slug>` or
 *               `delegate/sta-<n>-<slug>` (the same BRANCH_RE as the Linear key check, `linear.mjs check-pr`).
 *               The refusal prints the rename commands. `main`, `renovate/*` and `changeset-release/*` pass, as in
 *               CI; a chore-lane pull request (whose label CI reads) pushes with STACKRA_CHORE_LANE=1;
 *            2. committed manifests: in every member (a folder with stackra.config.ts) that the pushed commits
 *               change, `stackra gen --check`, the check CI's "Committed manifests match gen" step runs. A stale
 *               member is regenerated with `stackra gen` on the spot, and the push stops with the files to commit;
 *            3. locale catalogues: for every pushed `lang/<locale>/<file>.json`, each other locale's copy of that
 *               file must hold every key the `en` copy holds (the Arabic `api.json` trap); the missing keys are
 *               listed.
 * Boundary: reads git and the working tree; writes only the files `stackra gen` writes in a stale member. It never
 *          skips a check the Quality Gate runs: CI still runs the Linear key check, gen for every member and the
 *          catalogue tests on the pull request. Without a built CLI (packages/developer/cli/dist) step 2 says it did
 *          not run, as the other hooks do when a tool is missing.
 * Runtime: node, from lefthook with `use_stdin: true` (git's pre-push lines: `<local ref> <local sha> <remote ref>
 *          <remote sha>`). Typical run: well under 10 seconds (one or two members' `gen --check`, four at a time).
 * Governing contract: ADR 0065 (decision 5, Linear-named branches); ADR 0294 (decisions 10 and 22, `gen --check`);
 *          STA-2036 and STA-2788 (committed manifests and compiled migrations); ADR 0403 (locale catalogues).
 * Owner: release-operations · Secrets: forbidden
 */
import { execFile, execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";

/** Linear's branch shape, as `linear.mjs` BRANCH_RE (kept in step by the git-hooks test). */
export const BRANCH_RE = /^(?:figentra|delegate)\/sta-\d+-[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Branches CI's Linear key check lets through without an issue key. */
const EXEMPT_RE = /^(?:main|renovate\/.+|changeset-release\/.+)$/;

/** git's all-zero object name: a deleted remote ref (local side) or a new one (remote side). */
const ZERO_RE = /^0+$/;

/** The CLI the "Committed manifests match gen" step runs, relative to the repository root. */
export const CLI = "packages/developer/cli/dist/stackra.mjs";

/** Runs git in the working directory and returns its trimmed output (throws when git fails). */
const runGit = (args) => execFileSync("git", args, { encoding: "utf8" }).trim();

/** How many members' `gen --check` run at once (CI runs four too). */
const PARALLEL = 4;

/** The reference locale of every catalogue. */
const SOURCE_LOCALE = "en";

/** A locale catalogue file: `…/lang/<locale>/<name>.json`. */
const LANG_RE = /^(.*\/)?lang\/([A-Za-z]{2,3}(?:-[A-Za-z0-9]+)?)\/(.+\.json)$/;

/**
 * Parses git's pre-push standard input.
 * @param {string} text the lines git writes to the hook
 * @returns {{ localRef: string, localSha: string, remoteRef: string, remoteSha: string }[]}
 */
export function parseUpdates(text) {
  return text
    .split("\n")
    .map((line) => line.trim().split(/\s+/))
    .filter((parts) => parts.length === 4)
    .map(([localRef, localSha, remoteRef, remoteSha]) => ({
      localRef,
      localSha,
      remoteRef,
      remoteSha,
    }));
}

/**
 * Judges one pushed branch name the way CI's Linear key check will.
 * @param {string} remoteRef e.g. `refs/heads/figentra/sta-1-x`; a ref outside refs/heads (a tag, a box mirror ref)
 *        is not a branch and passes
 * @param {{ choreLane?: boolean }} [options] the pull request will carry the chore-lane label
 * @returns {{ ok: boolean, why: string }}
 */
export function branchVerdict(remoteRef, { choreLane = false } = {}) {
  if (!remoteRef.startsWith("refs/heads/"))
    return { ok: true, why: `${remoteRef} is not a branch` };
  const branch = remoteRef.slice("refs/heads/".length);
  if (EXEMPT_RE.test(branch)) return { ok: true, why: `${branch} is exempt` };
  if (BRANCH_RE.test(branch)) return { ok: true, why: `${branch} is Linear-named` };
  if (choreLane) return { ok: true, why: `${branch} is a chore lane (STACKRA_CHORE_LANE=1)` };
  const slug =
    branch
      .toLowerCase()
      .replace(/^[^/]*\//, "")
      .replace(/sta-\d+-?/, "")
      .replaceAll(/[^a-z0-9]+/g, "-")
      .replaceAll(/^-+|-+$/g, "") || "change";
  const key = /sta-(\d+)/i.exec(branch)?.[1] ?? "<n>";
  const target = `figentra/sta-${key}-${slug}`;
  return {
    ok: false,
    why:
      `the branch "${branch}" is not figentra/sta-<n>-<slug>, so the Quality Gate's Linear key check would fail ` +
      `(ADR 0065). Use the issue's Linear branch name:\n` +
      `  git branch -m "${branch}" "${target}"\n  git push -u origin "${target}"\n` +
      `A chore-lane pull request (labelled chore-lane) pushes with STACKRA_CHORE_LANE=1.`,
  };
}

/**
 * The member a path belongs to: the nearest folder above it with a stackra.config.ts, never the repository root.
 * @param {string} root the repository root
 * @param {string} file a path relative to the root
 * @param {(path: string) => boolean} [exists] the file-system probe (a stub in tests)
 * @returns {string | null} the member folder relative to the root
 */
export function memberOf(root, file, exists = existsSync) {
  let dir = dirname(file);
  while (dir !== "." && dir !== "" && dir !== sep) {
    if (exists(join(root, dir, "stackra.config.ts"))) return dir;
    dir = dirname(dir);
  }
  return null;
}

/**
 * Flattens a JSON catalogue into its dotted keys (arrays are values, not branches).
 * @param {unknown} value the parsed catalogue
 * @param {string} [prefix] the key path so far
 * @returns {string[]}
 */
export function catalogueKeys(value, prefix = "") {
  if (value === null || typeof value !== "object" || Array.isArray(value))
    return prefix ? [prefix] : [];
  return Object.entries(value).flatMap(([key, child]) =>
    catalogueKeys(child, prefix ? `${prefix}.${key}` : key),
  );
}

/**
 * The keys of the `en` copy that another locale's copy lacks, for every catalogue a push changes.
 * @param {string} root the repository root
 * @param {string[]} files the changed paths, relative to the root
 * @param {{ read?: (path: string) => string, list?: (path: string) => string[], exists?: (path: string) => boolean }} [io]
 * @returns {{ file: string, missing: string[] }[]} one entry per locale copy that misses keys
 */
export function missingCatalogueKeys(root, files, io = {}) {
  const read = io.read ?? ((path) => readFileSync(path, "utf8"));
  const exists = io.exists ?? existsSync;
  const list =
    io.list ??
    ((path) =>
      readdirSync(path, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name));
  // One check per (lang folder, catalogue name), whichever locale's copy the push touched.
  const catalogues = new Map();
  for (const file of files) {
    const m = LANG_RE.exec(file.split(sep).join("/"));
    if (m) catalogues.set(`${m[1] ?? ""}lang|${m[3]}`, { lang: `${m[1] ?? ""}lang`, name: m[3] });
  }
  const findings = [];
  for (const { lang, name } of catalogues.values()) {
    const source = join(root, lang, SOURCE_LOCALE, name);
    if (!exists(source)) continue;
    let sourceKeys;
    try {
      sourceKeys = catalogueKeys(JSON.parse(read(source)));
    } catch {
      continue; // an unreadable or invalid en file is the format and lint checks' to report
    }
    for (const locale of list(join(root, lang))) {
      if (locale === SOURCE_LOCALE) continue;
      const copy = join(root, lang, locale, name);
      // A locale with no copy of this catalogue at all is a separate, deliberate choice, not a missing key.
      if (!exists(copy)) continue;
      let have;
      try {
        have = new Set(catalogueKeys(JSON.parse(read(copy))));
      } catch {
        continue;
      }
      const missing = sourceKeys.filter((key) => !have.has(key));
      if (missing.length > 0)
        findings.push({ file: relative(root, copy).split(sep).join("/"), missing });
    }
  }
  return findings;
}

/**
 * The paths the pushed commits change, over every pushed branch.
 * @param {{ localSha: string, remoteSha: string }[]} updates the pushed refs (deletes already removed)
 * @param {(args: string[]) => string} git runs git and returns its trimmed output (throws on failure)
 * @returns {string[]}
 */
export function changedFiles(updates, git) {
  const files = new Set();
  for (const { localSha, remoteSha } of updates) {
    let base = null;
    if (!ZERO_RE.test(remoteSha)) {
      try {
        git(["cat-file", "-e", `${remoteSha}^{commit}`]);
        base = remoteSha;
      } catch {
        base = null; // the remote tip is not here (someone else pushed); fall back to the merge base with main
      }
    }
    if (!base) {
      try {
        base = git(["merge-base", localSha, "origin/main"]);
      } catch {
        continue; // no origin/main to compare with: nothing to narrow the check to
      }
    }
    const out = git(["diff", "--name-only", "--no-renames", base, localSha]);
    for (const file of out.split("\n").filter(Boolean)) files.add(file);
  }
  return [...files];
}

/**
 * Runs `stackra gen --check` in each member, four at a time, and `stackra gen` in each stale one.
 * @param {string} root the repository root
 * @param {string[]} members member folders relative to the root
 * @returns {Promise<{ member: string, ok: boolean, output: string }[]>}
 */
async function checkMembers(root, members) {
  const run = promisify(execFile);
  const cli = join(root, CLI);
  const results = [];
  const queue = [...members];
  const worker = async () => {
    for (let member = queue.shift(); member; member = queue.shift()) {
      try {
        await run(process.execPath, [cli, "gen", "--check"], {
          cwd: join(root, member),
          maxBuffer: 16 * 1024 * 1024,
        });
        results.push({ member, ok: true, output: "" });
      } catch (error) {
        results.push({
          member,
          ok: false,
          output: `${error.stdout ?? ""}${error.stderr ?? ""}`.trim(),
        });
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(PARALLEL, members.length) }, worker));
  return results;
}

/**
 * The hook.
 * @param {string} stdin git's pre-push lines
 * @param {{ env?: NodeJS.ProcessEnv, log?: (line: string) => void, error?: (line: string) => void }} [options]
 * @returns {Promise<number>} the exit code: 0 lets the push go, 1 stops it
 */
export async function main(
  stdin,
  { env = process.env, log = console.log, report = console.error } = {},
) {
  const git = runGit;
  const root = git(["rev-parse", "--show-toplevel"]);
  let updates = parseUpdates(stdin).filter(({ localSha }) => !ZERO_RE.test(localSha));
  if (updates.length === 0 && stdin.trim() === "") {
    // Run by hand (`lefthook run pre-push`): judge the checked-out branch against origin/main.
    try {
      const branch = git(["symbolic-ref", "--short", "-q", "HEAD"]);
      const sha = git(["rev-parse", "HEAD"]);
      updates = [
        {
          localRef: `refs/heads/${branch}`,
          localSha: sha,
          remoteRef: `refs/heads/${branch}`,
          remoteSha: "0",
        },
      ];
    } catch {
      return 0; // detached HEAD and nothing pushed: nothing to judge
    }
  }
  let failed = false;

  // 1. Branch names.
  const choreLane = env.STACKRA_CHORE_LANE === "1";
  for (const { remoteRef } of updates) {
    const verdict = branchVerdict(remoteRef, { choreLane });
    if (!verdict.ok) {
      report(`pre-push: ${verdict.why}`);
      failed = true;
    }
  }
  // Only branches carry pull requests; a tag or mirror ref needs no manifest or catalogue check.
  const branches = updates.filter(({ remoteRef }) => remoteRef.startsWith("refs/heads/"));
  if (failed || branches.length === 0) return failed ? 1 : 0;
  const files = changedFiles(branches, git);

  // 2. Committed manifests.
  const members = [
    ...new Set(files.map((file) => memberOf(root, file)).filter(Boolean)),
  ].toSorted();
  if (members.length > 0) {
    if (!existsSync(join(root, CLI)) || !existsSync(join(root, "node_modules"))) {
      log(
        `pre-push: manifest check not run: ${existsSync(join(root, "node_modules")) ? `${CLI} is not built (pnpm --filter @stackra/cli build)` : "no workspace install (pnpm install)"}; the Quality Gate runs it`,
      );
    } else {
      const stale = (await checkMembers(root, members)).filter((result) => !result.ok);
      for (const { member, output } of stale) {
        report(
          `pre-push: ${member}: stackra gen --check failed:\n${output.split("\n").slice(-15).join("\n")}`,
        );
        try {
          execFileSync(process.execPath, [join(root, CLI), "gen"], {
            cwd: join(root, member),
            stdio: "pipe",
          });
          const written = git(["status", "--porcelain", "--untracked-files=all", "--", member]);
          report(
            written
              ? `pre-push: regenerated ${member}; commit these files and push again:\n${written}\n` +
                  `  git add -- ${member} && git commit -m "chore(gen): regenerate ${member.split("/").pop()}"`
              : `pre-push: ${member}: stackra gen wrote nothing new, so the check failed for another reason (above)`,
          );
        } catch (error) {
          report(
            `pre-push: ${member}: stackra gen failed too; fix the refusal above:\n${String(error.stderr ?? error.message).trim()}`,
          );
        }
        failed = true;
      }
    }
  }

  // 3. Locale catalogues.
  for (const { file, missing } of missingCatalogueKeys(root, files)) {
    const shown = missing.slice(0, 20).join(", ");
    report(
      `pre-push: ${file} lacks ${missing.length} key(s) of its en copy: ${shown}${missing.length > 20 ? ", …" : ""}`,
    );
    failed = true;
  }

  if (failed)
    report(
      "pre-push: the push was stopped; fix the above and push again (CI would refuse it otherwise)",
    );
  return failed ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const chunks = [];
  process.stdin.on("data", (chunk) => chunks.push(chunk));
  process.stdin.on("end", () =>
    main(Buffer.concat(chunks).toString("utf8")).then(
      (code) => process.exit(code),
      (error) => {
        console.error(`pre-push: ${error.message}`);
        process.exit(1);
      },
    ),
  );
  // A terminal (run by hand without a pipe) never ends stdin: treat it as empty.
  if (process.stdin.isTTY) process.stdin.emit("end");
}
