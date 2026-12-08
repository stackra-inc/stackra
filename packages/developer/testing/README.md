# @stackra/testing

The generic Stackra test kit. Every package and service test imports its runner and generic helpers from here, so
there is one vitest instance, one way to freeze time and ids, one fake base and one way to add a matcher (ADR 0269).

```ts
import { beforeEach, describe, expect, freezeClock, freezeIds, it } from "@stackra/testing";
import { vi } from "vitest";
```

## What `.` holds

| Export                                                                                                                   | What it does                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `describe`, `it`, `test`, `expect`, `beforeAll`, `beforeEach`, `afterAll`, `afterEach`, `onTestFinished`, `expectTypeOf` | vitest's own objects, re-exported (vitest is a peer dependency, so they are the consumer's instance)                                                               |
| `vi`                                                                                                                     | not re-exported: import it from `vitest`, the only import vitest hoists `vi.mock` for (ADR 0269 decision 4, note of 2026-10-24)                                    |
| `freezeClock(iso)`                                                                                                       | pins `Date.now()` and `new Date()` to `iso` until the test finishes; timers stay real; returns a restore                                                           |
| `freezeIds()`                                                                                                            | replaces `crypto.getRandomValues` with a seeded stream until the test finishes, so ids repeat; returns a restore                                                   |
| `injectFaults(target, rules)` | wraps a driver, client or fake so the calls the rules name fail `before` the target acts or `after` it (answer lost); records every call; `heal()` ends the faults (ADR 0182 d4) |
| `postgresFault(options)` | the SQL of a row trigger that fails the chosen writes of one table (after `skip`, the next `times`, with a SQLSTATE): a database fault for an `.int` test |
| `InjectedFaultError` | the default error of an injected fault: a plain `Error` naming the method, the call and the timing |
| `Fake`, `Fake.of(Port)`                                                                                                  | the base of every `*.fake.ts`: `record(name, value)`, `calls(name)`; unimplemented port methods are `vi.fn()` spies                                                |
| `createMatcher(name, fn)`                                                                                                | registers an `expect` matcher on import and returns it; type it by augmenting `Matchers`                                                                           |
| `factory<T>(defaults)`                                                                                                   | plain test data for `*.fixture.ts`: `build(overrides)` at index 0, `buildMany(n, overrides)` at `0..n-1`                                                           |
| `testScopeRef(label?, { under })`                                                                                        | a test tenant's scope reference `{ id, path }`: path `platform.<label>` (or under `under`), id hashed from it as `scopeRefOf` does; no label is a new `tenant_<n>` |
| `testScopeId(label?, { under })`                                                                                         | that tenant's id (`testScopeRef(label).id`): a tenant id is its scope node's `scp_` id (ADR 0327 d8)                                                               |
| types `Matchers`, `FakeConstructor`, `FakeRecorder`, `FactoryDefaults`, `FixtureBuilder`, `TestScopeRef`, `FaultRule`, `FaultCall`, `FaultTiming`, `FaultInjection`, `PostgresFault`, `PostgresFaultOptions`, `PostgresWrite`                 | the shapes behind the helpers above                                                                                                                                |

`.` is generic: it has no workspace dependency and no domain type. Domain helpers (`createTestingModule`, `run`,
actors, `toRefuseWith`, …) live in the `./testing` entry of the package that owns them (ADR 0269 decision 3). There is no
`./contract` entry: nothing imports one yet.

## `./react` and `./native`

Thin, provider-agnostic wrappers over Testing Library. The render helpers depend on no workspace package, so every
package's tests can use them; a framework package passes its own providers. Route tests import navigation's route
helpers from `@stackra/navigation/testing`.

| Entry      | Export                                           | What it does                                                                                                          |
| ---------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `./react`  | `render(ui, { providers, wrapper, ...options })` | `@testing-library/react`'s render; `providers` (first outermost) and `wrapper` (innermost) become one wrapper         |
| `./react`  | `renderHook(hook, { providers, wrapper, ... })`  | the same for a hook                                                                                                   |
| `./react`  | `userEvent`                                      | user-event with the house default: one `userEvent.setup()` session per render, used by every call until the test ends |
| `./react`  | `screen`, `within`, `act`                        | Testing Library's own                                                                                                 |
| `./native` | `render`, `renderHook`, `userEvent`              | the same over `@testing-library/react-native` 14, whose renders are asynchronous: `await render(...)`                 |
| `./native` | `screen`, `act`                                  | the library's own                                                                                                     |
| `./native` | `axe(view)`, `toHaveNoViolations`                | `expect(await axe(view)).toHaveNoViolations()`: pressables have a name, images a label, headings a name               |

```ts
import { describe, expect, it } from "@stackra/testing";
import { render, screen, userEvent } from "@stackra/testing/react";

it("cancels", async () => {
  render(<OrderCard order={order} />, { providers: [I18nTestProvider] });
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
});
```

- Every render is cleaned up when its test finishes (vitest runs without globals here, so the libraries' own
  auto-cleanup never registers).
- A web test switches itself to jsdom with `// @vitest-environment jsdom`. `./native` imports the library's `pure`
  entry, so no jest matchers or global hooks are installed.
- `axe` on native checks three rules over the host tree, not axe-core's set (there is no React Native runner).
- Route helpers (`renderRoute`, `renderLayout`, `runRouteLoader`, `runRouteSubmit`, `routeMeta`) come from
  `@stackra/navigation/testing` directly. This package depends on no workspace package: every package's tests use it,
  so an edge back to navigation is a turbo build cycle.
- `./native` has no `renderRoute` (STA-348 #45 stays open): mounting a React Navigation screen needs a native route
  table and native testing parts, which `@stackra/navigation/testing` does not export (it is web only). Tracked
  dependency: add the native `renderRoute(Routes.<key>, { locale, clients, session, storage, consent, flags, platform,
analytics })` to `@stackra/navigation/testing` first, returning `{ navigation, i18n, tenancy, ... }`; the mobile
  template tests then import it from there.

## `./e2e`

The end-to-end tier over Playwright (ADR 0269 decision 6). It runs in the Playwright runner only, never under vitest;
`@playwright/test` and `@axe-core/playwright` are optional peers.

| Export                     | What it does                                                                                                         |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `test`                     | Playwright's `test`; every test records the requests its context sent and got an answer to                           |
| `expect`                   | Playwright's `expect` plus `toHaveNoViolations()` for `axe`'s report                                                 |
| `axe(page)`                | axe-core with the WCAG 2.x A and AA tags; `toHaveNoViolations` fails on serious or critical only (ADR 0183 d2)       |
| `apiCalls(key)`            | the recorded calls of a consumed key (`orders.order.create@1`), found through the app's and services' manifests      |
| `seed(key)`                | runs one seeder in the stack (`POST /__stackra/e2e/seed`)                                                            |
| `loginAs(page, actor)`     | signs a test actor in on the page's context (`POST /__stackra/e2e/session`)                                          |
| `evictShell(page)`         | deletes the precached `index.html` shells, so the worker answers with the offline page                               |
| `launchDesktop({ fakes })` | launches `dist/desktop/main.js` under Playwright's Electron with `STACKRA_E2E_FAKES`; `app.openUrl(link)` deep-links |
| `e2ePreset(options)`       | the Playwright config gen writes: projects per runner and RTL locale, `pwa` and `desktop` projects, the stack        |
| `E2E_CONTROL`              | the control route paths the stack serves                                                                             |

```ts
import { axe, expect, loginAs, seed, test } from "@stackra/testing/e2e";

test.beforeEach(async ({ page }) => {
  await seed("orders.demo");
  await loginAs(page, { role: "staff", scope: "ten_1" });
});

test("places a quick order", async ({ page }) => {
  await page.goto("/quick-order");
  await expect(await axe(page)).toHaveNoViolations();
});
```

What the e2e stack must provide (`stackra dev` started by `e2ePreset` with `STACKRA_E2E=1`):

- `POST /__stackra/e2e/seed` with `{ key }` and `POST /__stackra/e2e/session` with `{ role, scope, memberships? }` on
  the app's origin, answering 2xx (the session route sets the session cookie);
- the consumed services from `STACKRA_E2E_SERVICES` on memory drivers, seeded with `STACKRA_E2E_SEEDS`, and
  Cloudflare's Turnstile test keys when `STACKRA_E2E_TURNSTILE=test-keys`;
- in the desktop main process, a bridge named in `STACKRA_E2E_FAKES` answers with its value as `data`.

None of these is served yet; the journeys that use `seed`, `loginAs` or `launchDesktop` fail until they are.

## Production watch

A read-only Playwright smoke against the live hosts, every 15 minutes and after each deploy (STA-3695, lifted from
Tanel's watch). Uptime monitors say a host answers; the watch says the page works. Each member app lists only its
hosts and key pages; the rules, the dedupe and the alerts are these exports from `./e2e`.

| Export                           | What it does                                                                                                 |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `prodWatchPreset(options)`       | the prod config: `.prod.test.ts` specs, one project per locale, device and scheme (EN and AR, desktop and phone, light and dark), Chromium, one retry, two workers, no web server |
| `watchFaults(page, options)`     | records page errors, first-party console errors and 4xx or 5xx responses; `faults()` adds broken images, horizontal overflow and empty `h1` to `h3` |
| `blockWrites(page, options)`     | answers every first-party write (any method but GET, HEAD, OPTIONS) in the browser, so a submit path runs end to end and production gets nothing |
| `appendFaults(file, faults)`     | appends one JSON line per fault, with its signature and time, to the findings file                           |
| `faultSignature`, `dedupeFaults` | one key per fault, with locale, ids, numbers and queries cleaned out, so one fault across variants is one alert |
| `fileFindings(options)`          | the run's findings grouped and filed: a new fault opens one issue, a repeat comments on the open one        |
| `linearFaultTracker(options)`    | the Linear driver of the `FaultTracker` port; a member may pass its own tracker                              |

The watch never signs a real person in and never writes: it has no credentials, and `blockWrites` keeps every
first-party write in the browser.

```ts
// apps/e2e/playwright.prod.config.ts
import { prodWatchPreset } from "@stackra/testing/e2e";

export default {
  ...prodWatchPreset({ root: `${import.meta.dirname}/prod`, baseURL: "https://tanel.app" }),
  globalTeardown: "./prod/file-findings.ts",
};

// apps/e2e/prod/pages.prod.test.ts
import { appendFaults, blockWrites, expect, test, watchFaults } from "@stackra/testing/e2e";

const SITE = { firstParty: ["tanel.app"] };

for (const path of ["/", "/pricing", "/contact"]) {
  test(`shows ${path}`, async ({ page }, info) => {
    await blockWrites(page, SITE);
    const watch = watchFaults(page, SITE);
    await page.goto(`/${info.project.use.locale}${path}`);
    const faults = (await watch.faults()).map((fault) => ({ ...fault, spec: info.title, project: info.project.name }));
    appendFaults(".stackra/prod-watch/findings.jsonl", faults);
    expect(faults).toEqual([]);
  });
}

// apps/e2e/prod/file-findings.ts
import { fileFindings, linearFaultTracker } from "@stackra/testing/e2e";

export default async () => {
  await fileFindings({
    file: ".stackra/prod-watch/findings.jsonl",
    since: new Date(process.env["PROD_WATCH_STARTED"] ?? 0),
    tracker: linearFaultTracker({ apiKey: process.env["LINEAR_API_KEY"] ?? "", teamId: process.env["LINEAR_TEAM_ID"] ?? "" }),
    quiet: [{ match: "overflow | ", reason: "the hero carousel, STA-1234" }],
  });
};
```

- **Add a page:** add its path to a `.prod.test.ts` spec. Every locale, device and colour scheme runs it.
- **Quiet a known fault:** add `{ match, reason }` to `quiet`. `match` is a substring or pattern of the fault's
  signature, which the findings file prints. Remove the entry when the fault is fixed.
- **Schedule and after-deploy run:** declare `observability.prodWatch` in the root `runway.yaml`. Runway then runs the
  watch after each deploy of a watched environment, and `stackra prod-watch units` prints the systemd timer (see the
  `@stackra/runway` README).
- **The ops stack:** the findings file (`.stackra/prod-watch/findings.jsonl`) is one JSON line per fault, read next to
  the uptime checks. The Linear key and team come from the vault through the environment, never a file.

## Fault injection

The fault-injection tests of ADR 0182 decision 4 prove that an at-least-once path (a queue job, an outbox message, a
payment) loses nothing and does nothing twice when a provider or the database fails at the worst moment. They are a
suite inside the tiers, not a sixth tier: `<subject>.fault.test.ts` runs in the unit tier on memory stores, and
`<subject>.fault.int.test.ts` in the integration tier on a real Postgres.

```ts
import { injectFaults, InjectedFaultError, postgresFault } from "@stackra/testing";

// the store removes the finished job, then the answer is lost: the worker must not count it as the job's failure
const store = injectFaults(new MemoryQueueDriver(), [{ method: "remove", when: "after" }]);
const worker = new QueueWorkerService(store.target, clock);
await expect(worker.drain()).rejects.toBeInstanceOf(InjectedFaultError);
expect(store.callsOf("deadLetter")).toEqual([]);

// the provider fails its first two sends with the refusal the code under test expects
const provider = injectFaults(new MessageProvider(), [
  { method: "send", calls: [1, 2], error: () => ProviderDownError.create() },
]);

// on Postgres: the first delete of a job row fails as if the connection dropped
const fault = postgresFault({ name: "job_remove", table: "queue.jobs", on: "delete" });
for (const sql of fault.install) await superuser(sql);
```

- `before` (the default): the target is never reached, as when a request never arrived. `after`: the target acts and
  the answer is lost, as when a commit or a provider call succeeded and the connection dropped before the reply.
- The wrapped target keeps the real object's prototype and runs every method on it, so the target's own internal calls
  are neither recorded nor faulted. A rule naming a method the target lacks throws at once.
- `postgresFault` builds SQL only; run `install` as a superuser or the table's owner and `remove` after. Its counter is
  a sequence, which a rollback does not undo, so a fault that fails inside a transaction still counts. Remember that
  a failed statement aborts its transaction: a fault inside one transaction rolls back everything written before it.
- The tests that use them: `queue-worker.service.fault{,.int}.test.ts` (@stackra/queue),
  `outbox-relay.service.fault{,.int}.test.ts` (@stackra/outbox), `payment.service.fault.test.ts` and
  `postgres-payment-records.driver.fault.int.test.ts` (@stackra/payments).

## A fake, a matcher and a fixture

```ts
// src/testing/loyalty-members.fake.ts
export class LoyaltyMembersFake extends Fake.of(LoyaltyMembers) {
  async isMember(id: MemberId): Promise<boolean> {
    this.record("isMember", id); // read back with calls("isMember")
    return true;
  }
}

// src/testing/to-have-balance.matcher.ts
export const toHaveBalance = createMatcher(
  "toHaveBalance",
  async (ledger: LoyaltyLedger, member: MemberId, points: number) => {
    const actual = await ledger.balance(member);
    return { pass: actual === points, message: () => `expected ${points} points, found ${actual}` };
  },
);
declare module "@stackra/testing" {
  interface Matchers<R> {
    toHaveBalance(member: MemberId, points: number): Promise<R>;
  }
}

// src/testing/points-entry.fixture.ts
export const pointsEntry = factory<PointsEntry>({
  points: 100,
  reference: (i) => `ord_${i}`,
  at: () => new Date(),
});
```

## `./node`

The load tier's kit (ADR 0182 decision 4, STA-317). A `<subject>.load.test.ts` serves its subject in its own process
and drives it with k6, then checks what the subject did with the load (every job run, every message relayed) and keeps
the numbers. `stackra test --tier load` (`pnpm test:load` at the root) runs those files one after another; each skips
itself when no k6 is installed, as an int test skips without `TESTBED_POSTGRES_HOST`.

| Export                                                     | What it does                                                                                                                                        |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `serveLoadTarget(scenarios)`                               | a loopback HTTP server: `POST /scenarios/<name>` runs one unit of that scenario (204, or 500 with the error); `latency(name)` times it server-side |
| `runK6(options)`                                           | one `k6 run` of the built-in script against `target`/`scenario` with the `load` and `thresholds`; answers the summary (`passed`, `crossed`, …)     |
| `soakLoad({ rate, duration })`                             | an arrival-rate load; `STACKRA_LOAD_RATE` and `STACKRA_LOAD_DURATION` override the test's figures (ten minutes in the weekly run)                     |
| `k6Binary()`                                               | `STACKRA_K6`, else `k6` on `PATH`, else `undefined` (skip the file)                                                                                 |
| `writeLoadReport(name, report)`                            | writes `<STACKRA_LOAD_REPORT_DIR>/<name>.json` when that folder is set                                                                              |
| `summariseLatencies`, `percentile`, `k6Args`, `readK6Summary`, `K6_SCENARIO_SCRIPT` | the pieces the above are made of                                                                                         |
| types `LoadScenarios`, `LoadTarget`, `LatencySummary`, `K6Load`, `RunK6Options`, `K6Result` | their shapes                                                                                                                    |

```ts
// src/node/services/__tests__/queue-worker.load.test.ts
import { k6Binary, runK6, serveLoadTarget, soakLoad } from "@stackra/testing/node";

describe.skipIf(k6Binary() === undefined)("the queue under load", () => {
  it("runs every job it took", async () => {
    const target = await serveLoadTarget({ push: () => queue.push(SendAction, {}).then(() => {}) });
    const result = await runK6({
      target: target.url,
      scenario: "push",
      load: soakLoad({ rate: 200, duration: "30s" }),
      thresholds: { http_req_failed: ["rate<0.001"] },
    });
    expect(result.crossed).toEqual([]);
    await target.close();
  });
});
```

## Notes

- `freezeClock` and `freezeIds` restore themselves when called inside a test or `beforeEach`. Called in `beforeAll`,
  the state holds for the rest of the file; run the returned function in `afterAll` to end it earlier.
- `freezeIds` does not cover `crypto.randomUUID`.
- A spy of `Fake.of` is made on the first read of a lowerCamel name the fake lacks; `then`, `toJSON` and the other
  names promises, JSON and printers probe for are never spied, so a fake can be awaited and printed.
- `vi.mock` must hoist when `vi` comes from `vitest`, and this package re-exports no `vi` (ADR 0269 decision 4, note of
  2026-10-24); `src/__tests__/mock-hoisting.test.ts` is the gate.
