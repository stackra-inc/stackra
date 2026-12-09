/**
 * Stackra file contract:
 * Purpose: rule tests of `stackra/no-raw-throw`: a thrown raw `Error`, `TypeError` or `RangeError` (with or without
 *          `new`), a thrown string or template, and `Promise.reject` with either are reported in runtime source; a
 *          refusal, `BootError`, a custom error class, a rethrow, and tests, tooling and generated code are not.
 * Boundary: test only; runs the rule through oxlint's RuleTester with the runner from @stackra/testing.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0232 (enforcement
 *                     amendment of 2026-12-09); STA-3950.
 */
import { describe, it } from "@stackra/testing";
import { RuleTester } from "oxlint/plugins-dev";

import { NO_RAW_THROW_RULE } from "#core/constants/no-raw-throw-rule.constant";

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({
  languageOptions: { sourceType: "module", parserOptions: { lang: "ts" } },
});

/** A runtime source path. */
const SRC = "packages/runtime/queue/src/core/services/queue.service.ts";

tester.run("no-raw-throw", NO_RAW_THROW_RULE as unknown as Parameters<RuleTester["run"]>[1], {
  valid: [
    { filename: SRC, code: "throw OrderNotPayableError.create({ orderId });" },
    { filename: SRC, code: 'throw BootError.create("queue: no driver bound for QueuePort");' },
    { filename: SRC, code: "throw new RunwayLockedError(path);" },
    { filename: SRC, code: "try { run(); } catch (error) { throw error; }" },
    { filename: SRC, code: "const e = new Error('kept as a value');" },
    { filename: SRC, code: "const p = Promise.reject(NotFoundError.create());" },
    {
      filename: "packages/runtime/queue/src/core/services/__tests__/queue.service.test.ts",
      code: 'throw new Error("fixture");',
    },
    { filename: "tools/scripts/linear.mjs", code: 'throw new Error("usage");' },
    { filename: "packages/developer/gen/scripts/build.ts", code: 'throw "nope";' },
    { filename: "vite.config.ts", code: 'throw new TypeError("x");' },
    { filename: ".stackra/encore/main.ts", code: 'throw new Error("x");' },
  ],
  invalid: [
    {
      filename: SRC,
      code: 'throw new Error("queue: no driver");',
      errors: [{ messageId: "rawError", data: { name: "Error" } }],
    },
    {
      filename: SRC,
      code: 'throw new TypeError("bad"); throw RangeError("out");',
      errors: [
        { messageId: "rawError", data: { name: "TypeError" } },
        { messageId: "rawError", data: { name: "RangeError" } },
      ],
    },
    {
      filename: SRC,
      code: 'throw "nope"; throw `nope ${x}`;',
      errors: [{ messageId: "rawString" }, { messageId: "rawString" }],
    },
    {
      filename: SRC,
      code: 'const p = Promise.reject(new Error("x")).then(() => Promise.reject("y"));',
      errors: [{ messageId: "rawError", data: { name: "Error" } }, { messageId: "rawString" }],
    },
  ],
});
