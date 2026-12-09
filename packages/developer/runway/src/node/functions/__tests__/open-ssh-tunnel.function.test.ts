/**
 * Stackra file contract:
 * Purpose: unit tests of `openSshTunnel` (STA-3273): it asks SSH to forward each host port to a free port on this
 *          machine's loopback with no command (`-N`) and `ExitOnForwardFailure`, the destination last, and resolves once
 *          every forwarded port accepts a connection; `close` ends the process. It rejects when the SSH process exits
 *          before its ports open.
 * Boundary: test only; a fake `ssh` (a node script in the operating system's temporary folder) listens on the
 *           forwarded ports itself; no host is reached.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0352 (decision 3); STA-3273.
 */
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createConnection } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { openSshTunnel } from "#node/functions/open-ssh-tunnel.function";

/** A fake `ssh`: records its arguments, then answers `ok` on each `-L <host>:<port>:…` it was given until killed. */
const FAKE_SSH = [
  `#!${process.execPath}`,
  'const { createServer } = require("node:net");',
  'const { writeFileSync } = require("node:fs");',
  "const args = process.argv.slice(2);",
  "writeFileSync(process.env.FAKE_SSH_ARGS, JSON.stringify(args));",
  "args.forEach((arg, index) => {",
  '  if (arg !== "-L") return;',
  '  const [host, port] = args[index + 1].split(":");',
  '  createServer((socket) => socket.end("ok")).listen(Number(port), host);',
  "});",
  "setInterval(() => undefined, 1000);",
  "",
].join("\n");

/** What a connection to `port` on 127.0.0.1 first reads. */
const readFrom = (port: number): Promise<string> =>
  new Promise((resolve, reject) => {
    const socket = createConnection({ host: "127.0.0.1", port });
    let text = "";
    socket.setEncoding("utf8").on("data", (chunk: string) => {
      text += chunk;
    });
    socket.on("end", () => resolve(text));
    socket.on("error", reject);
  });

describe("openSshTunnel", () => {
  it("forwards each host port to a local one and resolves once they accept", async () => {
    const folder = mkdtempSync(join(tmpdir(), "runway-tunnel-"));
    const program = join(folder, "fake-ssh.cjs");
    writeFileSync(program, FAKE_SSH);
    chmodSync(program, 0o755);
    process.env["FAKE_SSH_ARGS"] = join(folder, "args.json");
    const tunnel = await openSshTunnel(["-F", "none", "-p", "22", "deploy@203.0.113.10"], [8080], {
      program,
    });
    try {
      const local = tunnel.ports.get(8080) ?? 0;
      expect(local).toBeGreaterThan(0);
      expect(await readFrom(local)).toBe("ok");
      const args = JSON.parse(readFileSync(join(folder, "args.json"), "utf8")) as string[];
      expect(args).toEqual([
        "-F",
        "none",
        "-p",
        "22",
        "-N",
        "-o",
        "ExitOnForwardFailure=yes",
        "-L",
        `127.0.0.1:${local}:127.0.0.1:8080`,
        "deploy@203.0.113.10",
      ]);
    } finally {
      tunnel.close();
      delete process.env["FAKE_SSH_ARGS"];
    }
  });

  it("rejects when SSH exits before its ports open", async () => {
    // Node refuses SSH's options and exits at once, as an SSH that cannot connect would.
    await expect(
      openSshTunnel(["-F", "none", "deploy@203.0.113.10"], [8080], {
        program: process.execPath,
        seconds: 5,
      }),
    ).rejects.toThrow(RunwayUnresolvedError);
  });
});
