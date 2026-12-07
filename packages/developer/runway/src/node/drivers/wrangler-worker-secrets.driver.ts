/**
 * Stackra file contract:
 * Purpose: `WranglerWorkerSecretsDriver`, the Workers driver of the `VaultWriter` port (STA-3586): writes one secret into
 *          a Worker with `wrangler secret put <name> --name <worker>`, the value on standard input, where `path` is the
 *          Worker's name. A secret set this way stays with the Worker: a later `wrangler versions upload` keeps the
 *          secrets its secrets file does not name.
 * Boundary: no value is ever an argument, a log line or a file: it goes only to wrangler's standard input, and a failed
 *           write throws naming the Worker and the secret, never wrangler's output (which may echo input). Wrangler
 *           reads the job's own Cloudflare login (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`); runs in `cwd`.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 8: Worker secrets); ADR 0482 (decision 7: generated keys written blind);
 *                     ADR 0173; STA-3586.
 */
import { Driver } from "@stackra/container";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { VaultWriter } from "#core/ports/vault-writer.port";
import { runProgram } from "#node/functions/run-program.function";
import type { CommandRunner } from "#node/types/command-runner.type";

/** A Worker name Cloudflare accepts. */
const WORKER = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/** A secret name a Worker binding accepts. */
const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * Worker secrets through wrangler.
 *
 * @example
 * const secrets = new WranglerWorkerSecretsDriver();
 * await secrets.write("payments-production", "IDENTITY_SERVICE_ACCOUNT_KEY", keyFile);
 */
export class WranglerWorkerSecretsDriver extends Driver(VaultWriter) {
  /** The command runner; a test replaces it. */
  run: CommandRunner = runProgram;

  /** The folder wrangler runs in (the repository root, where the workspace's wrangler is installed). */
  cwd: string = process.cwd();

  /**
   * Sets the secret `name` of the Worker `path` to `value`.
   *
   * @throws RunwayUnresolvedError when the Worker or secret name is not valid, or when wrangler fails; names only.
   */
  override async write(path: string, name: string, value: string): Promise<void> {
    if (!WORKER.test(path) || !NAME.test(name))
      throw new RunwayUnresolvedError(
        `wrangler secret put: ${path} is not a Worker name or ${name} is not a secret name`,
      );
    try {
      await this.run("pnpm", ["exec", "wrangler", "secret", "put", name, "--name", path], {
        cwd: this.cwd,
        input: value,
      });
    } catch {
      // No `cause` and no output: wrangler's text is not ours to print next to a value.
      throw new RunwayUnresolvedError(
        `wrangler secret put ${name} --name ${path} failed: check the job's Cloudflare login and that no gradual deployment of ${path} is under way`,
      );
    }
  }
}
