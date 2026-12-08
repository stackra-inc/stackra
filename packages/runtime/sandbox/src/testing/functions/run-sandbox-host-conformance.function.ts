/**
 * Stackra file contract:
 * Purpose: `runSandboxHostConformance(host, options)`, the shared `SandboxHost` conformance suite of @stackra/sandbox:
 *          every driver of the port runs it (ADR 0543 Enforcement), the cases of `SANDBOX_HOST_CONFORMANCE_CASES` in
 *          order, each on fresh sandboxes it destroys afterwards, pass or fail.
 * Boundary: a test helper in the `./testing` entry, free of any test framework, so a driver package asserts every
 *           result's `mismatches` empty with its own runner: the memory driver in the unit tier, Docker in the
 *           integration tier, Cloudflare Containers through the Workers tier, Daytona against a sandbox account. An
 *           error a case throws is a miss of that case, never a crash of the run. `options.skip` names cases a driver
 *           documents it cannot meet; a skipped case is left out of the results. Uses only POSIX tools an agent image
 *           has (`echo`, `cat`, `false`, `sleep`, `curl` for the network case, where "not installed" also passes: the
 *           point is that nothing reaches the internet directly).
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decisions 2 to 5; Enforcement); ADR 0142 (every driver passes its port's suite).
 */
import { isRefusal } from "@stackra/errors";

import type { SandboxHost, SandboxOutputChunk, SandboxRef, SandboxSpec } from "#contracts/index";
import { SANDBOX_HOST_CONFORMANCE_CASES } from "#testing/constants/sandbox-host-conformance-cases.constant";
import type { SandboxHostConformanceOptions } from "#testing/types/sandbox-host-conformance-options.type";
import type { SandboxHostConformanceResult } from "#testing/types/sandbox-host-conformance-result.type";

/** The time limit of an ordinary case command. */
const COMMAND_MS = 60_000;

/** Whether `error` is the refusal with `code`. */
const refusedWith = (error: unknown, code: string): boolean =>
  isRefusal(error) && (error as { code?: string }).code === code;

/** What one case does with a way to open sandboxes; it returns its mismatches. */
type Case = (open: (scopeId?: string) => Promise<SandboxRef>) => Promise<string[]>;

/**
 * Runs the suite against `host`.
 *
 * @example
 * const results = await runSandboxHostConformance(new MemorySandboxHostDriver(), { spec: memorySpec });
 * expect(results.flatMap((result) => result.mismatches)).toEqual([]);
 */
export async function runSandboxHostConformance(
  host: SandboxHost,
  options: SandboxHostConformanceOptions,
): Promise<SandboxHostConformanceResult[]> {
  const workdir = options.workdir ?? "/workspace";
  const run = crypto.randomUUID().slice(0, 8);
  const scopeA = `conformance_a_${run}`;
  const scopeB = `conformance_b_${run}`;
  const specOf = (scopeId: string): SandboxSpec => options.spec(scopeId, `task_${run}`);
  const decoder = new TextDecoder();

  const cases: Record<(typeof SANDBOX_HOST_CONFORMANCE_CASES)[number]["id"], Case> = {
    "host.egress-required": async () => {
      try {
        const ref = await host.create({ ...specOf(scopeA), egressProxy: "" });
        await host.destroy(ref);
        return ["create accepted a spec with no egress gateway"];
      } catch {
        return [];
      }
    },
    "host.exec": async (open) => {
      const ref = await open();
      const chunks: SandboxOutputChunk[] = [];
      const result = await host.exec(ref, {
        command: ["echo", "hello", "sandbox"],
        timeoutMs: COMMAND_MS,
        onOutput: (chunk) => chunks.push(chunk),
      });
      const streamed = chunks
        .filter((chunk) => chunk.stream === "stdout")
        .map((c) => c.text)
        .join("");
      return [
        ...(result.exitCode === 0 ? [] : [`exit code ${result.exitCode}, expected 0`]),
        ...(result.stdout === "hello sandbox\n" ? [] : [`stdout ${JSON.stringify(result.stdout)}`]),
        ...(streamed === result.stdout ? [] : ["the streamed output differs from stdout"]),
        ...(result.timedOut ? ["reported a timeout"] : []),
      ];
    },
    "host.exit-code": async (open) => {
      const ref = await open();
      const result = await host.exec(ref, { command: ["false"], timeoutMs: COMMAND_MS });
      return result.exitCode === 0 ? ["`false` exited 0"] : [];
    },
    "host.timeout": async (open) => {
      const ref = await open();
      const result = await host.exec(ref, { command: ["sleep", "30"], timeoutMs: 1000 });
      return [
        ...(result.timedOut ? [] : ["not reported as timed out"]),
        ...(result.exitCode === 0 ? ["exit code 0 after a kill"] : []),
        ...(result.durationMs < 30_000 ? [] : ["the command was not killed at its limit"]),
      ];
    },
    "host.files": async (open) => {
      const ref = await open();
      const path = `${workdir}/conformance/hello.txt`;
      await host.writeFile(ref, path, "hello\n");
      const read = decoder.decode(await host.readFile(ref, path));
      const listed = await host.listFiles(ref, `${workdir}/conformance`);
      const cat = await host.exec(ref, { command: ["cat", path], timeoutMs: COMMAND_MS });
      const binary = new Uint8Array([0, 255, 10, 13, 128]);
      await host.writeFile(ref, `${workdir}/conformance/bytes.bin`, binary);
      const back = await host.readFile(ref, `${workdir}/conformance/bytes.bin`);
      return [
        ...(read === "hello\n" ? [] : [`read back ${JSON.stringify(read)}`]),
        ...(listed.some((entry) => entry.path === path && entry.kind === "file" && entry.size === 6)
          ? []
          : [`listing ${JSON.stringify(listed)} lacks the file`]),
        ...(cat.stdout === "hello\n" ? [] : ["exec does not see the written file"]),
        ...(back.length === binary.length && back.every((byte, index) => byte === binary[index])
          ? []
          : ["binary content changed on the way"]),
      ];
    },
    "host.missing-file": async (open) => {
      const ref = await open();
      try {
        await host.readFile(ref, `${workdir}/no-such-file-${run}`);
        return ["a missing file was read"];
      } catch (error) {
        return refusedWith(error, "sandbox_host_not_found")
          ? []
          : [`refused with ${String(error)}`];
      }
    },
    "host.isolation": async (open) => {
      const first = await open();
      const second = await open();
      await host.writeFile(first, `${workdir}/secret.txt`, "a\n");
      const mismatches: string[] = [];
      try {
        await host.readFile(second, `${workdir}/secret.txt`);
        mismatches.push("a second sandbox read the first one's file");
      } catch {
        // expected
      }
      const stranger = await open(scopeB);
      try {
        await host.readFile({ ...first, scopeId: stranger.scopeId }, `${workdir}/secret.txt`);
        mismatches.push("another tenant read a sandbox by its id");
      } catch (error) {
        if (!refusedWith(error, "sandbox_host_not_found"))
          mismatches.push(`refused with ${String(error)}`);
      }
      return mismatches;
    },
    "host.expose": async (open) => {
      const ref = await open();
      const exposed = await host.expose(ref, 8080);
      return [
        ...(exposed.port === 8080 ? [] : [`port ${exposed.port}`]),
        ...(exposed.upstream === "" ? ["no upstream address"] : []),
      ];
    },
    "host.snapshot": async (open) => {
      const ref = await open();
      await host.writeFile(ref, `${workdir}/kept.txt`, "kept\n");
      const snapshot = await host.snapshot(ref);
      const restored = await host.restore(snapshot, specOf(scopeA));
      const mismatches: string[] = [];
      try {
        const kept = decoder.decode(await host.readFile(restored, `${workdir}/kept.txt`));
        if (kept !== "kept\n") mismatches.push(`restored ${JSON.stringify(kept)}`);
      } finally {
        await host.destroy(restored);
      }
      try {
        const stolen = await host.restore(snapshot, specOf(scopeB));
        await host.destroy(stolen);
        mismatches.push("another tenant restored the snapshot");
      } catch (error) {
        if (!refusedWith(error, "sandbox_host_not_found"))
          mismatches.push(`refused with ${String(error)}`);
      }
      return mismatches;
    },
    "host.no-direct-network": async (open) => {
      const ref = await open();
      const result = await host.exec(ref, {
        command: ["curl", "--noproxy", "*", "-sS", "--max-time", "10", "https://example.com/"],
        timeoutMs: 30_000,
      });
      return result.exitCode === 0
        ? ["a command reached the internet without the egress gateway"]
        : [];
    },
    "host.destroy": async () => {
      const ref = await host.create(specOf(scopeA));
      await host.destroy(ref);
      const mismatches: string[] = [];
      try {
        await host.exec(ref, { command: ["true"], timeoutMs: COMMAND_MS });
        mismatches.push("a destroyed sandbox ran a command");
      } catch (error) {
        if (!refusedWith(error, "sandbox_host_not_found"))
          mismatches.push(`refused with ${String(error)}`);
      }
      try {
        await host.destroy(ref);
      } catch (error) {
        mismatches.push(`destroying twice threw ${String(error)}`);
      }
      return mismatches;
    },
  };

  const results: SandboxHostConformanceResult[] = [];
  for (const { id } of SANDBOX_HOST_CONFORMANCE_CASES) {
    if (options.skip?.includes(id) === true) continue;
    const opened: SandboxRef[] = [];
    const open = async (scopeId = scopeA): Promise<SandboxRef> => {
      const ref = await host.create(specOf(scopeId));
      opened.push(ref);
      return ref;
    };
    let mismatches: string[];
    try {
      // oxlint-disable-next-line no-await-in-loop -- the cases run one at a time, so a slow provider is not flooded
      mismatches = await cases[id](open);
    } catch (error) {
      mismatches = [
        `threw ${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}`,
      ];
    }
    // oxlint-disable-next-line no-await-in-loop -- each case cleans up before the next starts
    await Promise.all(opened.map((ref) => host.destroy(ref).catch(() => undefined)));
    results.push({ id, mismatches });
  }
  return results;
}
