/**
 * Stackra file contract:
 * Purpose: `MemorySandboxHostDriver`, the `memory` driver of `SandboxHost`: sandboxes as in-process filesystems with a
 *          tiny command set, so unit tests of code that uses the port (and the conformance suite itself) run with no
 *          container. Commands: `echo`, `cat <file>`, `pwd`, `env`, `true`, `false`, `exit <n>`, `sleep <seconds>`,
 *          `ls <folder>`; anything else exits 127 ("command not found"), so it has no network at all; `define` adds a
 *          command for a test.
 * Boundary: nothing survives the instance and nothing is isolated from the host process: never bound for tenant work
 *           (Runway refuses nothing here; ADR 0543 decision 3 names the production drivers). It keeps the port's
 *           rules: each sandbox has its own files, another tenant's sandbox or snapshot is "not found", a destroyed
 *           sandbox is gone, creation needs the egress gateway, and the time limit kills `sleep` (exit 137,
 *           `timedOut`). Paths are absolute; `/workspace` is the default working folder.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decisions 2 to 5); ADR 0266 (memory drivers first); ADR 0269 (fakes are real drivers).
 */
import { Driver } from "@stackra/container";

import { SandboxHost } from "#contracts/index";
import type {
  SandboxExecRequest,
  SandboxExecResult,
  SandboxExposedPort,
  SandboxFileEntry,
  SandboxRef,
  SandboxSnapshotRef,
  SandboxSpec,
} from "#contracts/index";
import { SandboxHostNotFoundError } from "#core/errors/sandbox-host-not-found.error";
import { requireEgressProxy } from "#core/functions/require-egress-proxy.function";

/** The working folder a command runs in when the request names none. */
const WORKDIR = "/workspace";

/** One in-memory sandbox. */
type MemorySandbox = {
  readonly ref: SandboxRef;
  readonly env: Readonly<Record<string, string>>;
  readonly files: Map<string, Uint8Array>;
};

/** What a memory command returns. */
type CommandOutcome = {
  readonly exitCode: number;
  readonly stdout?: string;
  readonly stderr?: string;
};

/** A memory command: the arguments after its name, the sandbox and the request. */
type MemoryCommand = (
  args: readonly string[],
  sandbox: MemorySandbox,
  request: SandboxExecRequest,
) => CommandOutcome | Promise<CommandOutcome>;

/** `path` without a trailing slash (the root stays `/`). */
const trim = (path: string): string => (path.length > 1 ? path.replace(/\/+$/, "") : path);

/** Resolves after `ms` milliseconds. */
const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Sandboxes in memory.
 *
 * @example
 * const host = new MemorySandboxHostDriver();
 * host.define("pnpm", () => ({ exitCode: 0, stdout: "ok\n" }));
 */
export class MemorySandboxHostDriver extends Driver(SandboxHost) {
  /** The live sandboxes by id. */
  private readonly sandboxes = new Map<string, MemorySandbox>();

  /** The snapshots by id, with the tenant they belong to. */
  private readonly snapshots = new Map<
    string,
    { readonly ref: SandboxSnapshotRef; readonly files: Map<string, Uint8Array> }
  >();

  /** The command set, by name. */
  private readonly commands = new Map<string, MemoryCommand>([
    ["echo", (args) => ({ exitCode: 0, stdout: `${args.join(" ")}\n` })],
    ["true", () => ({ exitCode: 0 })],
    ["false", () => ({ exitCode: 1 })],
    ["exit", (args) => ({ exitCode: Number(args[0] ?? 0) })],
    ["pwd", (_args, _sandbox, request) => ({ exitCode: 0, stdout: `${request.cwd ?? WORKDIR}\n` })],
    [
      "env",
      (_args, sandbox, request) => ({
        exitCode: 0,
        stdout: Object.entries({ ...sandbox.env, ...request.env })
          .map(([name, value]) => `${name}=${value}\n`)
          .join(""),
      }),
    ],
    [
      "cat",
      (args, sandbox) => {
        const file = sandbox.files.get(args[0] ?? "");
        return file === undefined
          ? { exitCode: 1, stderr: `cat: ${args[0] ?? ""}: No such file or directory\n` }
          : { exitCode: 0, stdout: new TextDecoder().decode(file) };
      },
    ],
    [
      "ls",
      (args, sandbox) => {
        const folder = trim(args[0] ?? WORKDIR);
        const entries = this.entriesOf(sandbox, folder);
        return entries === undefined
          ? { exitCode: 2, stderr: `ls: ${folder}: No such file or directory\n` }
          : {
              exitCode: 0,
              stdout: entries.map((entry) => `${entry.path.slice(folder.length + 1)}\n`).join(""),
            };
      },
    ],
    [
      "sleep",
      async (args) => {
        await wait(Number(args[0] ?? 0) * 1000);
        return { exitCode: 0 };
      },
    ],
  ]);

  /** The next sandbox and snapshot number. */
  private next = 0;

  /**
   * Adds or replaces a command, for a test.
   *
   * @param name - the program name the command vector starts with.
   * @param command - what it does.
   */
  define(name: string, command: MemoryCommand): this {
    this.commands.set(name, command);
    return this;
  }

  /** Implements `SandboxHost.create`, documented there. */
  async create(spec: SandboxSpec): Promise<SandboxRef> {
    return this.open(spec, new Map());
  }

  /** Implements `SandboxHost.exec`, documented there. */
  async exec(ref: SandboxRef, request: SandboxExecRequest): Promise<SandboxExecResult> {
    const sandbox = this.sandboxOf(ref);
    const started = Date.now();
    const [name = "", ...args] = request.command;
    const command = this.commands.get(name);
    const run: Promise<CommandOutcome> = command
      ? Promise.resolve(command(args, sandbox, request))
      : Promise.resolve({ exitCode: 127, stderr: `${name}: command not found\n` });
    const timedOut = Symbol("timedOut");
    let timer: ReturnType<typeof setTimeout> | undefined;
    const limit = new Promise<typeof timedOut>((resolve) => {
      timer = setTimeout(() => resolve(timedOut), request.timeoutMs);
    });
    const outcome = await Promise.race([run, limit]);
    clearTimeout(timer);
    const durationMs = Date.now() - started;
    if (outcome === timedOut)
      return { exitCode: 137, stdout: "", stderr: "", durationMs, timedOut: true };
    const { exitCode, stdout = "", stderr = "" } = outcome;
    if (stdout !== "") request.onOutput?.({ stream: "stdout", text: stdout });
    if (stderr !== "") request.onOutput?.({ stream: "stderr", text: stderr });
    return { exitCode, stdout, stderr, durationMs, timedOut: false };
  }

  /** Implements `SandboxHost.readFile`, documented there. */
  async readFile(ref: SandboxRef, path: string): Promise<Uint8Array> {
    const file = this.sandboxOf(ref).files.get(trim(path));
    if (file === undefined) throw SandboxHostNotFoundError.create({ what: "file", id: path });
    return file.slice();
  }

  /** Implements `SandboxHost.writeFile`, documented there. */
  async writeFile(ref: SandboxRef, path: string, data: Uint8Array | string): Promise<void> {
    const bytes = typeof data === "string" ? new TextEncoder().encode(data) : Uint8Array.from(data);
    this.sandboxOf(ref).files.set(trim(path), bytes);
  }

  /** Implements `SandboxHost.listFiles`, documented there. */
  async listFiles(ref: SandboxRef, path: string): Promise<SandboxFileEntry[]> {
    const entries = this.entriesOf(this.sandboxOf(ref), trim(path));
    if (entries === undefined) throw SandboxHostNotFoundError.create({ what: "file", id: path });
    return entries;
  }

  /** Implements `SandboxHost.expose`, documented there. */
  async expose(ref: SandboxRef, port: number): Promise<SandboxExposedPort> {
    const sandbox = this.sandboxOf(ref);
    return { port, upstream: `memory://${sandbox.ref.id}:${port}` };
  }

  /** Implements `SandboxHost.snapshot`, documented there. */
  async snapshot(ref: SandboxRef): Promise<SandboxSnapshotRef> {
    const sandbox = this.sandboxOf(ref);
    this.next += 1;
    const snapshot: SandboxSnapshotRef = {
      id: `memsnap_${this.next}`,
      sandboxId: sandbox.ref.id,
      scopeId: sandbox.ref.scopeId,
      region: sandbox.ref.region,
    };
    const files = new Map(
      [...sandbox.files].map(([path, bytes]) => [path, Uint8Array.from(bytes)]),
    );
    this.snapshots.set(snapshot.id, { ref: snapshot, files });
    return snapshot;
  }

  /** Implements `SandboxHost.restore`, documented there. */
  async restore(snapshot: SandboxSnapshotRef, spec: SandboxSpec): Promise<SandboxRef> {
    const kept = this.snapshots.get(snapshot.id);
    if (kept === undefined || kept.ref.scopeId !== spec.scopeId)
      throw SandboxHostNotFoundError.create({ what: "snapshot", id: snapshot.id });
    return this.open(
      spec,
      new Map([...kept.files].map(([path, bytes]) => [path, Uint8Array.from(bytes)])),
    );
  }

  /** Implements `SandboxHost.destroy`, documented there. */
  async destroy(ref: SandboxRef): Promise<void> {
    const sandbox = this.sandboxes.get(ref.id);
    if (sandbox !== undefined && sandbox.ref.scopeId === ref.scopeId) this.sandboxes.delete(ref.id);
  }

  /** Opens a sandbox for `spec` holding `files`. */
  private open(spec: SandboxSpec, files: Map<string, Uint8Array>): SandboxRef {
    const proxy = requireEgressProxy("memory", spec);
    this.next += 1;
    const ref: SandboxRef = {
      id: `memsbx_${this.next}`,
      scopeId: spec.scopeId,
      taskId: spec.taskId,
      region: spec.region,
    };
    this.sandboxes.set(ref.id, { ref, env: { ...spec.env, ...proxy }, files });
    return ref;
  }

  /** The live sandbox `ref` names, if it is the same tenant's. */
  private sandboxOf(ref: SandboxRef): MemorySandbox {
    const sandbox = this.sandboxes.get(ref.id);
    if (sandbox === undefined || sandbox.ref.scopeId !== ref.scopeId)
      throw SandboxHostNotFoundError.create({ what: "sandbox", id: ref.id });
    return sandbox;
  }

  /** The entries one level under `folder`, or `undefined` when no file lies under it. */
  private entriesOf(sandbox: MemorySandbox, folder: string): SandboxFileEntry[] | undefined {
    const prefix = folder === "/" ? "/" : `${folder}/`;
    const children = new Map<string, SandboxFileEntry>();
    for (const [path, bytes] of sandbox.files) {
      if (!path.startsWith(prefix)) continue;
      const [name = "", ...deeper] = path.slice(prefix.length).split("/");
      const child = `${prefix}${name}`;
      children.set(
        child,
        deeper.length === 0
          ? { path: child, kind: "file", size: bytes.byteLength }
          : { path: child, kind: "directory", size: 0 },
      );
    }
    if (children.size === 0) return undefined;
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
    return [...children.values()].sort((a, b) => (a.path < b.path ? -1 : 1));
  }
}
