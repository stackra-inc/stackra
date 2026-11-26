/**
 * Stackra file contract:
 * Purpose: `execWithSecrets(argv, options?)`, what `stackra mcp exec [--env A,B] -- <argv>` does: starts the command
 *          `mcpExecCommand` builds with this process's stdio, so an MCP client talks straight to the server, and
 *          resolves with its exit code. The secrets checkout is `options.secretsDir`, else
 *          `$STACKRA_SECRETS_DIR`, else `~/.stackra/secrets`.
 * Boundary: never reads, prints or logs a value: sops decrypts each named value into the child's environment, where
 *           the server reads it; no value is ever on an argv (STA-1617). A command naming no secret starts unchanged.
 * Runtime: node
 * Governing contract: ADR 0173; ADR 0257; ADR 0282 (decision 3); ADR 0525; the template's `.mcp.yaml` contract;
 *                     STA-1617.
 */
import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";

import { mcpExecCommand } from "#core/functions/mcp-exec-command.function";
import type { McpExecOptions } from "#core/types/mcp-exec-options.type";

/**
 * Runs `argv` with its secrets and resolves with the exit code.
 *
 * @param argv - the program and arguments written after `stackra mcp exec --`.
 * @param options - the secret names (`--env`), the secrets checkout and the working directory.
 * @throws Error when `argv` is empty or holds a `$NAME` reference, or rejects when the program (or `sops`) cannot
 *         start.
 * @example
 * process.exitCode = await execWithSecrets(
 *   ["npx", "-y", "mcp-remote@0.17.1", url, "--header-file", "mcp/x.headers"], // the file holds `x-token:${TOKEN}`
 *   { secrets: ["TOKEN"] },
 * );
 */
export function execWithSecrets(
  argv: readonly string[],
  options: McpExecOptions & { readonly cwd?: string } = {},
): Promise<number> {
  const secretsDir =
    options.secretsDir ??
    process.env["STACKRA_SECRETS_DIR"] ??
    join(homedir(), ".stackra", "secrets");
  const { command, args } = mcpExecCommand(
    argv,
    options.secrets === undefined ? { secretsDir } : { secretsDir, secrets: options.secrets },
  );
  return new Promise((resolve, reject) => {
    const child = spawn(command, [...args], { cwd: options.cwd, stdio: "inherit" });
    child.on("error", reject);
    child.on("close", (code) => resolve(code ?? 1));
  });
}
