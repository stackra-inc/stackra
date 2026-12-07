/**
 * Stackra file contract:
 * Purpose: `WORKER_NOTES_IR`, a notes service sent to Workers in staging and production, with every Workers selection
 *          the emitters read: Hyperdrive (`database.driver: hyperdrive`), Durable Object locks and realtime rooms, an
 *          R2 disk, the KV cache, one `@Secret` moved to the Secrets Store; and `WORKER_NOTES_QUEUES` and
 *          `WORKER_NOTES_CRONS`, the rows the queue and scheduler lanes' planners answer for it (tests mock them).
 * Boundary: test data only, shared by the Workers emitter tests; `worker-facts.json` is the facts gen writes for it,
 *           which Runway's `WORKER_BUILD_FACTS_SCHEMA` tests parse too, so the two shapes stay equal.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 2 to 5).
 */
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { MemberIR } from "#core/types/member-ir.type";
import type { ShapeIR } from "#core/types/shape-ir.type";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";
import type { WorkerTargetIR } from "#core/types/worker-target-ir.type";

/** The service's config class, whose schema declares one secret. */
const NOTES_CONFIG: DeclaredClass = {
  name: "NotesConfig",
  kind: "config",
  module: "notes",
  file: "src/config/notes.config.ts",
  importPath: "#config/notes.config",
  options: { schema: { $class: "NotesOptions", from: "#core/schemas/notes-options.schema" } },
  deps: [],
  facets: [],
  methods: [],
  refusals: [],
  statics: {},
  traits: [],
};

/** The config's schema: one secret field. */
const NOTES_OPTIONS = {
  name: "NotesOptions",
  kind: "schema",
  module: "notes",
  file: "src/core/schemas/notes-options.schema.ts",
  importPath: "#core/schemas/notes-options.schema",
  fields: [
    {
      name: "signingKey",
      optional: false,
      nullable: false,
      type: { kind: "string" },
      rules: [],
      secret: { name: "NOTES_SIGNING_KEY" },
    },
  ],
  relations: [],
} as unknown as ShapeIR;

/** The Runway values each Workers environment sets. */
const WORKER_VALUES = {
  database: { driver: "hyperdrive" },
  locking: { driver: "durable_object" },
  realtime: { driver: "durable_object" },
  filesystem: { disk: "r2" },
  cache: { driver: "workers" },
};

/** The notes service on Workers; its Workers target is always set, so a test can lend it to another IR. */
export const WORKER_NOTES_IR: MemberIR & { readonly workers: WorkerTargetIR } = {
  member: "notes",
  package: "@acme/service-notes",
  version: "1.0.0",
  layout: "service",
  modules: [],
  classes: [NOTES_CONFIG],
  shapes: [NOTES_OPTIONS],
  enums: [],
  files: [],
  dependencies: [],
  errors: [],
  // a service wires its ports through the container, so gen writes its Workers wiring
  packages: ["@stackra/app", "@stackra/container", "@stackra/database", "@stackra/outbox"],
  runwayConfig: { production: WORKER_VALUES, staging: WORKER_VALUES },
  workers: {
    environments: ["production", "staging"],
    cronMode: "tick",
    secretsStore: { NOTES_SIGNING_KEY: "NOTES_SIGNING_KEY" },
    version: { binding: "CF_VERSION_METADATA", header: "x-stackra-version", route: "/-/version" },
    probes: { health: "/healthz", ready: "/readyz" },
  },
};

/** The queues `workerQueuesOf` answers for the notes service: its job queue and its own event. */
export const WORKER_NOTES_QUEUES: WorkerBuildFacts["queues"] = [
  { name: "notes-jobs", binding: "QUEUE_NOTES_JOBS", consume: true, carries: "jobs" },
  {
    name: "notes-note-created-v1",
    binding: "QUEUE_NOTES_NOTE_CREATED_V1",
    consume: true,
    carries: "events",
  },
];

/** The Cron Triggers `workerCronsOf` answers for it in `tick` mode: the minute tick and the outbox relay. */
export const WORKER_NOTES_CRONS: WorkerBuildFacts["crons"] = [
  // one row per expression, its steps joined by a space, as the scheduler lane's planner writes them
  { cron: "* * * * *", runs: "tick relay" },
];
