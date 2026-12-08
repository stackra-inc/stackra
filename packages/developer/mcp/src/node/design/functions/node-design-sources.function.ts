/**
 * Stackra file contract:
 * Purpose: `nodeDesignSources(options?)`, the file-system driver of the `DesignSources` port. Every read is lazy and
 *          cached, so the server starts without touching a file and a missing source fails only the tool that needs
 *          it. Lookup order (the locations are `DESIGN_SOURCE_LOOKUP`):
 *          - `@stackra/ui`: `STACKRA_UI_DIR`, else `node_modules/@stackra/ui` (or its pnpm store copy) walking up from
 *            the working directory, else in an immediate child folder of it (a workspace root; the highest version
 *            wins);
 *          - `@stackra/tokens`: `STACKRA_TOKENS_DIR`, else found the same way, else the copy installed beside
 *            `@stackra/ui`;
 *          - the `stackra-ui` skill: `STACKRA_UI_SKILL_DIR`, else the first of the skill folders found walking up from
 *            the working directory, else under the home folder;
 *          - the components contract: `STACKRA_CONTRACT`, else the skill's `references/components.json`;
 *          - the hard rules: the skill's `SKILL.md`.
 * Boundary: reads files only; never writes, spawns or reaches the network. A relative variable resolves from the
 *           working directory. A missing source throws `DesignSourceError("source-unavailable")` naming the variable
 *           that points at it; an unreadable one throws `DesignSourceError("source-invalid")`.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: local mode reads the installed packages); STA-3660.
 */
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, resolve } from "node:path";

import { DESIGN_SOURCE_LOOKUP } from "#node/design/constants/design-source-lookup.constant";
import { DesignSourceError } from "#node/design/errors/design-source.error";
import { parseDesignRules } from "#node/design/functions/parse-design-rules.function";
import { parseIconNames } from "#node/design/functions/parse-icon-names.function";
import { parseThemeTokens } from "#node/design/functions/parse-theme-tokens.function";
import type { DesignSources } from "#node/design/types/design-sources.type";
import type { DesignSourcesOptions } from "#node/design/types/design-sources-options.type";
import type { PackageLocation } from "#node/design/types/package-location.type";
import type { UiContract } from "#node/design/types/ui-contract.type";

/** Whether `path` is a folder (false when it does not exist). */
const isDirectory = (path: string): boolean => {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
};

/** The folders from `start` up to the file-system root. */
function ancestors(start: string): string[] {
  const found: string[] = [];
  for (let dir = resolve(start); ; dir = dirname(dir)) {
    found.push(dir);
    if (dirname(dir) === dir) return found;
  }
}

/** The `version` of the package in `packageDir`, or null. */
function versionOf(packageDir: string): string | null {
  try {
    const manifest = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8")) as {
      version?: string;
    };
    return manifest.version ?? null;
  } catch {
    return null;
  }
}

/** The numeric parts of a dotted version ("0.34.0-rc.1" is [0, 34, 0]); a prerelease tail is ignored. */
const versionParts = (version: string | null): number[] =>
  ((version ?? "0").split(/[-+]/)[0] ?? "0").split(".").map((part) => Number(part) || 0);

/** Compares dotted versions numerically ("0.33.1" before "0.34.0"); a prerelease tail is ignored. */
function compareVersions(a: string | null, b: string | null): number {
  const left = versionParts(a);
  const right = versionParts(b);
  for (let i = 0; i < Math.max(left.length, right.length); i += 1) {
    const difference = (left[i] ?? 0) - (right[i] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

/**
 * `<dir>/node_modules/@stackra/<name>`, or its pnpm store copy under `<dir>/node_modules/.pnpm`. When the store holds
 * several copies, the highest version wins, compared numerically: a sort of the folder names would put
 * `@stackra+ui@0.9.0` after `@stackra+ui@0.34.0`.
 */
function packageIn(dir: string, name: string): string | null {
  const direct = join(dir, "node_modules", "@stackra", name);
  if (isDirectory(direct)) return direct;
  const store = join(dir, "node_modules", ".pnpm");
  if (!isDirectory(store)) return null;
  let best: { dir: string; version: string | null } | null = null;
  const copies = readdirSync(store).filter((entry) => entry.startsWith(`@stackra+${name}@`));
  for (const entry of copies) {
    const inStore = join(store, entry, "node_modules", "@stackra", name);
    if (!isDirectory(inStore)) continue;
    // The copy's own package.json names its version; the folder name also carries peer suffixes (`_react@19…`).
    const version = versionOf(inStore);
    if (best === null || compareVersions(version, best.version) > 0)
      best = { dir: inStore, version };
  }
  return best?.dir ?? null;
}

/** The package in an immediate child folder of `root` (dot folders and node_modules skipped); the highest version wins. */
function findInChildren(root: string, name: string): { dir: string; child: string } | null {
  let best: { dir: string; child: string; version: string | null } | null = null;
  let children: string[];
  try {
    children = readdirSync(root)
      .filter((entry) => !entry.startsWith(".") && entry !== "node_modules")
      .toSorted();
  } catch {
    return null;
  }
  for (const entry of children) {
    const child = join(root, entry);
    if (!isDirectory(child)) continue;
    const dir = packageIn(child, name);
    if (dir === null) continue;
    const version = versionOf(dir);
    if (best === null || compareVersions(version, best.version) > 0) best = { dir, child, version };
  }
  return best === null ? null : { dir: best.dir, child: best.child };
}

/** The text of `path`, or `source-unavailable` naming what it is and how to point at it. */
function readText(path: string, what: string, hint: string): string {
  if (!existsSync(path))
    throw new DesignSourceError("source-unavailable", `${what} not found at ${path}. ${hint}`);
  return readFileSync(path, "utf8");
}

/** `parse(text)`, or `source-invalid` naming the file when it throws. */
function parsed<T>(path: string, text: string, parse: (text: string) => T): T {
  try {
    return parse(text);
  } catch (error) {
    throw new DesignSourceError(
      "source-invalid",
      `${path} could not be read: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * The design sources of a working directory.
 *
 * @param options - the environment, working directory and home folder; each defaults to the process's own.
 * @example
 * const sources = nodeDesignSources({ cwd: "/work/app" });
 * sources.icons().web.includes("check"); // true when the installed @stackra/ui draws it
 */
export function nodeDesignSources(options: DesignSourcesOptions = {}): DesignSources {
  const env = options.env ?? process.env;
  const cwd = options.cwd ?? process.cwd();
  const home = options.home ?? homedir();
  const { variables } = DESIGN_SOURCE_LOOKUP;
  const fromEnv = (key: string): string | null => {
    const value = env[key];
    if (value === undefined || value === "") return null;
    return isAbsolute(value) ? value : resolve(cwd, value);
  };
  const cache = new Map<string, unknown>();
  const once = <T>(key: string, load: () => T): T => {
    if (!cache.has(key)) cache.set(key, load());
    return cache.get(key) as T;
  };

  /** The folder of `@stackra/<name>`: the variable, then walking up, then the child folders of the working directory. */
  const locate = (name: "ui" | "tokens", variable: string): PackageLocation | null => {
    const given = fromEnv(variable);
    if (given !== null)
      return isDirectory(given)
        ? { dir: given, version: versionOf(given), workspaceChild: null }
        : null;
    for (const dir of ancestors(cwd)) {
      const above = packageIn(dir, name);
      if (above !== null) return { dir: above, version: versionOf(above), workspaceChild: null };
    }
    const below = findInChildren(cwd, name);
    return below === null
      ? null
      : { dir: below.dir, version: versionOf(below.dir), workspaceChild: below.child };
  };

  const notInstalled = (name: string, variable: string): DesignSourceError =>
    new DesignSourceError(
      "source-unavailable",
      `@stackra/${name} is not installed above ${cwd} or in a child folder of it. Set ${variable} to the package ` +
        `folder (node_modules/@stackra/${name}).`,
    );

  const ui = (): PackageLocation => {
    const found = locate("ui", variables.ui);
    if (found === null) throw notInstalled("ui", variables.ui);
    return found;
  };

  const tokens = (): PackageLocation => {
    const found = locate("tokens", variables.tokens);
    if (found !== null) return found;
    // pnpm installs @stackra/tokens beside @stackra/ui in the store.
    if (fromEnv(variables.tokens) === null) {
      try {
        const own = ui();
        const beside = join(dirname(realpathSync(own.dir)), "tokens");
        if (isDirectory(beside))
          return { dir: beside, version: versionOf(beside), workspaceChild: own.workspaceChild };
      } catch {
        // No @stackra/ui either: the error below names the tokens variable.
      }
    }
    throw notInstalled("tokens", variables.tokens);
  };

  /** The `stackra-ui` skill folder: the variable, then the skill folders walking up, then under the home folder. */
  const skill = (): string => {
    const given = fromEnv(variables.skill);
    if (given !== null) return given;
    for (const dir of [...ancestors(cwd), home])
      for (const folder of DESIGN_SOURCE_LOOKUP.skillFolders) {
        const candidate = join(dir, folder);
        if (existsSync(join(candidate, DESIGN_SOURCE_LOOKUP.skillFile))) return candidate;
      }
    throw new DesignSourceError(
      "source-unavailable",
      `The stackra-ui skill is not installed above ${cwd} or in ${home} ` +
        `(${DESIGN_SOURCE_LOOKUP.skillFolders.join(", ")}). Set ${variables.skill} to its folder.`,
    );
  };

  return {
    cwd,
    components: () =>
      once("components", () => {
        const path =
          fromEnv(variables.contract) ?? join(skill(), DESIGN_SOURCE_LOOKUP.contractFile);
        const text = readText(
          path,
          "The components contract",
          `Set ${variables.contract} to the path of components.json.`,
        );
        const contract = parsed(path, text, (raw) => JSON.parse(raw) as UiContract);
        if (!Array.isArray(contract.components) || !Array.isArray(contract.meta?.categories))
          throw new DesignSourceError(
            "source-invalid",
            `${path} has no "components" array or no "meta.categories".`,
          );
        return contract;
      }),
    icons: () =>
      once("icons", () => {
        const location = ui();
        const hint = "The package must ship src/ (it does from 0.33).";
        const read = (file: string, what: string) => {
          const path = join(location.dir, file);
          return parsed(path, readText(path, what, hint), parseIconNames);
        };
        return {
          web: read(DESIGN_SOURCE_LOOKUP.webIcons, "The web icon registry"),
          native: read(DESIGN_SOURCE_LOOKUP.nativeIcons, "The native icon registry"),
          version: location.version,
          location,
        };
      }),
    tokens: () =>
      once("tokens", () => {
        const location = tokens();
        const path = join(location.dir, DESIGN_SOURCE_LOOKUP.webTheme);
        const css = readText(path, "The web theme file", `Check ${variables.tokens}.`);
        return { ...parseThemeTokens(css), version: location.version, location };
      }),
    rules: () =>
      once("rules", () => {
        const path = join(skill(), DESIGN_SOURCE_LOOKUP.skillFile);
        const text = readText(
          path,
          "SKILL.md",
          "The hard rules are read from the stackra-ui skill.",
        );
        return parsed(path, text, parseDesignRules);
      }),
  };
}
