/**
 * Stackra file contract:
 * Purpose: the golden snapshot tests of gen's frozen interface (STA-1320): each fixture workspace under
 *          `packages/developer/gen/__golden__/<fixture>/input/` is copied to `.cache/golden/<fixture>/`, `generate`
 *          runs over its members in order, and every file the runs wrote or changed (outside `node_modules`) must
 *          equal the committed tree in `<fixture>/expected/`, and the refusals and warnings must equal
 *          `<fixture>/refusals.json`. A fixture's input overlays its base's, which may overlay its own base.
 *          A clean member is also checked again (`check: true`) and must report nothing stale. A service's engine tree
 *          is written into its engine root `<workspace>/.engine/<member>` (outside the member, ADR 0091 amendment of
 *          2026-12-09), so the expected tree records it under `.engine/` and links are never recorded. With
 *          `UPDATE_GOLDEN=1` the run rewrites `expected/` and `refusals.json` instead of comparing; that is the only
 *          way the expected output changes, and its diff is reviewed like code.
 * Boundary: test only; reads `__golden__/`, writes only `.cache/golden/` (gitignored) and, with `UPDATE_GOLDEN=1`,
 *           the fixtures' `expected/` and `refusals.json`. Every golden file carries a `.golden` suffix so no tool
 *           (tsc, oxlint, oxfmt, knip, validate) reads fixture sources or expected output as repository code; the
 *           runner strips it. `input/_modules/` is written as `node_modules/` (git never tracks `node_modules`); the
 *           fixture's `pnpm-workspace.yaml` bounds `dependencyPath`, so dependency manifests and lang catalogues come
 *           from those stubs only, never from the repository's packages (types still resolve through gen's own).
 *           Absolute fixture paths are written as `<workspace>`, so the snapshots do not depend on the machine.
 * Runtime: node (vitest)
 * Governing contract: STA-1320 (freeze gen's interface: generated file set, paths and refusal codes); ADR 0294
 *                     (decisions 10 and 22); ADR 0295 (decision 5); ADR 0022 (test placement); ADR 0091 (amendment of
 *                     2026-12-09); STA-3916.
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@stackra/testing";

import { generate } from "#node/functions/generate.function";

/** Where the fixtures live and where they run. */
const GOLDEN = fileURLToPath(new URL("../../../__golden__/", import.meta.url));
const CACHE = fileURLToPath(new URL("../../../.cache/golden/", import.meta.url));

/** `UPDATE_GOLDEN=1` rewrites the expected output instead of comparing with it. */
const UPDATE = process.env["UPDATE_GOLDEN"] === "1";

/** The suffix every golden file carries, and the input folder written as `node_modules`. */
const SUFFIX = ".golden";
const MODULES = "_modules";

/** One fixture: its members in run order (producers first) and an optional base fixture its input overlays. */
interface GoldenFixture {
  readonly name: string;
  readonly members: readonly string[];
  readonly base?: string;
}

/**
 * The fixtures, one per member kind (STA-1320) and one per whole-run refusal. A refusal fixture overlays a few files
 * on its base fixture's input.
 */
const FIXTURES: readonly GoldenFixture[] = [
  { name: "service", members: ["services/shop"] },
  { name: "package-drivers", members: ["packages/shop"] },
  { name: "app-clients", members: ["services/channels", "apps/web"] },
  { name: "docs", members: ["apps/handbook"] },
  { name: "consumer", members: ["services/catalogue", "services/channels"] },
  { name: "i18n-packages", members: ["packages/customers"] },
  // A service sharing a module key (`plans`) with a service it depends on for a contract: the member keeps `plans`, the
  // dependency's moves under its member key (`payments.plans`) instead of an i18n_namespace_clash.
  { name: "i18n-consumed-service", members: ["services/billing"] },
  { name: "member-module-alias", members: ["services/payments"] },
  // The cross-app relay (STA-1910): a listener of a contract-only producer's event gets the inbox; a runway `events`
  // block makes the service a producer. The plain `consumer` and `service` fixtures stay byte-identical.
  {
    name: "cross-app-consumer",
    base: "consumer",
    members: ["services/catalogue", "services/channels"],
  },
  { name: "cross-app-producer", base: "service", members: ["services/shop"] },
  // A dependency imported only through `<package>/contracts` is hosted contracts-only (STA-2567): its event is in the
  // manifest, none of its models or permissions.
  { name: "contracts-only-host", base: "service", members: ["services/shop"] },
  // A port injected from `<package>/contracts` keeps the package hosted: its memory driver binds the port.
  { name: "contracts-port-host", base: "service", members: ["services/shop"] },
  // A runway that names an OTLP collector for production gets `#stackra/tracing`, and the server entry wraps its wiring
  // with `withTracing`: the logger's `otlp` Tracer driver, the service named after its member (A8).
  { name: "otlp-tracing", base: "contracts-port-host", members: ["services/shop"] },
  // An anonymous-only action still gets its route, served with `auth: false` (STA-2578).
  { name: "anonymous-route", base: "service", members: ["services/shop"] },
  // Typed Encore endpoints behind the app's own auth handler (STA-2934): api<Input, Output>() typed by wire types from
  // the manifest's schemas, auth: true unless anonymous, answered by answerTyped with the actor from the auth data.
  { name: "typed-endpoints", base: "service", members: ["services/shop"] },
  // A package imported only through ./contracts that drives a port gen binds without injection stays hosted (STA-2584):
  // the shop publishes OrderPaid, so its EventOutbox table comes from the outbox it reaches only by a type.
  { name: "contracts-pipeline-port", base: "service", members: ["services/shop"] },
  // The pipeline's own ports are bound from what the service declares, not from a constructor (STA-2573): its
  // integration event reaches EventOutbox, its idempotent action IdempotencyStore, and any action the `actions.audit`
  // config row its @stackra/actions manifest lists (STA-1571).
  { name: "pipeline-ports", base: "service", members: ["services/shop"] },
  // A service that receives provider webhooks gets its inbound route's Encore adapters, one pair per Integration
  // path, reading no credential (STA-1955).
  { name: "webhook-route", base: "service", members: ["services/shop"] },
  // A package's own routes get the `Routes` ref table (`#stackra/routes`), keyed as its manifest records them.
  { name: "package-routes", base: "package-drivers", members: ["packages/shop"] },
  { name: "refusal-reader", base: "package-drivers", members: ["packages/shop"] },
  { name: "refusal-shim-authored", base: "package-drivers", members: ["packages/shop"] },
  { name: "refusal-tool-reason", base: "package-drivers", members: ["packages/shop"] },
  { name: "refusal-encore-stray", base: "service", members: ["services/shop"] },
  { name: "refusal-runway-engine-block", base: "service", members: ["services/shop"] },
  // The root runway's `probes.service` names no host-app member: `probe_service_unknown`, nothing written (STA-3274).
  { name: "refusal-probe-service-unknown", base: "service", members: ["services/shop"] },
  // The shop inside an existing Encore app (services/encore.app): no encore.app of its own, the app's tsconfig paths
  // block, the hand-written service beside it untouched (STA-2932).
  { name: "encore-host-app", base: "service", members: ["services/shop"] },
  // A hand-written route of the host app on /readyz, where the shop serves the app's probes: `probe_path_taken`.
  { name: "refusal-probe-path-taken", base: "encore-host-app", members: ["services/shop"] },
  { name: "refusal-identity-changed", base: "service", members: ["services/shop"] },
  // The shop converted from an existing Encore app keeps its names and routes (STA-2933).
  { name: "adopted-encore-names", base: "service", members: ["services/shop"] },
  // A locked database and topic name the service no longer derives: `identity_changed` (STA-2933).
  { name: "refusal-encore-name-changed", base: "service", members: ["services/shop"] },
  // `encore` written as a reference, not inline: `runtime_name_invalid` on a first conversion, nothing written (STA-2933).
  { name: "refusal-encore-name-not-inline", base: "service", members: ["services/shop"] },
  // The shop on the Encore cache driver, with @Secret fields and two buckets, some names adopted (STA-2935).
  { name: "encore-resources", base: "service", members: ["services/shop"] },
  // Two services of one Encore app sharing one cache cluster (STA-2935): the shop declares it with its policy, billing
  // adopts it `declared: "elsewhere"` and references it with `CacheCluster.named`, never re-declaring it.
  {
    name: "encore-shared-cluster",
    base: "encore-resources",
    members: ["services/shop", "services/billing"],
  },
  // `defineService({ encore })` as a shorthand: the argument is not static data, so `runtime_name_invalid` on the whole
  // call, never read as `{}` with derived names; nothing written (STA-2933).
  { name: "refusal-encore-argument-not-static", base: "service", members: ["services/shop"] },
  // A second action on the derived route's shape: `endpoint_collision` for both, nothing written (STA-340).
  { name: "refusal-endpoint-collision", base: "service", members: ["services/shop"] },
  { name: "refusal-docs-misplaced", base: "docs", members: ["apps/handbook"] },
  { name: "refusal-docs-config", base: "docs", members: ["apps/handbook"] },
  // The producer is not generated, so it has no manifest: `client_service_unknown`, manifest still written.
  { name: "refusal-client-unknown", base: "consumer", members: ["services/channels"] },
];

/**
 * Every file under `root`, relative and `/`-separated, sorted; `node_modules` is skipped, and so is every link (the
 * engine tree links the member's own entries, which the snapshot already holds at their own path).
 */
function filesUnder(root: string): string[] {
  if (!existsSync(root)) return [];
  const found: string[] = [];
  const walk = (folder: string): void => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.isSymbolicLink()) continue;
      const path = join(folder, entry.name);
      if (entry.isDirectory()) walk(path);
      else found.push(relative(root, path).split(sep).join("/"));
    }
  };
  walk(root);
  return found.sort();
}

/** The inputs a fixture's workspace is built from, its base's base first: a base may itself overlay a base. */
function chainOf(fixture: GoldenFixture): string[] {
  const base = FIXTURES.find((candidate) => candidate.name === fixture.base);
  return [...(base === undefined ? [] : chainOf(base)), fixture.name];
}

/** Copies a fixture's `input/` to `target`, stripping `.golden` and writing `_modules/` as `node_modules/`. */
function copyInput(fixture: string, target: string): void {
  const input = join(GOLDEN, fixture, "input");
  for (const path of filesUnder(input)) {
    const out = path.endsWith(SUFFIX) ? path.slice(0, -SUFFIX.length) : path;
    const mapped = out.startsWith(`${MODULES}/`)
      ? `node_modules/${out.slice(MODULES.length + 1)}`
      : out;
    mkdirSync(dirname(join(target, mapped)), { recursive: true });
    cpSync(join(input, path), join(target, mapped));
  }
}

/** The folder of the fixture workspace that holds each member's engine root, as `engineRootOf` mirrors members. */
const ENGINE = ".engine";

/** The workspace's files and their content, absolute paths written as `<workspace>`. */
function snapshot(workspace: string): Map<string, string> {
  return new Map(
    filesUnder(workspace).map((path) => [
      path,
      readFileSync(join(workspace, path), "utf8").replaceAll(workspace, "<workspace>"),
    ]),
  );
}

/**
 * One refusal, warning or info notice as the golden records it: the frozen code and where, never the wording.
 * `severity` mirrors `GenError.severity`: absent on a refusal, `"warning"` or `"info"` (STA-2663) otherwise.
 */
interface GoldenRefusal {
  readonly member: string;
  readonly code: string;
  readonly file: string;
  readonly subject: string;
  readonly severity?: "warning" | "info";
}

describe("gen golden snapshots (STA-1320)", () => {
  for (const fixture of FIXTURES) {
    it(
      `${fixture.name}: writes exactly the committed expected tree`,
      { timeout: 180_000 },
      async () => {
        const workspace = join(CACHE, fixture.name);
        rmSync(workspace, { recursive: true, force: true });
        mkdirSync(workspace, { recursive: true });
        for (const name of chainOf(fixture)) copyInput(name, workspace);

        const before = snapshot(workspace);
        const refusals: GoldenRefusal[] = [];
        for (const member of fixture.members) {
          const root = join(workspace, member);
          // The engine tree goes to an engine root outside the member: here `<workspace>/.engine/<member>`, so the
          // golden records it under `.engine/` and shows that nothing of it lands in the member (ADR 0091, 2026-12-09).
          const result = await generate(root, { engine: join(workspace, ENGINE, member) });
          // A warning is recorded too, so a new one shows up here (STA-340); a refusal carries no severity.
          for (const error of [...(result.warnings ?? []), ...result.errors]) {
            refusals.push({
              member,
              code: error.code,
              file: error.file.replaceAll(workspace, "<workspace>"),
              subject: error.subject,
              ...(error.severity === undefined ? {} : { severity: error.severity }),
            });
          }
          // Determinism: a clean run leaves nothing stale for `stackra gen --check`.
          if (result.errors.length === 0) {
            expect((await generate(root, { check: true })).changed).toEqual([]);
          }
        }

        const produced: Record<string, string> = {};
        for (const [path, content] of snapshot(workspace)) {
          if (before.get(path) !== content) produced[path] = content;
        }

        const expectedRoot = join(GOLDEN, fixture.name, "expected");
        const refusalsFile = join(GOLDEN, fixture.name, `refusals.json${SUFFIX}`);
        if (UPDATE) {
          rmSync(expectedRoot, { recursive: true, force: true });
          for (const [path, content] of Object.entries(produced)) {
            mkdirSync(dirname(join(expectedRoot, `${path}${SUFFIX}`)), { recursive: true });
            writeFileSync(join(expectedRoot, `${path}${SUFFIX}`), content);
          }
          writeFileSync(refusalsFile, `${JSON.stringify(refusals, null, 2)}\n`);
          return;
        }

        expect(
          existsSync(refusalsFile),
          `no golden for ${fixture.name}: run UPDATE_GOLDEN=1 pnpm --filter @stackra/gen exec vitest run src/node/__tests__/golden.test.ts and review the diff`,
        ).toBe(true);
        const expected: Record<string, string> = {};
        for (const path of filesUnder(expectedRoot)) {
          expected[path.slice(0, -SUFFIX.length)] = readFileSync(join(expectedRoot, path), "utf8");
        }
        expect(Object.keys(produced).sort()).toEqual(Object.keys(expected).sort());
        expect(produced).toEqual(expected);
        expect(refusals).toEqual(JSON.parse(readFileSync(refusalsFile, "utf8")) as GoldenRefusal[]);
      },
    );
  }
});
