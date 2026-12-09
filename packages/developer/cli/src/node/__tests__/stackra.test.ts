/**
 * Stackra file contract:
 * Purpose: unit tests of the `stackra` binary module: the launcher step runs first with the process's arguments,
 *          working directory, environment and this package's own folder and version; when it hands the command line to
 *          the app's own CLI the exit code is that CLI's and `runCli` never runs; otherwise it runs the arguments
 *          through `runCli` with `PROCESS_IO` and sets the exit code from the result. A copy that cannot find its own
 *          package folder skips the launcher step instead of failing every command (review L9).
 * Boundary: test only; `runCli` and the launcher step are fakes, the module is re-imported per test and the exit code
 *           is restored.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0083; amendment 2026-12-04 item A45 (the global launcher).
 */
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { PROCESS_IO } from "#node/constants/process-io.constant";
import { cliVersion } from "#node/functions/cli-version.function";

vi.mock("#node/functions/run-cli.function", () => ({ runCli: vi.fn(async () => 4) }));
vi.mock("#node/front-door/functions/delegate-to-app-cli.function", () => ({
  delegateToAppCli: vi.fn(async () => undefined),
}));

/** The fakes as the freshly imported binary sees them (the module registry is reset after each test). */
async function fakes() {
  const { delegateToAppCli } =
    await import("#node/front-door/functions/delegate-to-app-cli.function");
  const { runCli } = await import("#node/functions/run-cli.function");
  return { delegateToAppCli: vi.mocked(delegateToAppCli), runCli: vi.mocked(runCli) };
}

afterEach(() => {
  process.exitCode = undefined;
  vi.resetModules();
  vi.clearAllMocks();
});

describe("stackra binary", () => {
  it("runs argv through runCli and exits with its code when the launcher keeps the run", async () => {
    const { delegateToAppCli, runCli } = await fakes();
    await import("#node/stackra");
    expect(delegateToAppCli).toHaveBeenCalledWith(process.argv.slice(2), {
      cwd: process.cwd(),
      self: { root: expect.any(String), version: cliVersion() },
      env: process.env,
      io: PROCESS_IO,
    });
    expect(runCli).toHaveBeenCalledWith(process.argv.slice(2), PROCESS_IO);
    expect(process.exitCode).toBe(4);
  });

  it("exits with the app's own CLI's code and never runs runCli when the launcher hands the run over", async () => {
    const { delegateToAppCli, runCli } = await fakes();
    delegateToAppCli.mockResolvedValueOnce(9);
    await import("#node/stackra");
    expect(runCli).not.toHaveBeenCalled();
    expect(process.exitCode).toBe(9);
  });

  it("skips the launcher step and still runs the command when its own package folder cannot be found", async () => {
    vi.doMock("#node/front-door/functions/find-cli-package-root.function", () => ({
      findCliPackageRoot: () => undefined,
    }));
    const { delegateToAppCli, runCli } = await fakes();
    await import("#node/stackra");
    expect(delegateToAppCli).not.toHaveBeenCalled();
    // The module registry was reset for the stand-in, so this run's PROCESS_IO is a fresh copy of the constant.
    expect(runCli).toHaveBeenCalledWith(process.argv.slice(2), expect.anything());
    expect(process.exitCode).toBe(4);
    vi.doUnmock("#node/front-door/functions/find-cli-package-root.function");
  });
});
