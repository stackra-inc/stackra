/**
 * Stackra file contract:
 * Purpose: `scanBuildFacts(files, group, engine)`, the build facts of one planned build folder (loop 1 step 10,
 *          STA-3273): the services (`new Service("…")` in `services/<member>/encore.service.ts`, with each member key
 *          beside the engine name it declares, R4-H1), each database
 *          (`new SQLDatabase("…", { migrations: "./…" })`, its folder resolved from the declaring file), each topic
 *          (`new Topic…("…")`) with the subscriptions to it (`new Subscription(<topic>, "…")`, the topic found by the
 *          name it is bound to: in the subscription's own file first, then through that file's relative import of
 *          the name, then the one file that binds it, so two services' `queueDefault` never cross), each cron (`new CronJob("…")`) and each secret the code reads
 *          (`secret("…")`), and whether every service with a cron starts the in-process scheduler in its own engine
 *          files (`startInProcessScheduler(` outside a comment line; re-review: one service's timer ticks only its own
 *          crons), and which service serves the probe routes (`GET /readyz`), so a target that runs one process per
 *          member health-checks each one on the right route (STA-3273), and whether every member's server entry (under
 *          `src/<member>/_stackra/entry/`) hands `createApp` its bundle (`bundled`, round 7), which Runway needs to run
 *          several members.
 *          Runway deploys from these facts without reading the code: a database it creates and
 *          migrates, a topic it routes, a secret it maps.
 * Boundary: pure and textual, as gen's other scans are: a name must be a string literal in the declaring call, and a
 *           subscription's topic must be a binding of one `new Topic` it can find as above. It refuses, so the export
 *           writes nothing: a subscription whose topic it cannot find or that two files bind with no import to
 *           choose between them (`build_topic_unresolved`), two services declaring one HTTP route (`build_route_taken`:
 *           paths are app-wide in one image, and the engine aborts at start on an overlap, so members built together
 *           must share one host app, which gives the probes one owner and a route-exposing package one host), and one
 *           name declared twice
 *           (`build_name_taken`). Only the engine files under `services/` are scanned; the copied sources under `src/`
 *           hold no resource declaration in the shape gen writes. Codes and messages name no engine vendor (A48).
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (gen is Runway's build step); ADR 0091 (amendments of 2026-12-05); loop 1 plan, step 10.
 */
import { RUNTIME_SERVICES_DIR } from "#core/constants/runtime-services-dir.constant";
import type { BuildCron } from "#core/types/build-cron.type";
import type { BuildDatabase } from "#core/types/build-database.type";
import type { BuildFolderFacts } from "#core/types/build-folder-facts.type";
import type { GenError } from "#core/types/gen-error.type";
import type { GeneratedFile } from "#core/types/generated-file.type";

/** `new Service("name")`. */
const SERVICE = /new\s+Service\(\s*["']([^"']+)["']/g;

/**
 * `new SQLDatabase("name"` with an optional migrations folder in the same call's options: `migrations: "./folder"`, or
 * gen's object form `migrations: { path: "./folder" }`.
 */
const DATABASE =
  /new\s+SQLDatabase\(\s*["']([^"']+)["']\s*(?:,\s*\{[^}]*?migrations:\s*(?:\{\s*path:\s*)?["']([^"']+)["'])?/g;

/** `export const binding = new Topic<…>("name"` (the type argument is optional). */
const TOPIC = /(?:export\s+const\s+(\w+)\s*=\s*)?new\s+Topic\s*(?:<[^>]*>)?\(\s*["']([^"']+)["']/g;

/** `new Subscription(binding, "name"`. */
const SUBSCRIPTION = /new\s+Subscription\(\s*(\w+)\s*,\s*["']([^"']+)["']/g;

/** `import { a, b as c } from "./relative"`: the named imports of a relative module. */
const RELATIVE_IMPORT = /import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*["'](\.[^"']*)["']/g;

/** The files a relative import may name, in the order the engine's bundler tries them. */
const IMPORT_SUFFIXES = ["", ".ts", ".js", "/index.ts", "/index.js"] as const;

/** A route row of gen's `api.ts`: `{ method: "GET", path: "/app/notes"`. */
const ROUTE = /\{\s*method:\s*"([A-Z]+)",\s*path:\s*"([^"]+)"/g;

/** `new CronJob("name"`. */
const CRON = /new\s+CronJob\(\s*["']([^"']+)["']/g;

/** `startInProcessScheduler(`: the code starts the self-hosted cron timer (gen's `cron.ts`). */
const IN_PROCESS = /\bstartInProcessScheduler\(/;

/** A member's server entry in the build folder's copied sources: `src/<member>/_stackra/entry/server.ts`. */
const SERVER_ENTRY = /^src\/[^/]+\/_stackra\/entry\/server\.[cm]?[jt]s$/;

/** The member list a server entry hands `createApp`. */
const BUNDLE = /\bbundle:\s*\[/;

/** `secret("NAME")`. */
const SECRET = /\bsecret\(\s*["']([^"']+)["']\s*\)/g;

/** A refusal of the build folder's facts. */
function refusal(
  code: string,
  file: string,
  subject: string,
  message: string,
  fix: string,
): GenError {
  return { code, file, line: 0, column: 0, subject, message, fix };
}

/** Folds `.` and `..` out of a `/`-separated path. */
function normalize(path: string): string {
  const out: string[] = [];
  for (const segment of path.split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") out.pop();
    else out.push(segment);
  }
  return out.join("/");
}

/** Text order, for stable facts. */
function byText(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/**
 * The facts of a planned build folder.
 *
 * @param files - the planned files of the build folder (`planRuntimeFolder`'s), paths relative to its root.
 * @param group - the topology group the folder builds (`app`).
 * @param engine - the exact engine version the folder pins.
 * @returns the facts (without the migrate command and the package manager, which the planner adds) and the refusals.
 * @example
 * scanBuildFacts(plan.files, "app", "1.58.10").facts.databases;
 * // [{ name: "channels", service: "channels", migrations: "services/channels/migrations" }]
 */
export function scanBuildFacts(
  files: readonly GeneratedFile[],
  group: string,
  engine: string,
): {
  readonly facts: Omit<BuildFolderFacts, "packageManager">;
  readonly errors: readonly GenError[];
} {
  const errors: GenError[] = [];
  const services = new Set<string>();
  // Member key (the service folder) to the engine service name it declares.
  const members = new Map<string, string>();
  const databases = new Map<string, BuildDatabase>();
  const topics = new Map<string, Set<string>>();
  // Each file's topic bindings (binding name to topic name), and each file's relative imports (local name to the
  // imported file and the name it exports), so a subscription finds the topic its own code means.
  const bindings = new Map<string, Map<string, string>>();
  const imports = new Map<string, Map<string, { from: string; name: string }>>();
  const subscriptions: { binding: string; name: string; file: string }[] = [];
  // Each HTTP route (method and path, every parameter read as one) and the first service that declares it.
  const routes = new Map<string, string>();
  // The service that declares `GET /readyz`: the probe routes' owner.
  let probes: string | undefined;
  const crons = new Map<string, BuildCron>();
  const secrets = new Set<string>();
  // The services whose own engine files start the in-process scheduler, outside comment lines.
  const started = new Set<string>();
  const seen = new Map<string, string>();

  /** Records `kind`'s `name` once; a second declaration is refused. */
  const claim = (kind: string, name: string, file: string): boolean => {
    const key = `${kind}:${name}`;
    const first = seen.get(key);
    if (first === undefined) {
      seen.set(key, file);
      return true;
    }
    errors.push(
      refusal(
        "build_name_taken",
        file,
        name,
        `The ${kind} ${name} is declared in ${first} and again in ${file}.`,
        `Give each ${kind} one declaration: ${kind} names are app-wide in one image.`,
      ),
    );
    return false;
  };

  // Whether each member's server entry passes its bundle (an older gen's does not).
  const entries = files.filter((file) => SERVER_ENTRY.test(file.path));
  const bundled = entries.length > 0 && entries.every((file) => BUNDLE.test(file.content));
  for (const file of files) {
    if (!file.path.startsWith(`${RUNTIME_SERVICES_DIR}/`) || !/\.[cm]?[jt]sx?$/.test(file.path))
      continue;
    const service = file.path.split("/")[1] ?? "";
    const folder = file.path.slice(0, file.path.lastIndexOf("/"));
    const text = file.content;
    for (const [, name] of text.matchAll(SERVICE))
      if (name !== undefined) {
        services.add(name);
        members.set(service, name);
      }
    for (const [, name, migrations] of text.matchAll(DATABASE)) {
      if (name === undefined || !claim("database", name, file.path)) continue;
      databases.set(name, {
        name,
        service,
        ...(migrations === undefined ? {} : { migrations: normalize(`${folder}/${migrations}`) }),
      });
    }
    for (const [, binding, name] of text.matchAll(TOPIC)) {
      if (name === undefined || !claim("topic", name, file.path)) continue;
      topics.set(name, new Set());
      if (binding !== undefined) {
        const own = bindings.get(file.path) ?? new Map<string, string>();
        own.set(binding, name);
        bindings.set(file.path, own);
      }
    }
    for (const [, names, from] of text.matchAll(RELATIVE_IMPORT)) {
      if (names === undefined || from === undefined) continue;
      const own = imports.get(file.path) ?? new Map<string, { from: string; name: string }>();
      for (const part of names.split(",")) {
        const [exported, local] = part
          .replace(/^\s*type\s+/, "")
          .split(/\s+as\s+/)
          .map((value) => value.trim());
        if (exported)
          own.set(local ?? exported, { from: normalize(`${folder}/${from}`), name: exported });
      }
      imports.set(file.path, own);
    }
    for (const [, binding, name] of text.matchAll(SUBSCRIPTION))
      if (binding !== undefined && name !== undefined && claim("subscription", name, file.path))
        subscriptions.push({ binding, name, file: file.path });
    for (const [, method, path] of text.matchAll(ROUTE)) {
      if (method === undefined || path === undefined) continue;
      const route = `${method} ${path.replaceAll(/:[^/]+/g, ":_")}`;
      if (method === "GET" && path === "/readyz") probes ??= service;
      const first = routes.get(route);
      if (first === undefined) routes.set(route, service);
      else if (first !== service)
        errors.push(
          refusal(
            "build_route_taken",
            file.path,
            `${method} ${path}`,
            `The services ${first} and ${service} both declare ${method} ${path}, and one image serves one path space.`,
            "Put the members in one host app (an engine app folder above them), so one member serves the probes and a package with routes has one host, then generate and export again.",
          ),
        );
    }
    for (const [, name] of text.matchAll(CRON))
      if (name !== undefined && claim("cron job", name, file.path))
        crons.set(name, { name, service });
    for (const [, name] of text.matchAll(SECRET)) if (name !== undefined) secrets.add(name);
    const code = text
      .split("\n")
      .filter((line) => !/^\s*(?:\/\/|\*|\/\*)/.test(line))
      .join("\n");
    if (IN_PROCESS.test(code)) started.add(service);
  }

  /** The topic `binding` names in `file`: its own declaration, its relative import's, or the one file's binding. */
  const topicOf = (binding: string, file: string): string | undefined => {
    const own = bindings.get(file)?.get(binding);
    if (own !== undefined) return own;
    const imported = imports.get(file)?.get(binding);
    if (imported !== undefined)
      for (const suffix of IMPORT_SUFFIXES) {
        const topic = bindings.get(`${imported.from}${suffix}`)?.get(imported.name);
        if (topic !== undefined) return topic;
      }
    const anywhere = [...bindings.values()].flatMap((names) => {
      const topic = names.get(binding);
      return topic === undefined ? [] : [topic];
    });
    return anywhere.length === 1 ? anywhere[0] : undefined;
  };
  for (const { binding, name, file } of subscriptions) {
    const topic = topicOf(binding, file);
    if (topic === undefined) {
      errors.push(
        refusal(
          "build_topic_unresolved",
          file,
          name,
          `The subscription ${name} subscribes to ${binding}, which neither its file, its import nor one other file binds to a topic.`,
          "Subscribe to a topic bound as `const <name> = new Topic(…)` in the same file, or import it by name, as gen writes it.",
        ),
      );
      continue;
    }
    topics.get(topic)?.add(name);
  }

  const sortedNames = <T extends { name: string }>(values: Iterable<T>): T[] =>
    [...values].toSorted((a, b) => byText(a.name, b.name));
  return {
    facts: {
      version: 1,
      group,
      engine,
      services: [...services].toSorted(byText),
      members: [...members.entries()]
        .map(([member, name]) => ({ member, service: name }))
        .toSorted((a, b) => byText(a.member, b.member)),
      databases: sortedNames(databases.values()),
      topics: [...topics.entries()]
        .map(([name, subs]) => ({ name, subscriptions: [...subs].toSorted(byText) }))
        .toSorted((a, b) => byText(a.name, b.name)),
      crons: sortedNames(crons.values()),
      secrets: [...secrets].toSorted(byText),
      ...(probes === undefined ? {} : { probes }),
      ...(bundled ? { bundled: true as const } : {}),
      // Every service with a cron must start the scheduler itself; another service's timer ticks only its own crons.
      ...(crons.size > 0 && [...crons.values()].every((cron) => started.has(cron.service))
        ? { scheduler: "in-process" as const }
        : {}),
    },
    errors,
  };
}
