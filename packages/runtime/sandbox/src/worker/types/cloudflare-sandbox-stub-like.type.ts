/**
 * Stackra file contract:
 * Purpose: `CloudflareSandboxStubLike`, a container sandbox Durable Object stub as the `cloudflare_containers` driver
 *          calls it over RPC: the subset of the Cloudflare Sandbox SDK's `Sandbox` class (`@cloudflare/sandbox`) it
 *          uses: `exec`, `writeFile`, `setEnvVars`, `exposePort` and `destroy`.
 * Boundary: a type only, structurally that subset, so this package needs neither the SDK nor a Workers type package.
 *           The Worker that binds the driver exports the SDK's `Sandbox` class (or its own subclass) and binds it.
 * Runtime: worker
 * Governing contract: ADR 0543 (decision 3: Cloudflare Containers); ADR 0542.
 */

/** A sandbox stub. */
export interface CloudflareSandboxStubLike {
  /** Runs a shell line and resolves when it ends. */
  readonly exec: (
    command: string,
    options?: {
      readonly cwd?: string;
      readonly env?: Readonly<Record<string, string>>;
      readonly timeout?: number;
    },
  ) => Promise<{ readonly stdout: string; readonly stderr: string; readonly exitCode: number }>;

  /** Writes a file; `encoding: "base64"` takes the content as base64. */
  readonly writeFile: (
    path: string,
    content: string,
    // oxlint-disable-next-line unicorn/text-encoding-identifier-case -- the Cloudflare Sandbox SDK names this encoding "utf-8"
    options?: { readonly encoding?: "base64" | "utf-8" },
  ) => Promise<unknown>;

  /** Sets environment variables for every later command. */
  readonly setEnvVars: (env: Readonly<Record<string, string>>) => Promise<unknown>;

  /** Exposes a port under the Worker's hostname and answers its preview URL. */
  readonly exposePort: (
    port: number,
    options: { readonly hostname: string },
  ) => Promise<{ readonly url: string }>;

  /** Stops the container and deletes its state. */
  readonly destroy: () => Promise<unknown>;
}
