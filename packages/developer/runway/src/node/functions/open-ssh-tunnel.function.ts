/**
 * Stackra file contract:
 * Purpose: `openSshTunnel(ssh, ports, options)`, forwards each of `ports` on a Compose host's loopback to a free port on
 *          this machine's loopback over one SSH connection (`ssh -N -L 127.0.0.1:<local>:127.0.0.1:<port>`), so a
 *          deploy's verify asks the probe routes the host publishes on 127.0.0.1 only, through the published port, as
 *          it does on its own host (STA-3273). It resolves once every forwarded port accepts a connection.
 * Boundary: one SSH process with no shell and no command (`-N`); the options are `composeSshArgumentsOf`'s, so the host
 *           key is the pinned one. With `ExitOnForwardFailure`, a forward SSH cannot open ends the process. Rejects,
 *           killing the process, when it exits first or a port does not accept a connection within the time limit
 *           (`COMPOSE_SSH.tunnelSeconds`); `close` ends it.
 * Runtime: node
 * Governing contract: ADR 0352 (decision 3: verify reads, it does not change); ADR 0190 (`/readyz`); STA-3273.
 */
import { spawn } from "node:child_process";
import { createConnection, createServer } from "node:net";

import { COMPOSE_SSH } from "#core/constants/compose-ssh.constant";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { SshTunnel } from "#node/types/ssh-tunnel.type";

/** The loopback address both ends use. */
const LOOPBACK = "127.0.0.1";

/** How long to wait between two tries of a forwarded port, in milliseconds. */
const RETRY_MS = 200;

/** A port on 127.0.0.1 nothing listens on now (the system picks it). */
function freePort(): Promise<number> {
  return new Promise<number>((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, LOOPBACK, () => {
      const address = server.address();
      const port = typeof address === "object" && address !== null ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

/** Whether something accepts a connection on `port` of 127.0.0.1 now. */
function accepts(port: number): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const socket = createConnection({ host: LOOPBACK, port });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
}

/**
 * Opens the tunnel.
 *
 * @param ssh - the SSH options and destination (`composeSshArgumentsOf`), the destination last.
 * @param ports - the host ports to forward.
 * @param options - the SSH program (a test passes its own) and the time limit in seconds.
 * @throws RunwayUnresolvedError when SSH exits first or a forwarded port does not open in time.
 * @example
 * const tunnel = await openSshTunnel(composeSshArgumentsOf(host, knownHosts), [8080]);
 * await fetch(`http://127.0.0.1:${tunnel.ports.get(8080)}/readyz`);
 * tunnel.close();
 */
export async function openSshTunnel(
  ssh: readonly string[],
  ports: readonly number[],
  options: { readonly program?: string; readonly seconds?: number } = {},
): Promise<SshTunnel> {
  const forwards = new Map<number, number>();
  for (const port of ports) forwards.set(port, await freePort());
  const destination = ssh.at(-1) ?? "";
  const child = spawn(
    options.program ?? "ssh",
    [
      ...ssh.slice(0, -1),
      "-N",
      "-o",
      "ExitOnForwardFailure=yes",
      ...[...forwards].flatMap(([port, local]) => [
        "-L",
        `${LOOPBACK}:${local}:${LOOPBACK}:${port}`,
      ]),
      destination,
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
  let stderr = "";
  let exited = false;
  child.stderr?.setEncoding("utf8").on("data", (chunk: string) => {
    stderr = (stderr + chunk).slice(-4096);
  });
  child.on("exit", () => {
    exited = true;
  });
  child.on("error", () => {
    exited = true;
  });
  const close = (): void => {
    if (!exited) child.kill();
  };
  const deadline = Date.now() + (options.seconds ?? COMPOSE_SSH.tunnelSeconds) * 1000;
  for (const local of forwards.values())
    for (;;) {
      if (exited) {
        close();
        throw new RunwayUnresolvedError(
          `the SSH tunnel to ${destination} closed before its ports opened${stderr.trim() === "" ? "" : `: ${stderr.trim()}`}`,
        );
      }
      if (await accepts(local)) break;
      if (Date.now() > deadline) {
        close();
        throw new RunwayUnresolvedError(
          `the SSH tunnel to ${destination} did not open 127.0.0.1:${local} in time`,
        );
      }
      await new Promise<void>((resolve) => {
        setTimeout(resolve, RETRY_MS);
      });
    }
  return { ports: forwards, close };
}
