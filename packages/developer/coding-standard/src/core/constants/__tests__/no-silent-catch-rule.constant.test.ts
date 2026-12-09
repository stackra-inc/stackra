/**
 * Stackra file contract:
 * Purpose: rule tests of `stackra/no-silent-catch`: an empty catch block, a catch holding only a comment, and a
 *          do-nothing `.catch` handler are reported in runtime source; a catch that does anything, a handler that
 *          logs, a reasoned allow comment, and tests and tooling are not.
 * Boundary: test only; runs the rule through oxlint's RuleTester with the runner from @stackra/testing.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0232 (enforcement
 *                     amendment of 2026-12-09); STA-3950.
 */
import { describe, it } from "@stackra/testing";
import { RuleTester } from "oxlint/plugins-dev";

import { NO_SILENT_CATCH_RULE } from "#core/constants/no-silent-catch-rule.constant";

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({
  languageOptions: { sourceType: "module", parserOptions: { lang: "ts" } },
});

/** A runtime source path. */
const SRC = "packages/runtime/outbox/src/core/services/relay.service.ts";

tester.run("no-silent-catch", NO_SILENT_CATCH_RULE as unknown as Parameters<RuleTester["run"]>[1], {
  valid: [
    {
      filename: SRC,
      code: "try { run(); } catch (error) { logger.warn('relay.failed', { error }); }",
    },
    { filename: SRC, code: "try { run(); } catch { fallback = true; }" },
    {
      filename: SRC,
      code: "try { run(); } catch (error) { throw Failed.create({}, { cause: error }); }",
    },
    {
      filename: SRC,
      code: "try { run(); } catch {\n  // stackra-allow-silent-catch: a missing cache file means a cold start\n}",
    },
    {
      filename: SRC,
      code: "// stackra-allow-silent-catch: best-effort flush on shutdown\nvoid flush().catch(() => undefined);",
    },
    { filename: SRC, code: "void send().catch((error) => reporter.report(error));" },
    { filename: SRC, code: "void send().catch(onError);" },
    { filename: SRC, code: "const value = map.catch;" },
    {
      filename: "packages/runtime/outbox/src/core/services/__tests__/relay.service.test.ts",
      code: "try { run(); } catch {}",
    },
    { filename: "tools/scripts/linear.mjs", code: "void run().catch(() => {});" },
  ],
  invalid: [
    { filename: SRC, code: "try { run(); } catch {}", errors: [{ messageId: "silentCatch" }] },
    {
      filename: SRC,
      code: "try { run(); } catch (error) {\n  // ignore\n}",
      errors: [{ messageId: "silentCatch" }],
    },
    {
      filename: SRC,
      code: "try { run(); } catch {\n  // stackra-allow-silent-catch:\n}",
      errors: [{ messageId: "silentCatch" }],
    },
    {
      filename: SRC,
      code: [
        "void a().catch(() => {});",
        "void b().catch(() => undefined);",
        "void c().catch(() => false);",
        "void d().catch(() => null);",
        "void e().catch(() => void 0);",
        "void f().catch(function () {});",
      ].join("\n"),
      errors: Array.from({ length: 6 }, () => ({ messageId: "silentCatch" })),
    },
  ],
});
