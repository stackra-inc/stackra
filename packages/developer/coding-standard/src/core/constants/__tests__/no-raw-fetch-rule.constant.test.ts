/**
 * Stackra file contract:
 * Purpose: rule tests of `stackra/no-raw-fetch`: a call of the global `fetch` (bare, `globalThis.`, `window.`,
 *          `self.`, computed) and the global handed on as a value (a default, a fallback, an assignment) are reported;
 *          `outboundFetch`, a method named `fetch`, a file's own `fetch` binding, `typeof fetch`, the exempt transport
 *          files, tests and test doubles are not.
 * Boundary: test only; runs the rule through oxlint's RuleTester with the runner from @stackra/testing.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269; ADR 0260 (amendment 2026-12-09, Enforcement, STA-3923).
 */
import { describe, it } from "@stackra/testing";
import { RuleTester } from "oxlint/plugins-dev";

import { NO_RAW_FETCH_RULE } from "#core/constants/no-raw-fetch-rule.constant";

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({
  languageOptions: { sourceType: "module", parserOptions: { lang: "ts" } },
});

const file = "packages/state/flags/src/core/drivers/a.driver.ts";

tester.run("no-raw-fetch", NO_RAW_FETCH_RULE as unknown as Parameters<RuleTester["run"]>[1], {
  valid: [
    { filename: file, code: "const r = await outboundFetch(url, { name: 'a.b', timeout });" },
    { filename: file, code: "const r = await env.ASSETS.fetch(request); await this.fetch(url);" },
    {
      filename: file,
      code: "export default { async fetch(request) { return new Response('ok'); } };",
    },
    { filename: file, code: "class A { async fetch(request: Request) { return request; } }" },
    { filename: file, code: "type F = typeof fetch; type G = typeof globalThis.fetch;" },
    {
      filename: file,
      code: "function load(fetch: (u: string) => Promise<Response>) { return fetch('/x'); }",
    },
    { filename: file, code: "const { fetch } = options; await fetch(url);" },
    { filename: file, code: "const fetch = options.fetch ?? source.fetch; fetch(query, signal);" },
    { filename: file, code: "const a = { fetch: send }; globalThis.fetch = wrapped;" },
    {
      filename: "packages/foundation/transport/src/core/functions/outbound-fetch.function.ts",
      code: "globalThis.fetch(request);",
    },
    {
      filename: "packages/foundation/transport/src/core/functions/create-transport.function.ts",
      code: "const t = (request) => globalThis.fetch(request);",
    },
    { filename: "packages/a/b/src/core/__tests__/a.test.ts", code: "await fetch(url);" },
    { filename: "packages/a/b/src/testing/flags.fake.ts", code: "await fetch(url);" },
    { filename: "packages/a/b/src/e2e/seed.ts", code: "await fetch(url);" },
    { filename: "tools/scripts/a.mjs", code: "await fetch(url);" },
  ],
  invalid: [
    {
      filename: file,
      code: "const response = await fetch(`${host}/flags`, { method: 'POST' });",
      errors: [{ messageId: "rawFetch", data: { what: "fetch" } }],
    },
    {
      filename: file,
      code: "await globalThis.fetch(url); await window.fetch(url); await self['fetch'](url);",
      errors: [
        { messageId: "rawFetch", data: { what: "globalThis.fetch" } },
        { messageId: "rawFetch", data: { what: "window.fetch" } },
        { messageId: "rawFetch", data: { what: "self.fetch" } },
      ],
    },
    {
      filename: file,
      code: "export function keys(issuer: string, fetcher: typeof fetch = fetch) { return fetcher(issuer); }",
      errors: [{ messageId: "rawFetch", data: { what: "fetch" } }],
    },
    {
      filename: file,
      code: "const send = options.fetch ?? fetch; const wrapped = globalThis.fetch;",
      errors: [
        { messageId: "rawFetch", data: { what: "fetch" } },
        { messageId: "rawFetch", data: { what: "globalThis.fetch" } },
      ],
    },
    {
      filename: file,
      code: "run({ fetch }); run({ send: fetch });",
      errors: [
        { messageId: "rawFetch", data: { what: "fetch" } },
        { messageId: "rawFetch", data: { what: "fetch" } },
      ],
    },
  ],
});
