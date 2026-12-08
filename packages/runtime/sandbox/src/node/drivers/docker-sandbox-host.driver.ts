/**
 * Stackra file contract:
 * Purpose: `DockerSandboxHostDriver`, the `docker` driver of `SandboxHost`: each sandbox is a container started from
 *          the spec's image on `sandbox.docker.network`, an internal Docker network whose only way out is the egress
 *          gateway, with the gateway's proxy environment set. `exec` is `docker exec` with streamed output under a
 *          time limit (the command runs under `timeout -s KILL` in the container, and the client is killed too);
 *          files go through `cat` and `sh` inside the container (binary-safe); `expose` answers the container's
 *          address on that network for the platform's proxy; `snapshot` is `docker commit` to an image labelled with
 *          the tenant, and `restore` starts from it; `destroy` is `docker rm -f`.
 * Boundary: node only (the docker CLI, `sandbox.docker.binary`). For local runs, the conformance suite and CI, never
 *           tenant work in production (ADR 0543 decision 3): a container shares the host's kernel. `create` refuses
 *           unless the network exists and is `--internal` (no route out but the gateway attached to it) and the spec
 *           names the gateway. Every call checks the container's `stackra.scope` label against the ref, so another
 *           tenant's sandbox is "not found"; the check fails closed: only a container named `stackra-sbx-…` is ever
 *           inspected (never an image, a network or the host's other containers), and an empty tenant matches
 *           nothing, since an unlabelled container reads back an empty label. The size class is not applied here
 *           (local runs).
 * Runtime: node
 * Governing contract: ADR 0543 (decisions 2 to 5); ADR 0287 (decision 2, as amended: Docker for local runs).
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
import { parseFolderListing } from "#core/functions/parse-folder-listing.function";
import { requireEgressProxy } from "#core/functions/require-egress-proxy.function";
import { runDocker } from "#node/functions/run-docker.function";

/** The label that names a sandbox's tenant on its container and on its snapshot images. */
const SCOPE_LABEL = "stackra.scope";

/**
 * The name prefix of every container this driver starts. A ref whose id lacks it is never looked up, so a ref can
 * never name one of the host's other containers (the gateway, a database) or match a container by an id prefix.
 */
const CONTAINER_PREFIX = "stackra-sbx-";

/** The time limit of a docker call that is not a sandbox command. */
const CALL_MS = 120_000;

/** Writes standard input to `$1`, creating its folder. */
const WRITE_SCRIPT = 'mkdir -p "$(dirname "$1")" && cat > "$1"';

/**
 * Sandboxes as local Docker containers.
 *
 * @example
 * // runway.yaml (a local or CI environment): config.sandbox.host = docker
 * // docker network create --internal stackra-sandbox-egress   (and attach the egress gateway to it)
 */
export class DockerSandboxHostDriver extends Driver(SandboxHost) {
  /** The CLI, the network and the work folder. */
  private readonly config: SandboxConfig;

  /**
   * @param config - `sandbox.docker`: the CLI, the network and the work folder.
   */
  constructor(config: SandboxConfig) {
    super();
    this.config = config;
  }

  /** Implements `SandboxHost.create`, documented there. */
  async create(spec: SandboxSpec): Promise<SandboxRef> {
    return this.start(spec, spec.image, "create");
  }

  /** Implements `SandboxHost.exec`, documented there. */
  async exec(ref: SandboxRef, request: SandboxExecRequest): Promise<SandboxExecResult> {
    await this.owned(ref);
    const seconds = Math.max(1, Math.ceil(request.timeoutMs / 1000));
    const env = Object.entries(request.env ?? {}).flatMap(([name, value]) => [
      "-e",
      `${name}=${value}`,
    ]);
    const started = Date.now();
    const result = await runDocker(
      this.config.docker.binary,
      [
        "exec",
        "-i",
        ...(request.cwd === undefined ? [] : ["-w", request.cwd]),
        ...env,
        ref.id,
        "timeout",
        "-s",
        "KILL",
        `${seconds}s`,
        ...request.command,
      ],
      {
        ...(request.stdin === undefined ? {} : { stdin: request.stdin }),
        // The container's own `timeout` kills the command; the client limit is the backstop a little after it.
        timeoutMs: request.timeoutMs + 5000,
        ...(request.onOutput === undefined ? {} : { onOutput: request.onOutput }),
      },
    );
    const durationMs = Date.now() - started;
    const timedOut = result.timedOut || (result.code === 137 && durationMs >= request.timeoutMs);
    return {
      exitCode: result.code,
      stdout: result.stdout.toString("utf8"),
      stderr: result.stderr,
      durationMs,
      timedOut,
    };
  }

  /** Implements `SandboxHost.readFile`, documented there. */
  async readFile(ref: SandboxRef, path: string): Promise<Uint8Array> {
    await this.owned(ref);
    const result = await this.docker(["exec", ref.id, "cat", "--", path]);
    if (result.code !== 0) throw SandboxHostNotFoundError.create({ what: "file", id: path });
    return new Uint8Array(result.stdout);
  }

  /** Implements `SandboxHost.writeFile`, documented there. */
  async writeFile(ref: SandboxRef, path: string, data: Uint8Array | string): Promise<void> {
    await this.owned(ref);
    const result = await this.docker(
      ["exec", "-i", ref.id, "sh", "-c", WRITE_SCRIPT, "sh", path],
      data,
    );
    if (result.code !== 0) throw this.failed("writeFile", result.stderr);
  }

  /** Implements `SandboxHost.listFiles`, documented there. */
  async listFiles(ref: SandboxRef, path: string): Promise<SandboxFileEntry[]> {
    await this.owned(ref);
    const result = await this.docker(["exec", ref.id, "sh", "-c", LIST_FOLDER_SCRIPT, "sh", path]);
    if (result.code === 2) throw SandboxHostNotFoundError.create({ what: "file", id: path });
    if (result.code !== 0) throw this.failed("listFiles", result.stderr);
    return parseFolderListing(result.stdout.toString("utf8"));
  }

  /** Implements `SandboxHost.expose`, documented there. */
  async expose(ref: SandboxRef, port: number): Promise<SandboxExposedPort> {
    await this.owned(ref);
    // The platform's proxy is attached to the sandbox network, where the container's name resolves.
    return { port, upstream: `http://${ref.id}:${port}` };
  }

  /** Implements `SandboxHost.snapshot`, documented there. */
  async snapshot(ref: SandboxRef): Promise<SandboxSnapshotRef> {
    await this.owned(ref);
    const image = `stackra-sandbox-snapshot:${ref.id}-${crypto.randomUUID().slice(0, 8)}`;
    const result = await this.docker([
      "commit",
      "--change",
      `LABEL ${SCOPE_LABEL}=${ref.scopeId}`,
      ref.id,
      image,
    ]);
    if (result.code !== 0) throw this.failed("snapshot", result.stderr);
    return { id: image, sandboxId: ref.id, scopeId: ref.scopeId, region: ref.region };
  }

  /** Implements `SandboxHost.restore`, documented there. */
  async restore(snapshot: SandboxSnapshotRef, spec: SandboxSpec): Promise<SandboxRef> {
    // An image with no tenant label reads back "", so an empty tenant would match any image on the host.
    if (spec.scopeId === "")
      throw SandboxHostNotFoundError.create({ what: "snapshot", id: snapshot.id });
    const label = await this.docker([
      "image",
      "inspect",
      "-f",
      `{{ index .Config.Labels "${SCOPE_LABEL}" }}`,
      snapshot.id,
    ]);
    if (label.code !== 0 || label.stdout.toString("utf8").trim() !== spec.scopeId)
      throw SandboxHostNotFoundError.create({ what: "snapshot", id: snapshot.id });
    return this.start(spec, snapshot.id, "restore");
  }

  /** Implements `SandboxHost.destroy`, documented there. */
  async destroy(ref: SandboxRef): Promise<void> {
    const scope = await this.scopeOf(ref.id);
    // Fails closed like `owned`: an empty tenant or a foreign container is left alone.
    if (ref.scopeId === "" || scope !== ref.scopeId) return;
    await this.docker(["rm", "-f", ref.id]);
  }

  /** Starts a sandbox for `spec` from `image`, on the fenced network. */
  private async start(spec: SandboxSpec, image: string, operation: string): Promise<SandboxRef> {
    const proxy = requireEgressProxy("docker", spec);
    // A container with an empty label could never be told apart from the host's unlabelled ones.
    if (spec.scopeId === "") throw this.failed(operation, "the spec names no tenant (scopeId)");
    const { network, workdir } = this.config.docker;
    const internal = await this.docker(["network", "inspect", "-f", "{{.Internal}}", network]);
    if (internal.code !== 0 || internal.stdout.toString("utf8").trim() !== "true")
      throw this.failed(
        operation,
        `network ${network} is missing or not --internal, so the sandbox cannot be fenced`,
      );
    const id = `${CONTAINER_PREFIX}${crypto.randomUUID()}`;
    const env = Object.entries({ ...spec.env, ...proxy }).flatMap(([name, value]) => [
      "-e",
      `${name}=${value}`,
    ]);
    const result = await this.docker([
      "run",
      "-d",
      "--name",
      id,
      "--hostname",
      "sandbox",
      "--network",
      network,
      "--label",
      `${SCOPE_LABEL}=${spec.scopeId}`,
      "--label",
      `stackra.task=${spec.taskId}`,
      "--workdir",
      workdir,
      ...env,
      "--entrypoint",
      "sh",
      image,
      "-c",
      `mkdir -p ${workdir} && exec sleep infinity`,
    ]);
    if (result.code !== 0) throw this.failed(operation, result.stderr);
    return { id, scopeId: spec.scopeId, taskId: spec.taskId, region: spec.region };
  }

  /**
   * The tenant label of sandbox container `id`, or `undefined` when there is no such container or `id` is not one of
   * this driver's names. `container inspect` (not plain `inspect`) so an image or a network of that name never answers.
   */
  private async scopeOf(id: string): Promise<string | undefined> {
    if (!id.startsWith(CONTAINER_PREFIX)) return undefined;
    const result = await this.docker([
      "container",
      "inspect",
      "-f",
      `{{ index .Config.Labels "${SCOPE_LABEL}" }}`,
      id,
    ]);
    return result.code === 0 ? result.stdout.toString("utf8").trim() : undefined;
  }

  /**
   * Checks that `ref` is a live container of its tenant.
   *
   * @throws SandboxHostNotFoundError when it is not.
   */
  private async owned(ref: SandboxRef): Promise<void> {
    if (ref.scopeId === "" || (await this.scopeOf(ref.id)) !== ref.scopeId)
      throw SandboxHostNotFoundError.create({ what: "sandbox", id: ref.id });
  }

  /** One docker call that is not a sandbox command. */
  private docker(args: readonly string[], stdin?: Uint8Array | string) {
    return runDocker(this.config.docker.binary, args, {
      timeoutMs: CALL_MS,
      ...(stdin === undefined ? {} : { stdin }),
    });
  }

  /** The refusal of a failed docker call. */
  private failed(operation: string, message: string): SandboxHostFailedError {
    return SandboxHostFailedError.create(
      { driver: "docker", operation },
      { cause: new Error(message.trim().slice(0, 500)) },
    );
  }
}
