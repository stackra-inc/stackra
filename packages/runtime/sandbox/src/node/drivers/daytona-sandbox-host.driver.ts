/**
 * Stackra file contract:
 * Purpose: `DaytonaSandboxHostDriver`, the `daytona` driver of `SandboxHost`, the managed fallback (ADR 0543 decision
 *          3): each sandbox is a Daytona sandbox created through its REST API (`sandbox.daytona.apiUrl`, the
 *          `SANDBOX_DAYTONA_API_KEY` secret) from a Daytona snapshot named by the spec's image, in the spec's region
 *          (`target`), labelled with the tenant and task, with its network blocked except the egress gateway's range
 *          (`networkAllowList` = `sandbox.daytona.egressCidr`) and the gateway's proxy environment. `exec` runs the
 *          argument vector as one quoted line through the toolbox's process API under `timeout -s KILL`; files go
 *          through `base64` and `sh` inside the sandbox; `expose` answers the sandbox's preview URL for the platform's
 *          proxy; `destroy` deletes it.
 * Boundary: web-standard (`fetch` only), so it runs on Node and on the Workers target (`runtimes`). Server only: it
 *           holds the API key, which goes in the `authorization` header and never in an error. `create` refuses when
 *           the key or the gateway range is unset (it cannot fence the sandbox) and waits until the sandbox is started.
 *           Every call checks the sandbox's `stackra.scope` label against the ref. Output is not streamed: Daytona's
 *           process API answers when the command ends, so `onOutput` gets one chunk then, and standard error comes
 *           merged into standard output. `snapshot` and `restore` refuse (`SandboxHostFailedError`): Daytona has no
 *           filesystem snapshot of a running sandbox in this API, so the conformance suite skips `host.snapshot` for
 *           this driver. A non-2xx answer or a network failure is `SandboxHostFailedError` (retryable).
 * Runtime: node
 * Governing contract: ADR 0543 (decisions 2 to 5 and 7); ADR 0542 (decision 5: drivers that also run on Workers).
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
import { parseFolderListing } from "#core/functions/parse-folder-listing.function";
import { requireEgressProxy } from "#core/functions/require-egress-proxy.function";
import { shellQuote } from "#core/functions/shell-quote.function";
import { writeFileCommands } from "#core/functions/write-file-commands.function";

/** How long `create` waits for a sandbox to start, and how often it asks. */
const START_MS = 180_000;
const POLL_MS = 1000;

/** The time limit of a file command. */
const FILE_MS = 120_000;

/** What Daytona answers for a sandbox, as far as this driver reads it. */
type DaytonaSandbox = {
  readonly id: string;
  readonly state?: string;
  readonly labels?: Readonly<Record<string, string>>;
};

/** Resolves after `ms` milliseconds. */
const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Sandboxes on Daytona.
 *
 * @example
 * // runway.yaml: config.sandbox = { host: daytona, daytona: { egressCidr: 203.0.113.10/32 } }; secret SANDBOX_DAYTONA_API_KEY
 */
export class DaytonaSandboxHostDriver extends Driver(SandboxHost, {
  runtimes: ["node", "worker"],
}) {
  /** The API, the key and the gateway range. */
  private readonly config: SandboxConfig;

  /**
   * @param config - `sandbox.daytona` and `sandbox.daytonaApiKey`.
   */
  constructor(config: SandboxConfig) {
    super();
    this.config = config;
  }

  /** Implements `SandboxHost.create`, documented there. */
  async create(spec: SandboxSpec): Promise<SandboxRef> {
    const proxy = requireEgressProxy("daytona", spec);
    const { egressCidr } = this.config.daytona;
    if (this.config.daytonaApiKey === "" || egressCidr === "")
      throw this.failed("create", "SANDBOX_DAYTONA_API_KEY or sandbox.daytona.egressCidr is unset");
    const created = (await this.call("create", "POST", "/sandbox", {
      snapshot: spec.image,
      target: spec.region,
      env: { ...spec.env, ...proxy },
      labels: {
        "stackra.scope": spec.scopeId,
        "stackra.task": spec.taskId,
        "stackra.size": spec.sizeClass,
      },
      public: false,
      networkBlockAll: false,
      networkAllowList: egressCidr,
    })) as DaytonaSandbox;
    const ref: SandboxRef = {
      id: created.id,
      scopeId: spec.scopeId,
      taskId: spec.taskId,
      region: spec.region,
    };
    const deadline = Date.now() + START_MS;
    let state = created.state;
    while (state !== "started") {
      if (state === "error" || state === "build_failed" || Date.now() > deadline) {
        await this.destroy(ref);
        throw this.failed("create", `the sandbox did not start (state ${state ?? "unknown"})`);
      }
      // oxlint-disable-next-line no-await-in-loop -- polls one sandbox until it starts, one request at a time
      await wait(POLL_MS);
      // oxlint-disable-next-line no-await-in-loop -- the same poll
      state = ((await this.call("create", "GET", `/sandbox/${ref.id}`)) as DaytonaSandbox).state;
    }
    return ref;
  }

  /** Implements `SandboxHost.exec`, documented there. */
  async exec(ref: SandboxRef, request: SandboxExecRequest): Promise<SandboxExecResult> {
    await this.owned(ref);
    const seconds = Math.max(1, Math.ceil(request.timeoutMs / 1000));
    const env = Object.entries(request.env ?? {}).map(([name, value]) => `${name}=${value}`);
    const argv = [...(env.length > 0 ? ["env", ...env] : []), ...request.command];
    let line = shellQuote(["timeout", "-s", "KILL", `${seconds}s`, ...argv]);
    if (request.stdin !== undefined) line = `printf %s ${shellQuote([request.stdin])} | ${line}`;
    const started = Date.now();
    const result = await this.run(ref, line, request.cwd, seconds + 5);
    const durationMs = Date.now() - started;
    if (result.output !== "") request.onOutput?.({ stream: "stdout", text: result.output });
    return {
      exitCode: result.exitCode,
      stdout: result.output,
      stderr: "",
      durationMs,
      timedOut: result.exitCode === 137 && durationMs >= request.timeoutMs,
    };
  }

  /** Implements `SandboxHost.readFile`, documented there. */
  async readFile(ref: SandboxRef, path: string): Promise<Uint8Array> {
    await this.owned(ref);
    const result = await this.run(
      ref,
      shellQuote(["base64", "--", path]),
      undefined,
      FILE_MS / 1000,
    );
    if (result.exitCode !== 0) throw SandboxHostNotFoundError.create({ what: "file", id: path });
    return base64Bytes(result.output);
  }

  /** Implements `SandboxHost.writeFile`, documented there. */
  async writeFile(ref: SandboxRef, path: string, data: Uint8Array | string): Promise<void> {
    await this.owned(ref);
    const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
    for (const line of writeFileCommands(path, bytes)) {
      // oxlint-disable-next-line no-await-in-loop -- the slices are appended in order
      const result = await this.run(ref, line, undefined, FILE_MS / 1000);
      if (result.exitCode !== 0) throw this.failed("writeFile", `exit ${result.exitCode}`);
    }
  }

  /** Implements `SandboxHost.listFiles`, documented there. */
  async listFiles(ref: SandboxRef, path: string): Promise<SandboxFileEntry[]> {
    await this.owned(ref);
    const line = shellQuote(["sh", "-c", LIST_FOLDER_SCRIPT, "sh", path]);
    const result = await this.run(ref, line, undefined, FILE_MS / 1000);
    if (result.exitCode === 2) throw SandboxHostNotFoundError.create({ what: "file", id: path });
    if (result.exitCode !== 0) throw this.failed("listFiles", `exit ${result.exitCode}`);
    return parseFolderListing(result.output);
  }

  /** Implements `SandboxHost.expose`, documented there. */
  async expose(ref: SandboxRef, port: number): Promise<SandboxExposedPort> {
    await this.owned(ref);
    const preview = (await this.call(
      "expose",
      "GET",
      `/sandbox/${ref.id}/ports/${port}/preview-url`,
    )) as {
      readonly url?: string;
    };
    if (typeof preview.url !== "string" || preview.url === "")
      throw this.failed("expose", "Daytona gave no preview URL");
    return { port, upstream: preview.url };
  }

  /** Implements `SandboxHost.snapshot`; Daytona's API has no filesystem snapshot of a running sandbox. */
  async snapshot(): Promise<SandboxSnapshotRef> {
    throw this.failed(
      "snapshot",
      "the daytona driver takes no snapshots; bind cloudflare_containers or docker",
    );
  }

  /** Implements `SandboxHost.restore`; see `snapshot`. */
  async restore(): Promise<SandboxRef> {
    throw this.failed(
      "restore",
      "the daytona driver takes no snapshots; bind cloudflare_containers or docker",
    );
  }

  /** Implements `SandboxHost.destroy`, documented there. */
  async destroy(ref: SandboxRef): Promise<void> {
    const sandbox = await this.find(ref.id);
    if (sandbox?.labels?.["stackra.scope"] !== ref.scopeId) return;
    await this.call("destroy", "DELETE", `/sandbox/${ref.id}`);
  }

  /** Runs one shell line through the toolbox's process API. */
  private async run(
    ref: SandboxRef,
    command: string,
    cwd: string | undefined,
    timeoutSeconds: number,
  ): Promise<{ readonly exitCode: number; readonly output: string }> {
    const answer = (await this.call("exec", "POST", `/toolbox/${ref.id}/toolbox/process/execute`, {
      command,
      timeout: timeoutSeconds,
      ...(cwd === undefined ? {} : { cwd }),
    })) as { readonly exitCode?: number; readonly result?: string };
    return { exitCode: answer.exitCode ?? 1, output: answer.result ?? "" };
  }

  /** The sandbox `id`, or `undefined` when Daytona has none. */
  private async find(id: string): Promise<DaytonaSandbox | undefined> {
    try {
      return (await this.call("find", "GET", `/sandbox/${id}`)) as DaytonaSandbox;
    } catch (error) {
      if (error instanceof SandboxHostNotFoundError) return undefined;
      throw error;
    }
  }

  /**
   * Checks that `ref` is a live sandbox of its tenant.
   *
   * @throws SandboxHostNotFoundError when it is not.
   */
  private async owned(ref: SandboxRef): Promise<void> {
    const sandbox = await this.find(ref.id);
    if (sandbox?.labels?.["stackra.scope"] !== ref.scopeId || sandbox.state === "destroyed")
      throw SandboxHostNotFoundError.create({ what: "sandbox", id: ref.id });
  }

  /**
   * One API call; a 404 is `SandboxHostNotFoundError`, any other non-2xx or a network failure `SandboxHostFailedError`.
   */
  private async call(
    operation: string,
    method: string,
    path: string,
    body?: unknown,
  ): Promise<unknown> {
    let response: Response;
    try {
      response = await fetch(`${this.config.daytona.apiUrl.replace(/\/$/, "")}${path}`, {
        method,
        headers: {
          authorization: `Bearer ${this.config.daytonaApiKey}`,
          ...(body === undefined ? {} : { "content-type": "application/json" }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch (error) {
      throw SandboxHostFailedError.create({ driver: "daytona", operation }, { cause: error });
    }
    if (response.status === 404)
      throw SandboxHostNotFoundError.create({ what: "sandbox", id: path });
    if (!response.ok) throw this.failed(operation, `HTTP ${response.status}`);
    const text = await response.text();
    return text === "" ? {} : (JSON.parse(text) as unknown);
  }

  /** The refusal of a failed call. */
  private failed(operation: string, message: string): SandboxHostFailedError {
    return SandboxHostFailedError.create(
      { driver: "daytona", operation },
      { cause: new Error(message) },
    );
  }
}
