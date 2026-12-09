/**
 * Stackra file contract:
 * Purpose: unit tests of `runProcess`: piped output reaches the io, the exit code is returned, arguments are not
 *          shell-parsed, a missing program resolves 127, `node_modules/.bin` above the directory is on `PATH`, and a
 *          process past its `timeoutMs` is stopped and resolves 124 while one that ends first keeps its code; a
 *          labelled run's messages name the label and never the program (A48 step B); a filtered run's two streams
 *          pass the filter line by line, also when the io inherits the terminal, and the service runtime's recorded
 *          start of a real run (recorded 2026-12-04) leaves its progress lines, Stackra's API line and the logs
 *          (A48 step C, review L4). Every tool starts through cross-spawn with one `PATH` key; on Windows a `.cmd`
 *          shim in `node_modules/.bin` starts by its bare name with its arguments intact (the Windows smoke job runs
 *          that case); a tee gets every chunk by stream while the io still gets the output, even when the io inherits
 *          the terminal, and a teed `screen` run on the terminal keeps the terminal's stdout (the same open file as
 *          this process's) and tees its stderr only (STA-2889).
 * Boundary: test only; starts `node` and throwaway scripts in the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0295 (decision 5); plan item A48 (2026-12-04 amendment);
 *                     STA-2899.
 */
import { chmodSync, fstatSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import crossSpawn from "cross-spawn";
import { vi } from "vitest";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { captureIo } from "#node/functions/capture-io.function";
import { runProcess } from "#node/functions/run-process.function";
import { runtimeBannerFilter } from "#node/functions/runtime-banner-filter.function";
import { RUNTIME_BANNER } from "#node/functions/__tests__/runtime-banner.fixture";
import { RUNTIME_LOGS } from "#node/functions/__tests__/runtime-logs.fixture";

// The real cross-spawn behind a spy, so a test can see that every tool goes through it.
vi.mock("cross-spawn", async (importOriginal) => {
  const actual = (await importOriginal<{ default: typeof crossSpawn }>()).default;
  return { default: vi.fn(actual) };
});

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-cli-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("runProcess", () => {
  it("pipes output into the io and returns the exit code", async () => {
    const { io, output } = captureIo();
    const code = await runProcess(
      {
        command: process.execPath,
        args: ["-e", "process.stdout.write('out;'); process.stderr.write('err;'); process.exit(3)"],
        cwd: root,
      },
      io,
    );
    expect(code).toBe(3);
    expect(output()).toContain("out;");
    expect(output()).toContain("err;");
  });

  it("hands every chunk to the tee by stream and still to the io", async () => {
    const { io, output } = captureIo();
    const teed: [string, string][] = [];
    const code = await runProcess(
      {
        command: process.execPath,
        args: [
          "-e",
          "process.stdout.write('ready\\n'); process.stderr.write('TypeError: boom\\n')",
        ],
        cwd: root,
        tee: (stream, text) => teed.push([stream, text]),
      },
      // An io that inherits the terminal: the tee still sees the output, so it is piped, and the io still prints it.
      { ...io, inherit: true },
    );
    expect(code).toBe(0);
    expect(
      teed
        .filter(([stream]) => stream === "stdout")
        .map(([, text]) => text)
        .join(""),
    ).toBe("ready\n");
    expect(
      teed
        .filter(([stream]) => stream === "stderr")
        .map(([, text]) => text)
        .join(""),
    ).toBe("TypeError: boom\n");
    expect(output()).toContain("ready");
    expect(output()).toContain("TypeError: boom");
  });

  it("keeps a teed screen tool's stdout on the terminal and tees its stderr only", async () => {
    // The child names the file behind its stdout on stderr; inherited, it is the very file this process writes to.
    const probe =
      "const s = require('node:fs').fstatSync(1); process.stderr.write(`${s.dev}:${s.ino}\\n`)";
    const own = fstatSync(1);
    const stdoutOf = async (screen: boolean) => {
      const { io, output } = captureIo();
      const teed: [string, string][] = [];
      const code = await runProcess(
        {
          command: process.execPath,
          args: ["-e", probe],
          cwd: root,
          tee: (stream, text) => teed.push([stream, text]),
          screen,
        },
        { ...io, inherit: true },
      );
      expect(code).toBe(0);
      expect(teed.map(([stream]) => stream)).toEqual(["stderr"]);
      return output().trim();
    };
    // Expo and Wrangler draw their interactive screen only when this is a terminal, so it must not become a pipe.
    expect(await stdoutOf(true)).toBe(`${own.dev}:${own.ino}`);
    expect(await stdoutOf(false)).not.toBe(`${own.dev}:${own.ino}`);
  });

  it("passes arguments without a shell", async () => {
    const { io, output } = captureIo();
    await runProcess(
      {
        command: process.execPath,
        args: ["-e", "process.stdout.write(process.argv[1])", "$HOME; echo hi"],
        cwd: root,
      },
      io,
    );
    expect(output()).toBe("$HOME; echo hi");
  });

  it.skipIf(process.platform === "win32")(
    "stops a process still running at its deadline and resolves 124",
    async () => {
      const { io, output } = captureIo();
      const started = Date.now();
      expect(
        await runProcess({ command: "sleep", args: ["10"], cwd: root, timeoutMs: 200 }, io),
      ).toBe(124);
      expect(Date.now() - started).toBeLessThan(5000);
      expect(output()).toContain("sleep gave no answer in 200 ms");
    },
  );

  it.skipIf(process.platform === "win32")(
    "keeps the exit code of a process that ends before its deadline",
    async () => {
      const { io } = captureIo();
      expect(await runProcess({ command: "true", args: [], cwd: root, timeoutMs: 5000 }, io)).toBe(
        0,
      );
    },
  );

  it("starts the tool through cross-spawn, with one PATH key", async () => {
    vi.mocked(crossSpawn).mockClear();
    const { io } = captureIo();
    await runProcess({ command: process.execPath, args: ["-e", ""], cwd: root }, io);
    expect(crossSpawn).toHaveBeenCalledTimes(1);
    const [command, args, options] = vi.mocked(crossSpawn).mock.calls[0] ?? [];
    expect(command).toBe(process.execPath);
    expect(args).toEqual(["-e", ""]);
    expect(Object.keys(options?.env ?? {}).filter((key) => /^path$/iu.test(key))).toEqual(["PATH"]);
  });

  it.runIf(process.platform === "win32")(
    "starts a .cmd shim in node_modules/.bin by its bare name, arguments intact",
    async () => {
      const bin = join(root, "node_modules", ".bin");
      mkdirSync(bin, { recursive: true });
      writeFileSync(
        join(bin, "echo-args.js"),
        "process.stdout.write(JSON.stringify(process.argv.slice(2)))",
      );
      // The shape of the shim pnpm and npm write: node on the script beside it, every argument passed on.
      writeFileSync(join(bin, "stackra-echo.cmd"), '@node "%~dp0\\echo-args.js" %*\r\n');
      const args = ["two words", "a&b|c", 'say "hi"'];
      const { io, output } = captureIo();
      expect(await runProcess({ command: "stackra-echo", args, cwd: root }, io)).toBe(0);
      expect(JSON.parse(output())).toEqual(args);
    },
  );

  it("resolves 127 when the program cannot start", async () => {
    const { io, output } = captureIo();
    expect(await runProcess({ command: "stackra-no-such-tool", args: [], cwd: root }, io)).toBe(
      127,
    );
    expect(output()).toContain("cannot start stackra-no-such-tool");
  });

  it("names a labelled run by its label, never by the program it starts", async () => {
    const { io, output } = captureIo();
    expect(
      await runProcess(
        { command: "stackra-no-such-tool", args: [], cwd: root, label: "the service runtime" },
        io,
      ),
    ).toBe(127);
    expect(output()).toBe(
      "stackra: cannot start the service runtime: ENOENT (run stackra doctor)\n",
    );
  });

  it("passes both streams of a filtered run through the filter, line by line", async () => {
    const script = join(root, "banner.cjs");
    // The banner on stderr, the logs on stdout, as two independent streams; each ends without a line ending.
    writeFileSync(
      script,
      `process.stderr.write(${JSON.stringify(RUNTIME_BANNER)});\nprocess.stdout.write(${JSON.stringify(RUNTIME_LOGS)});\n`,
    );
    const err: string[] = [];
    const out: string[] = [];
    const io = { out: (text: string) => out.push(text), err: (text: string) => err.push(text) };
    for (const inherit of [false, true]) {
      err.length = 0;
      out.length = 0;
      expect(
        await runProcess(
          { command: process.execPath, args: [script], cwd: root, filter: runtimeBannerFilter },
          { ...io, inherit },
        ),
      ).toBe(0);
      // The recorded progress lines come under Stackra's name; the banner becomes Stackra's one API line.
      expect(err.join("")).toMatch(
        /^stackra dev: Building service runtime application graph\.\.\.\n/,
      );
      expect(err.join("")).toContain("stackra dev: the API is running at http://127.0.0.1:4987\n");
      expect(err.join("")).not.toMatch(/encore/i);
      expect(out.join("")).toBe(RUNTIME_LOGS);
    }
  });

  it.skipIf(process.platform === "win32")(
    "finds a tool in a node_modules/.bin above the directory",
    async () => {
      const bin = join(root, "node_modules", ".bin");
      mkdirSync(bin, { recursive: true });
      writeFileSync(join(bin, "stackra-fixture-tool"), "#!/bin/sh\necho from-bin\n");
      chmodSync(join(bin, "stackra-fixture-tool"), 0o755);
      const member = join(root, "apps", "web");
      mkdirSync(member, { recursive: true });
      const { io, output } = captureIo();
      expect(await runProcess({ command: "stackra-fixture-tool", args: [], cwd: member }, io)).toBe(
        0,
      );
      expect(output()).toBe("from-bin\n");
    },
  );
});
