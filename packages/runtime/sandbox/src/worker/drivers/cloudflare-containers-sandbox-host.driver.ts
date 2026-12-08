/**
 * Stackra file contract:
 * Purpose: `CloudflareContainersSandboxHostDriver`, the `cloudflare_containers` driver of `SandboxHost`, the
 *          production driver on the Workers target (ADR 0543 decision 3): each sandbox is one container sandbox
 *          Durable Object of the namespace bound as `sandbox.cloudflare.binding` (the Cloudflare Sandbox SDK's
 *          `Sandbox` class, which the Worker exports), named after the tenant and a fresh id. `create` sets the
 *          gateway's proxy environment and writes an owner marker; `exec` runs the argument vector as one quoted line
 *          under `timeout -s KILL`; files go through `base64` and the SDK's `writeFile`; `expose` answers the SDK's
 *          preview URL under `sandbox.cloudflare.previewHostname`; `snapshot` tars the work folder into the R2 bucket
 *          bound as `sandbox.cloudflare.snapshotBucket` under the tenant's prefix, and `restore` unpacks it into a
 *          new sandbox of the same tenant; `destroy` stops and deletes the container.
 * Boundary: Worker only (`cloudflare:workers`). A missing binding fails the boot with a `TypeError` naming it. The
 *           container class must have no direct internet (`enableInternet = false`) and reach only the egress gateway;
 *           the driver sets the proxy environment and the conformance suite's `host.no-direct-network` case proves the
 *           fence in the Workers tier. Every call but `create` checks the owner marker, so a ref of another tenant (a
 *           different object name) is "not found". Output is not streamed: `onOutput` gets each stream as one chunk
 *           when the command ends. Placement is Cloudflare's; a deployment binds this driver only for regions whose
 *           residency it meets (ADR 0543 decision 7), with a jurisdiction-restricted snapshot bucket.
 * Runtime: worker
 * Governing contract: ADR 0543 (decisions 2 to 5 and 7); ADR 0542 (decisions 4 and 5).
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
import type { SandboxConfig } from "#config/sandbox.config";
import { LIST_FOLDER_SCRIPT } from "#core/constants/list-folder-script.constant";
import { SandboxHostFailedError } from "#core/errors/sandbox-host-failed.error";
import { SandboxHostNotFoundError } from "#core/errors/sandbox-host-not-found.error";
import { base64Bytes } from "#core/functions/base64-bytes.function";
import { bytesBase64 } from "#core/functions/bytes-base64.function";
import { parseFolderListing } from "#core/functions/parse-folder-listing.function";
import { requireEgressProxy } from "#core/functions/require-egress-proxy.function";
import { shellQuote } from "#core/functions/shell-quote.function";
import { workerBinding } from "#worker/functions/worker-binding.function";
import type { CloudflareSandboxStubLike } from "#worker/types/cloudflare-sandbox-stub-like.type";
import type { SandboxNamespaceLike } from "#worker/types/sandbox-namespace-like.type";
import type { SnapshotBucketLike } from "#worker/types/snapshot-bucket-like.type";

/** The owner marker inside a sandbox: its tenant id. */
const OWNER_FILE = "/etc/stackra-owner";

/** Where a snapshot's tarball is staged inside the sandbox. */
const STAGED = "/tmp/stackra-snapshot.tgz";

/** The time limit of a file or snapshot command, in milliseconds. */
const FILE_MS = 300_000;

/**
 * Sandboxes on Cloudflare Containers.
 *
 * @example
 * // wrangler.jsonc: a Durable Object binding SANDBOX for the exported Sandbox class, an R2 binding SANDBOX_SNAPSHOTS
 * // runway.yaml: config.sandbox = { host: cloudflare_containers, cloudflare: { previewHostname: run.example.com } }
 */
export class CloudflareContainersSandboxHostDriver extends Driver(SandboxHost) {
  /** The sandbox class's namespace. */
  private readonly namespace: SandboxNamespaceLike;

  /** The snapshot bucket. */
  private readonly bucket: SnapshotBucketLike;

  /** The work folder and the preview hostname. */
  private readonly config: SandboxConfig;

  /**
   * @param config - `sandbox.cloudflare` names the bindings, the work folder and the preview hostname.
   * @throws TypeError when the Worker has no sandbox namespace or snapshot bucket under the configured names.
   */
  constructor(config: SandboxConfig) {
    super();
    const { binding, snapshotBucket } = config.cloudflare;
    const namespace = workerBinding(binding) as Partial<SandboxNamespaceLike> | undefined;
    if (typeof namespace?.idFromName !== "function" || typeof namespace.get !== "function")
      throw new TypeError(
        `The cloudflare_containers sandbox driver needs the Sandbox Durable Object namespace bound as ${binding}: ` +
          "export the Sandbox class from the Worker entry, bind it, or set sandbox.cloudflare.binding",
      );
    const bucket = workerBinding(snapshotBucket) as Partial<SnapshotBucketLike> | undefined;
    if (typeof bucket?.put !== "function" || typeof bucket.get !== "function")
      throw new TypeError(
        `The cloudflare_containers sandbox driver needs the snapshot R2 bucket bound as ${snapshotBucket}: ` +
          "bind it, or set sandbox.cloudflare.snapshotBucket",
      );
    this.namespace = namespace as SandboxNamespaceLike;
    this.bucket = bucket as SnapshotBucketLike;
    this.config = config;
  }

  /** Implements `SandboxHost.create`, documented there. */
  async create(spec: SandboxSpec): Promise<SandboxRef> {
    return this.open(spec);
  }

  /** Implements `SandboxHost.exec`, documented there. */
  async exec(ref: SandboxRef, request: SandboxExecRequest): Promise<SandboxExecResult> {
    const stub = await this.owned(ref);
    const seconds = Math.max(1, Math.ceil(request.timeoutMs / 1000));
    let line = shellQuote(["timeout", "-s", "KILL", `${seconds}s`, ...request.command]);
    if (request.stdin !== undefined) line = `printf %s ${shellQuote([request.stdin])} | ${line}`;
    const started = Date.now();
    const result = await this.run(stub, "exec", line, {
      ...(request.cwd === undefined ? {} : { cwd: request.cwd }),
      ...(request.env === undefined ? {} : { env: request.env }),
      timeout: request.timeoutMs + 5000,
    });
    const durationMs = Date.now() - started;
    if (result.stdout !== "") request.onOutput?.({ stream: "stdout", text: result.stdout });
    if (result.stderr !== "") request.onOutput?.({ stream: "stderr", text: result.stderr });
    return {
      exitCode: result.exitCode,
      stdout: result.stdout,
      stderr: result.stderr,
      durationMs,
      timedOut: result.exitCode === 137 && durationMs >= request.timeoutMs,
    };
  }

  /** Implements `SandboxHost.readFile`, documented there. */
  async readFile(ref: SandboxRef, path: string): Promise<Uint8Array> {
    const stub = await this.owned(ref);
    const result = await this.run(stub, "readFile", shellQuote(["base64", "--", path]), {
      timeout: FILE_MS,
    });
    if (result.exitCode !== 0) throw SandboxHostNotFoundError.create({ what: "file", id: path });
    return base64Bytes(result.stdout);
  }

  /** Implements `SandboxHost.writeFile`, documented there. */
  async writeFile(ref: SandboxRef, path: string, data: Uint8Array | string): Promise<void> {
    const stub = await this.owned(ref);
    const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
    const folder = await this.run(
      stub,
      "writeFile",
      shellQuote(["sh", "-c", 'mkdir -p "$(dirname "$1")"', "sh", path]),
      {
        timeout: FILE_MS,
      },
    );
    if (folder.exitCode !== 0) throw this.failed("writeFile", folder.stderr);
    try {
      await stub.writeFile(path, bytesBase64(bytes), { encoding: "base64" });
    } catch (error) {
      throw SandboxHostFailedError.create(
        { driver: "cloudflare_containers", operation: "writeFile" },
        { cause: error },
      );
    }
  }

  /** Implements `SandboxHost.listFiles`, documented there. */
  async listFiles(ref: SandboxRef, path: string): Promise<SandboxFileEntry[]> {
    const stub = await this.owned(ref);
    const line = shellQuote(["sh", "-c", LIST_FOLDER_SCRIPT, "sh", path]);
    const result = await this.run(stub, "listFiles", line, { timeout: FILE_MS });
    if (result.exitCode === 2) throw SandboxHostNotFoundError.create({ what: "file", id: path });
    if (result.exitCode !== 0) throw this.failed("listFiles", result.stderr);
    return parseFolderListing(result.stdout);
  }

  /** Implements `SandboxHost.expose`, documented there. */
  async expose(ref: SandboxRef, port: number): Promise<SandboxExposedPort> {
    const stub = await this.owned(ref);
    const hostname = this.config.cloudflare.previewHostname;
    if (hostname === "") throw this.failed("expose", "sandbox.cloudflare.previewHostname is unset");
    try {
      const { url } = await stub.exposePort(port, { hostname });
      return { port, upstream: url };
    } catch (error) {
      throw SandboxHostFailedError.create(
        { driver: "cloudflare_containers", operation: "expose" },
        { cause: error },
      );
    }
  }

  /** Implements `SandboxHost.snapshot`, documented there. */
  async snapshot(ref: SandboxRef): Promise<SandboxSnapshotRef> {
    const stub = await this.owned(ref);
    const { workdir } = this.config.cloudflare;
    const packed = await this.run(
      stub,
      "snapshot",
      shellQuote(["tar", "-czf", STAGED, "-C", workdir, "."]),
      {
        timeout: FILE_MS,
      },
    );
    if (packed.exitCode !== 0) throw this.failed("snapshot", packed.stderr);
    const read = await this.run(stub, "snapshot", shellQuote(["base64", "--", STAGED]), {
      timeout: FILE_MS,
    });
    if (read.exitCode !== 0) throw this.failed("snapshot", read.stderr);
    const snapshot: SandboxSnapshotRef = {
      id: `${ref.scopeId}/${ref.id}/${crypto.randomUUID()}.tgz`,
      sandboxId: ref.id,
      scopeId: ref.scopeId,
      region: ref.region,
    };
    await this.bucket.put(snapshot.id, base64Bytes(read.stdout), {
      customMetadata: { scopeId: ref.scopeId, sandboxId: ref.id, region: ref.region },
    });
    return snapshot;
  }

  /** Implements `SandboxHost.restore`, documented there. */
  async restore(snapshot: SandboxSnapshotRef, spec: SandboxSpec): Promise<SandboxRef> {
    const object = await this.bucket.get(snapshot.id);
    if (object === null || object.customMetadata?.["scopeId"] !== spec.scopeId)
      throw SandboxHostNotFoundError.create({ what: "snapshot", id: snapshot.id });
    const tarball = new Uint8Array(await object.arrayBuffer());
    const ref = await this.open(spec);
    const stub = this.stubOf(ref);
    try {
      await stub.writeFile(STAGED, bytesBase64(tarball), { encoding: "base64" });
    } catch (error) {
      await this.destroy(ref);
      throw SandboxHostFailedError.create(
        { driver: "cloudflare_containers", operation: "restore" },
        { cause: error },
      );
    }
    const { workdir } = this.config.cloudflare;
    const unpacked = await this.run(
      stub,
      "restore",
      shellQuote(["tar", "-xzf", STAGED, "-C", workdir]),
      {
        timeout: FILE_MS,
      },
    );
    if (unpacked.exitCode !== 0) {
      await this.destroy(ref);
      throw this.failed("restore", unpacked.stderr);
    }
    return ref;
  }

  /** Implements `SandboxHost.destroy`, documented there. */
  async destroy(ref: SandboxRef): Promise<void> {
    try {
      await this.stubOf(ref).destroy();
    } catch {
      // Destroying a sandbox that is already gone does nothing (the port's rule).
    }
  }

  /** Opens a new sandbox for `spec`: the proxy environment, the work folder and the owner marker. */
  private async open(spec: SandboxSpec): Promise<SandboxRef> {
    const proxy = requireEgressProxy("cloudflare_containers", spec);
    const ref: SandboxRef = {
      id: crypto.randomUUID(),
      scopeId: spec.scopeId,
      taskId: spec.taskId,
      region: spec.region,
    };
    const stub = this.stubOf(ref);
    try {
      await stub.setEnvVars({ ...spec.env, ...proxy });
    } catch (error) {
      throw SandboxHostFailedError.create(
        { driver: "cloudflare_containers", operation: "create" },
        { cause: error },
      );
    }
    const { workdir } = this.config.cloudflare;
    const marked = await this.run(
      stub,
      "create",
      shellQuote([
        "sh",
        "-c",
        'mkdir -p "$1" && printf %s "$2" > "$3"',
        "sh",
        workdir,
        spec.scopeId,
        OWNER_FILE,
      ]),
      { timeout: FILE_MS },
    );
    if (marked.exitCode !== 0) {
      await this.destroy(ref);
      throw this.failed("create", marked.stderr);
    }
    return ref;
  }

  /** The stub of `ref`'s object, named after its tenant and id, so another tenant's ref names another object. */
  private stubOf(ref: SandboxRef): CloudflareSandboxStubLike {
    return this.namespace.get(this.namespace.idFromName(`${ref.scopeId}/${ref.id}`));
  }

  /**
   * The stub of `ref` once its owner marker says it is the ref's tenant's.
   *
   * @throws SandboxHostNotFoundError when it is not (a destroyed or never created sandbox has no marker).
   */
  private async owned(ref: SandboxRef): Promise<CloudflareSandboxStubLike> {
    const stub = this.stubOf(ref);
    let owner: string;
    try {
      const result = await stub.exec(shellQuote(["cat", OWNER_FILE]), { timeout: FILE_MS });
      owner = result.exitCode === 0 ? result.stdout.trim() : "";
    } catch {
      owner = "";
    }
    if (owner !== ref.scopeId) {
      // The object name holds the tenant, so an object with no marker was never created or was destroyed: asking it
      // started a container, which is stopped again here.
      await stub.destroy().catch(() => undefined);
      throw SandboxHostNotFoundError.create({ what: "sandbox", id: ref.id });
    }
    return stub;
  }

  /** One shell line through the stub; an RPC failure is `SandboxHostFailedError`. */
  private async run(
    stub: CloudflareSandboxStubLike,
    operation: string,
    line: string,
    options: {
      readonly cwd?: string;
      readonly env?: Readonly<Record<string, string>>;
      readonly timeout: number;
    },
  ): Promise<{ readonly stdout: string; readonly stderr: string; readonly exitCode: number }> {
    try {
      return await stub.exec(line, options);
    } catch (error) {
      throw SandboxHostFailedError.create(
        { driver: "cloudflare_containers", operation },
        { cause: error },
      );
    }
  }

  /** The refusal of a failed command. */
  private failed(operation: string, message: string): SandboxHostFailedError {
    return SandboxHostFailedError.create(
      { driver: "cloudflare_containers", operation },
      { cause: new Error(message.trim().slice(0, 500)) },
    );
  }
}
