/**
 * Stackra file contract:
 * Purpose: the guard of the shared retry rule (STA-3965): background delivery decides retry, dead letter or drop only
 *   through `retryDecision` of @stackra/errors and stores a failure only through its `failureOf`. It fails on a
 *   `.retryAll(` call in any package source outside `trackedBatch` (a batch retried whatever its error redelivers a
 *   refusal no retry changes), and, in the background-delivery packages (app, queue, outbox, workflow, scheduler), on
 *   a hand-rolled refusal retry test (`isRefusal(…)` and `.retryable` on one line) or an unknown error's own text kept
 *   as a stored message (`message: error instanceof Error ? error.message : …`).
 * Boundary: test only; reads the repository's tracked source files, tests excluded. A new legitimate exception goes in
 *   `ALLOWED` with the reason, in review.
 * Runtime: node (node --test, in `pnpm validate`)
 * Governing contract: ADR 0148 (2026-12-09 amendment: one retry decision, STA-3965); ADR 0140.
 * Secrets: none.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const ROOT = join(import.meta.dirname, "..", "..", "..");

/** The packages whose delivery decisions the shared rule owns. */
const DELIVERY = ["app", "queue", "outbox", "workflow", "scheduler"].map(
  (name) => `packages/runtime/${name}/src`,
);

/** Files allowed to call what the rules refuse, each with its reason. */
const ALLOWED = new Map([
  // The per-message settlement itself: it forwards a handler's own `retryAll` to the runtime.
  ["packages/runtime/app/src/worker/functions/tracked-batch.function.ts", "the shared settlement"],
]);

/** The tracked TypeScript sources under `paths`, tests and declaration files left out. */
const sources = (...paths) =>
  execFileSync("git", ["ls-files", "--", ...paths.map((path) => `:(glob)${path}/**/*.ts`)], {
    cwd: ROOT,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  })
    .split("\n")
    .filter(
      (file) =>
        file.endsWith(".ts") &&
        !file.endsWith(".d.ts") &&
        !file.endsWith(".test.ts") &&
        !file.includes("/__tests__/") &&
        !file.includes("/testing/"),
    );

/**
 * The lines of `text` that break a rule, as `<line>: <rule>`.
 * @param {string} text
 * @param {{ readonly delivery: boolean }} options - whether the delivery-only rules apply too
 * @returns {string[]}
 */
export function violations(text, { delivery }) {
  const found = [];
  for (const [index, line] of text.split("\n").entries()) {
    if (/^\s*(\*|\/\/)/.test(line)) continue;
    if (/\.retryAll\(/.test(line)) found.push(`${index + 1}: retryAll`);
    if (!delivery) continue;
    if (/isRefusal\(/.test(line) && /\.retryable\b/.test(line))
      found.push(`${index + 1}: hand-rolled retry decision`);
    if (/message:\s*\w+ instanceof Error \? \w+\.message/.test(line))
      found.push(`${index + 1}: raw error text stored`);
  }
  return found;
}

test("violations finds each refused shape and passes the shared calls", () => {
  const text = [
    "batch.retryAll();",
    "const retryable = !isRefusal(error) || error.retryable;",
    "  message: error instanceof Error ? error.message : String(error),",
    " * batch.retryAll() in a comment is prose",
    "const decision = retryDecision(error, attempt, plan);",
    "await driver.retry(id, at, failureOf(error));",
  ].join("\n");
  assert.deepEqual(violations(text, { delivery: true }), [
    "1: retryAll",
    "2: hand-rolled retry decision",
    "3: raw error text stored",
  ]);
  assert.deepEqual(violations(text, { delivery: false }), ["1: retryAll"]);
});

test("no package retries a whole batch outside trackedBatch", () => {
  const offenders = sources("packages/*/*/src")
    .filter((file) => !ALLOWED.has(file))
    .flatMap((file) =>
      violations(readFileSync(join(ROOT, file), "utf8"), { delivery: false }).map(
        (hit) => `${file}:${hit}`,
      ),
    );
  assert.deepEqual(offenders, [], "settle each message with trackedBatch (STA-3965)");
});

test("background delivery decides retries with retryDecision and stores failures with failureOf", () => {
  const offenders = sources(...DELIVERY)
    .filter((file) => !ALLOWED.has(file))
    .flatMap((file) =>
      violations(readFileSync(join(ROOT, file), "utf8"), { delivery: true }).map(
        (hit) => `${file}:${hit}`,
      ),
    );
  assert.deepEqual(offenders, [], "use retryDecision and failureOf of @stackra/errors (STA-3965)");
});
