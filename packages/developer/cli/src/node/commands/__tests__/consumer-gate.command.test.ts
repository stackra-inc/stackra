/**
 * Stackra file contract:
 * Purpose: unit tests of `ConsumerGateCommand` on the console: the flags reach `runConsumerGate` resolved against the
 *          working directory with the default matrix and allow-list and the reproduce line, its exit code is the
 *          command's, the Markdown summary is printed (the summary is the `--json` data, a setup error `{ error }`),
 *          and a missing flag, a bad `--today`, `--mode` or step, or an unreadable matrix exits 2 before anything runs;
 *          `--pin` prints the consumer's repository and pin (text and json) and runs nothing (STA-2705).
 * Boundary: test only; `runConsumerGate` is mocked, so no product is built; the matrix and allow-list are throwaway
 *           files in the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-1813; STA-1966; STA-2705.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runCommandForTest } from "@stackra/console/testing";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { ConsumerGateCommand } from "#node/commands/consumer-gate.command";
import { runConsumerGate } from "#node/consumer-gate/functions/run-consumer-gate.function";
import type { ConsumerGateSummary } from "#node/consumer-gate/types/consumer-gate-summary.type";

vi.mock("#node/consumer-gate/functions/run-consumer-gate.function", () => ({
  runConsumerGate: vi.fn(),
}));

const SUMMARY: ConsumerGateSummary = {
  product: "billing",
  key: "billing@1139925",
  mode: "link",
  verdict: "GREEN",
  date: "2026-11-01",
  ref: "1139925",
  pin: { pinned: "2026-11-01", ageDays: 0, stale: false },
  core: { dir: "/core", sha: "abc" },
  checkout: { sha: "1139925" },
  steps: [],
  problems: [],
  environment: {
    coreCommit: "abc",
    productRef: "1139925",
    mode: "link",
    node: "24.22.0",
    pnpm: "12.0.0",
    gen: "0.9.0",
    lockfileBefore: undefined,
    lockfileAfter: undefined,
    overlays: {},
    reproduce: "stackra consumer-gate",
  },
};

const REQUIRED = [
  "--core",
  "core",
  "--checkout",
  "product",
  "--product",
  "billing",
  "--out",
  "out",
];

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stackra-consumer-gate-"));
  mkdirSync(join(root, "tools", "consumer-gate"), { recursive: true });
  writeFileSync(
    join(root, "tools", "consumer-gate", "matrix.yaml"),
    "products:\n  billing:\n    repo: figentra/billing\n    ref: '1139925'\n    services: [billing]\n",
  );
  writeFileSync(join(root, "tools", "consumer-gate", "allow.yaml"), "allow: []\n");
  vi.mocked(runConsumerGate).mockReset();
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

const gate = (args: string[]) =>
  runCommandForTest([ConsumerGateCommand], ["consumer-gate", ...args], { cwd: root });

describe("ConsumerGateCommand", () => {
  it("runs the gate with resolved paths and the defaults, prints the summary and keeps its exit code", async () => {
    vi.mocked(runConsumerGate).mockReturnValue({ code: 1, summary: SUMMARY });
    const result = await gate([...REQUIRED, "--steps", "gen,typecheck", "--today", "2026-11-01"]);
    expect(result.exitCode).toBe(1);
    expect(result.stdout).toContain("# Consumer gate: billing (GREEN)");
    const [options] = vi.mocked(runConsumerGate).mock.calls[0] ?? [];
    expect(options).toMatchObject({
      core: join(root, "core"),
      checkout: join(root, "product"),
      product: "billing",
      out: join(root, "out"),
      steps: ["gen", "typecheck"],
      dryRun: false,
      today: "2026-11-01",
    });
    expect(Object.keys(options?.matrix ?? {})).toEqual(["billing"]);
    expect(options?.reproduce).toBe(
      `stackra consumer-gate --core ${join(root, "core")} --checkout ${join(root, "product")} --product billing --out ${join(root, "out")} --matrix ${join(root, "tools/consumer-gate/matrix.yaml")} --allow ${join(root, "tools/consumer-gate/allow.yaml")} --steps gen,typecheck --today 2026-11-01`,
    );
  });

  it("returns the summary as the --json data and reports a setup error in text and json", async () => {
    vi.mocked(runConsumerGate).mockReturnValue({ code: 0, summary: SUMMARY });
    const json = await gate([...REQUIRED, "--dry-run", "--json"]);
    expect(json.exitCode).toBe(0);
    expect((json.json as { data: unknown }).data).toEqual(SUMMARY);
    expect(vi.mocked(runConsumerGate).mock.calls[0]?.[0].dryRun).toBe(true);

    vi.mocked(runConsumerGate).mockReturnValue({ code: 2, error: "core is not built" });
    const failed = await gate(REQUIRED);
    expect(failed.exitCode).toBe(2);
    expect(failed.stderr).toContain("core is not built");

    const failedJson = await gate([...REQUIRED, "--json"]);
    expect(failedJson.exitCode).toBe(2);
    expect((failedJson.json as { data: unknown }).data).toEqual({ error: "core is not built" });
  });

  it("prints the pin with --pin and runs nothing, the common pin of --services when pinned per service", async () => {
    writeFileSync(
      join(root, "tools", "consumer-gate", "matrix.yaml"),
      [
        "products:",
        "  billing:",
        "    repo: figentra/billing",
        "    ref: '1139925'",
        "    pinned: '2026-11-01'",
        "    services: [billing]",
        "  split:",
        "    repo: figentra/split",
        "    pins: { a: abc1234, b: def5678 }",
        "    services: [a, b]",
        "",
      ].join("\n"),
    );
    const text = await gate(["--product", "billing", "--pin"]);
    expect(text.exitCode).toBe(0);
    expect(text.stdout.trim()).toBe("figentra/billing 1139925");
    const json = await gate(["--product", "billing", "--pin", "--json"]);
    expect((json.json as { data: unknown }).data).toEqual({
      product: "billing",
      repo: "figentra/billing",
      ref: "1139925",
      pinned: "2026-11-01",
    });
    expect((await gate(["--product", "split", "--pin", "--services", "b"])).stdout.trim()).toBe(
      "figentra/split def5678",
    );
    expect((await gate(["--product", "split", "--pin"])).exitCode).toBe(2);
    expect((await gate(["--product", "nope", "--pin"])).exitCode).toBe(2);
    expect((await gate(["--pin"])).exitCode).toBe(2);
    expect(runConsumerGate).not.toHaveBeenCalled();
  });

  it("refuses a bad command line with 2 before the gate runs", async () => {
    for (const args of [
      REQUIRED.slice(2),
      [...REQUIRED, "--today", "1 Nov"],
      [...REQUIRED, "--mode", "copy"],
      [...REQUIRED, "--steps", "deploy"],
      [...REQUIRED, "--matrix", "missing.yaml"],
    ]) {
      expect((await gate(args)).exitCode).toBe(2);
    }
    expect(runConsumerGate).not.toHaveBeenCalled();
  });
});
