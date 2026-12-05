/**
 * Stackra file contract:
 * Purpose: `openEncoreMcp(root, version)`, the client end of the engine's local tools server (`mcp run`, with the app id
 *          when the app file names one), initialized and ready for `tools/list` and `tools/call`, so `stackra mcp` can
 *          proxy calling endpoints, reading traces and querying the local databases.
 *          The server starts in the folder that holds the app file `stackra gen` wrote (V15), because the engine finds
 *          its app from its working directory and gen refuses an app file at the repository root (`encore_app_stray`).
 *          The app id is read from that generated app file, never from the runway file (release 0.34.0 removed the
 *          engine block there); an empty or missing id leaves `--app` out, and the engine then serves the app of its
 *          working directory (checked by hand against engine 1.58.10: it lists its tools; at the repository root,
 *          with no id, it stops with "no encore.app found").
 *          Where the app file is looked for: `<root>/services` itself, then its member folders, then their
 *          sub-folders, one level after the other and each level in name order; the first folder holding the file
 *          wins, so a repository with several apps gets the first (the proxy serves one). Dot folders, `node_modules`,
 *          `encore.gen` and `stackra-encore` are skipped, and a symbolic link is never followed (a linked member, or a
 *          linked `services` folder, is not searched), so the search cannot leave the repository through a link. The
 *          repository root itself is never searched.
 * Boundary: resolves `null` when the server cannot start, and every such path writes one line on standard error that
 *           starts `stackra mcp: the local engine tools are unavailable:` and says why and, where it helps, what to do,
 *           never naming the engine: gen has not written the app file (the line names the `services` folder and says to
 *           run `stackra gen`), the app file cannot be read, the engine binary is missing, or the handshake fails or
 *           takes longer than ten seconds. The local tools still work in every case.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: call actions, read traces, query the local database); R-29 (`stackra mcp`
 *                     proxies the local engine tools); ADR 0091 (decision 2: the app file is generated at the service
 *                     member's root, or shared by members inside an existing app); ADR 0296 (the root runway holds no
 *                     engine block from 0.34.0).
 */
import { spawn } from "node:child_process";
import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { MCP_PROTOCOL_VERSIONS } from "#node/constants/mcp-protocol-versions.constant";
import { connectMcp } from "#node/functions/connect-mcp.function";
import type { McpPeer } from "#node/types/mcp-peer.type";

/** How long the engine handshake may take. */
const HANDSHAKE_MS = 10_000;

/** The app file gen writes, and the folder under the repository root that holds the services. */
const APP_FILE = "encore.app";
const SERVICES = "services";

/** Folders gen and the engine own below a service, never members: nothing to look in. */
const SKIPPED = new Set(["node_modules", "encore.gen", "stackra-encore"]);

/** Whether `path` is a real folder: `lstat` does not follow a link, so a symbolic link to a folder is not one. */
function isRealFolder(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** The sub-folders of `folder` a member can live in, sorted; none when it is missing or is a link. */
const children = (folder: string): string[] =>
  isRealFolder(folder)
    ? readdirSync(folder, { withFileTypes: true })
        // `Dirent.isDirectory()` is false for a link, which keeps the search inside the repository.
        .filter(
          (entry) => entry.isDirectory() && !entry.name.startsWith(".") && !SKIPPED.has(entry.name),
        )
        .map((entry) => join(folder, entry.name))
        // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
        .sort()
    : [];

/**
 * The folder where gen wrote the app file, or `undefined` when there is none (gen has not run, or the services live
 * somewhere this search does not look). A member that is a service holds its own file at its root; members inside an
 * existing app share the file of the app folder above them, so `services` itself, then its members, then theirs, are
 * looked in, level by level.
 * shortcut: first match wins; a repository with several apps gets the first in that order (the proxy serves one).
 */
function appFolder(root: string): string | undefined {
  const services = join(root, SERVICES);
  const members = children(services);
  return [services, ...members, ...members.flatMap(children)].find((folder) =>
    existsSync(join(folder, APP_FILE)),
  );
}

/**
 * The app id the app file names, or `""` when it names none (the starter's file has `"id": ""`).
 * The file is JSON, but an authored one may carry comments, so a file that does not parse is read for its `"id"` key.
 */
function appId(file: string): string {
  const text = readFileSync(file, "utf8");
  try {
    const id = (JSON.parse(text) as { id?: unknown }).id;
    return typeof id === "string" ? id.trim() : "";
  } catch {
    return /"id"\s*:\s*"([^"]*)"/.exec(text)?.[1]?.trim() ?? "";
  }
}

/** One line on standard error saying why the tools are unavailable; the line names no engine. */
const unavailable = (why: string): void => {
  process.stderr.write(`stackra mcp: the local engine tools are unavailable: ${why}\n`);
};

/**
 * The initialized engine tools server of the repository at `root`, or `null` (with one line saying why).
 *
 * @param root - the repository root; the server starts in the folder under `<root>/services` that holds the app file gen
 *        wrote, and the app id comes from that file.
 * @param version - the client version reported to the engine.
 * @example
 * const encore = await openEncoreMcp(process.cwd(), "1.0.0");
 * await encore?.request("tools/list");
 */
export async function openEncoreMcp(root: string, version: string): Promise<McpPeer | null> {
  try {
    // The app file lives where gen wrote it, not at the repository root where gen refuses one.
    const folder = appFolder(root);
    if (folder === undefined) {
      unavailable(
        `no app file found under ${join(root, SERVICES)}; run \`stackra gen\` to write it ` +
          "(links are not followed, and a service outside that folder is not searched)",
      );
      return null;
    }
    // An empty id is the starter's own file: leave `--app` out and the engine serves the app of the folder.
    let id: string;
    try {
      id = appId(join(folder, APP_FILE));
    } catch (error) {
      // The error's own text carries the file's path, which names the engine's file; the code and folder say enough.
      unavailable(
        `the app file in ${folder} cannot be read (${(error as NodeJS.ErrnoException).code ?? "unreadable"})`,
      );
      return null;
    }

    // Note: a later change routes the binary named here through the pinned engine resolver (core 0.34.0).
    const child = spawn("encore", ["mcp", "run", ...(id === "" ? [] : [`--app=${id}`])], {
      cwd: folder,
      stdio: ["pipe", "pipe", "inherit"],
    });
    const peer = connectMcp(child.stdout, child.stdin);
    child.on("error", () => peer.close());
    child.on("exit", () => peer.close());
    void peer.closed.then(() => child.kill());

    // Closing fails the waiting `initialize`, so a silent engine cannot hold the server.
    const timer = setTimeout(() => peer.close(), HANDSHAKE_MS);
    try {
      await peer.request("initialize", {
        protocolVersion: MCP_PROTOCOL_VERSIONS[0],
        capabilities: {},
        clientInfo: { name: "stackra", version },
      });
    } finally {
      clearTimeout(timer);
    }
    peer.notify("notifications/initialized");
    return peer;
  } catch (error) {
    unavailable((error as Error).message);
    return null;
  }
}
