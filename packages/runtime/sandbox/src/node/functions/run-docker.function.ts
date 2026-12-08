/**
 * Stackra file contract:
 * Purpose: `runDocker(binary, args, options)`, one call of the docker CLI for the `docker` `SandboxHost` driver: the
 *          argument vector as is (never through a shell), optional standard input, output streamed to a callback as it
 *          arrives, and a time limit that kills the call.
 * Boundary: node only (`node:child_process`). Resolves with the exit code and the output; never rejects. A CLI that
 *           cannot start is exit 127 with the error on standard error. The environment is the host's, minus nothing:
 *           the docker CLI needs `DOCKER_HOST` and friends.
 * Runtime: node
 * Governing contract: ADR 0543 (decision 3).
 */
import { spawn } from "node:child_process";

import type { SandboxOutputChunk } from "#contracts/index";
import type { DockerRunResult } from "#node/types/docker-run-result.type";

/**
 * Runs `binary args…` and resolves when it ends.
 *
 * @example
 * await runDocker("docker", ["rm", "-f", "stackra-sbx-1"], {});
 */
export function runDocker(
  binary: string,
  args: readonly string[],
  options: {
    readonly stdin?: Uint8Array | string;
    readonly timeoutMs?: number;
    readonly onOutput?: (chunk: SandboxOutputChunk) => void;
  },
): Promise<DockerRunResult> {
  return new Promise((resolve) => {
    const child = spawn(binary, [...args], { stdio: ["pipe", "pipe", "pipe"] });
    const out: Buffer[] = [];
    let stderr = "";
    let timedOut = false;
    const timer =
      options.timeoutMs === undefined
        ? undefined
        : setTimeout(() => {
            timedOut = true;
            child.kill("SIGKILL");
          }, options.timeoutMs);
    child.stdout.on("data", (chunk: Buffer) => {
      out.push(chunk);
      options.onOutput?.({ stream: "stdout", text: chunk.toString("utf8") });
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
      options.onOutput?.({ stream: "stderr", text: chunk.toString("utf8") });
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      resolve({ code: 127, stdout: Buffer.alloc(0), stderr: error.message, timedOut: false });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? 137, stdout: Buffer.concat(out), stderr, timedOut });
    });
    child.stdin.on("error", () => {
      // A command that exits before reading its input closes the pipe; its exit code tells what happened.
    });
    child.stdin.end(options.stdin ?? "");
  });
}
