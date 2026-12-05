/**
 * Stackra file contract:
 * Purpose: unit tests of `composeDeployOf`, the Compose target's plan (STA-3273): the proof app's two members, one
 *          image each, give the golden Compose file byte for byte (postgres, roles, migrate, nsqd, app-catalogue,
 *          app-channels; every image pinned; every secret a `${NAME}`), the roles SQL and the secret names; each member
 *          runs in its own process named by its member key, with its hosted list, queue and scheduler namespaces and
 *          the self-hosted marker, an adopted engine name never reaching any of them (R4-H1); one image for several
 *          members, a member with no image and an image for no member are refused (R4-H2); an app of one member runs
 *          one image as `app`, still as that member; each service sees only the secrets it needs; the app is published
 *          on 127.0.0.1 only, hardened, and runs the in-process scheduler only when there is a cron; a group with no
 *          database or topic gets neither; a registry-pinned app image may be pulled; and every refusal returns no
 *          file.
 * Boundary: test only; pure input.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); the 2026-12-04 loop 1 plan, step 10 and item A3; ADR 0173.
 */
import { describe, expect, it } from "@stackra/testing";
import { stringify } from "yaml";

import {
  COMPOSE_FACTS,
  goldenBody,
} from "#core/functions/__tests__/fixtures/compose-facts.fixture";
import { composeDeployOf } from "#core/functions/compose-deploy-of.function";
import type { ComposeDeployInput } from "#core/types/compose-deploy-input.type";

/** A digest-pinned image of `name`. */
const pinned = (name: string): string => `${name}@sha256:${"a".repeat(64)}`;

/** The proof's member images: local image ids, one per member. */
const IMAGES = {
  catalogue: `sha256:${"b".repeat(64)}`,
  channels: `sha256:${"c".repeat(64)}`,
};

/** The proof's input with one image for the whole app (refused for two members). */
const SINGLE: ComposeDeployInput = {
  project: "compose-proof",
  environment: "production",
  image: IMAGES.catalogue,
  postgresImage: pinned("postgres:17-alpine"),
  nsqImage: pinned("nsqio/nsq:v1.3.0"),
  hostPort: 18_080,
  facts: COMPOSE_FACTS,
  memberSecrets: ["STACKRA_AUTH_SIGNING_KEY"],
};

/** The proof's input: one local image per member, the default images, port 18080. */
const INPUT: ComposeDeployInput = { ...SINGLE, serviceImages: IMAGES };

/** An app of one member (`channels`, with the cron), which may run one image as `app`. */
const ONE: ComposeDeployInput = {
  ...SINGLE,
  image: IMAGES.channels,
  facts: {
    ...COMPOSE_FACTS,
    services: ["channels"],
    members: [{ member: "channels", service: "channels" }],
    crons: [{ name: "channels-publish-tick", service: "channels" }],
    probes: "channels",
  },
};

describe("composeDeployOf", () => {
  it("runs each member in its own process when the build made one image per member (STA-3273)", () => {
    const serviceImages = IMAGES;
    const plan = composeDeployOf({
      ...INPUT,
      replicas: 2,
      serviceImages,
      facts: { ...COMPOSE_FACTS, probes: "channels" },
    });
    const services = plan.document?.services ?? {};
    expect(Object.keys(services)).toEqual([
      "postgres",
      "roles",
      "migrate",
      "nsqd",
      "app-catalogue",
      "app-channels",
    ]);
    const catalogue = services["app-catalogue"];
    const channels = services["app-channels"];
    expect(catalogue?.image).toBe(serviceImages.catalogue);
    expect(channels?.image).toBe(serviceImages.channels);
    // Ports follow on: two replicas each.
    expect(catalogue?.ports).toEqual(["127.0.0.1:18080-18081:8080"]);
    expect(channels?.ports).toEqual(["127.0.0.1:18082-18083:8080"]);
    // Only the member with crons starts the scheduler; each keeps its queue names apart by its key.
    expect(catalogue?.environment).toMatchObject({
      STACKRA_SCHEDULER: "in-process",
      STACKRA_QUEUE_WORKER: "in-process",
      STACKRA_QUEUE_NAMESPACE: "catalogue",
      STACKRA_SCHEDULER_NAMESPACE: "catalogue",
      STACKRA_HOSTED_SERVICES: "catalogue",
      STACKRA_HOSTING: "compose",
    });
    expect(channels?.environment).not.toHaveProperty("STACKRA_SCHEDULER");
    expect(channels?.environment).toMatchObject({
      STACKRA_QUEUE_NAMESPACE: "channels",
      STACKRA_HOSTED_SERVICES: "channels",
    });
    // The probe routes' owner is checked on /readyz, the other member on the engine's own health route.
    expect(JSON.stringify(channels?.healthcheck)).toContain("/readyz");
    expect(JSON.stringify(catalogue?.healthcheck)).toContain("/__encore/healthz");
    // A member with no image is refused.
    const missing = composeDeployOf({
      ...INPUT,
      serviceImages: { catalogue: serviceImages.catalogue },
    });
    expect(missing.document).toBeUndefined();
    expect(missing.issues.map((issue) => issue.code)).toEqual(["compose_image_missing"]);
  });

  it("names every per-member setting by member key, never by an adopted engine name (R4-H1)", () => {
    // golden adopted-encore-names: member shop runs as the engine service orders
    const facts = {
      ...COMPOSE_FACTS,
      services: ["channels", "orders"],
      members: [
        { member: "channels", service: "channels" },
        { member: "shop", service: "orders" },
      ],
      crons: [{ name: "shop-publish-tick", service: "shop" }],
      probes: "shop",
    };
    const plan = composeDeployOf({
      ...INPUT,
      serviceImages: { channels: IMAGES.channels, shop: IMAGES.catalogue },
      facts,
    });
    expect(plan.issues).toEqual([]);
    const services = plan.document?.services ?? {};
    expect(Object.keys(services)).toContain("app-shop");
    expect(Object.keys(services)).not.toContain("app-orders");
    expect(services["app-shop"]?.environment).toMatchObject({
      STACKRA_HOSTED_SERVICES: "shop",
      STACKRA_QUEUE_NAMESPACE: "shop",
      STACKRA_SCHEDULER_NAMESPACE: "shop",
      STACKRA_SCHEDULER: "in-process",
    });
    expect(JSON.stringify(services["app-shop"]?.healthcheck)).toContain("/readyz");
    expect(JSON.stringify(plan.document)).not.toContain("orders");
  });

  it("refuses one image for several members, and an image for no member (R4-H2)", () => {
    const single = composeDeployOf(SINGLE);
    expect(single.document).toBeUndefined();
    expect(single.issues.map((issue) => issue.code)).toEqual(["compose_image_single"]);
    expect(single.issues[0]?.message).toContain("--image catalogue=<image>,channels=<image>");
    const unknown = composeDeployOf({
      ...INPUT,
      serviceImages: { ...IMAGES, orders: IMAGES.channels },
    });
    expect(unknown.issues.map((issue) => issue.code)).toEqual(["compose_image_unknown"]);
  });

  it("refuses several members whose server entries an older gen wrote with no member list (round 7)", () => {
    const { bundled: _bundled, ...older } = COMPOSE_FACTS;
    const plan = composeDeployOf({ ...INPUT, facts: older });
    expect(plan.issues.map((issue) => issue.code)).toEqual(["compose_bundle_missing"]);
    // one member needs none
    const { bundled: _one, ...single } = ONE.facts;
    expect(composeDeployOf({ ...ONE, facts: single }).issues).toEqual([]);
  });

  it("runs an app of one member from one image as app, still as that member", () => {
    const plan = composeDeployOf(ONE);
    expect(plan.issues).toEqual([]);
    expect(plan.document?.services["app"]?.environment).toMatchObject({
      STACKRA_HOSTED_SERVICES: "channels",
      STACKRA_QUEUE_NAMESPACE: "channels",
      STACKRA_HOSTING: "compose",
      STACKRA_SCHEDULER: "in-process",
    });
  });

  it("passes the role passwords to psql through its environment only, and leaves the app reading /readyz", () => {
    const services = composeDeployOf(ONE).document?.services ?? {};
    expect(services["roles"]?.command).toEqual([
      "psql",
      "-v",
      "ON_ERROR_STOP=1",
      "-f",
      "/stackra/roles.sql",
    ]);
    expect(JSON.stringify(services["roles"]?.command)).not.toContain("PASSWORD");
    expect(services["migrate"]?.environment?.["STACKRA_DB_APP_ROLE"]).toBe("stackra_app");
    expect(JSON.stringify(services["app"]?.healthcheck?.test)).toContain("/readyz");
    expect(services["nsqd"]).toMatchObject({
      cap_drop: ["ALL"],
      security_opt: ["no-new-privileges:true"],
    });
  });

  it("runs several replicas on a range of loopback ports", () => {
    const app = composeDeployOf({ ...ONE, replicas: 2 }).document?.services["app"];
    expect(app?.ports).toEqual(["127.0.0.1:18080-18081:8080"]);
    expect(app?.deploy).toEqual({ replicas: 2 });
  });

  it("refuses crons with no in-process scheduler, a reserved secret name and no replica", () => {
    const { scheduler: _scheduler, ...withoutScheduler } = COMPOSE_FACTS;
    const plan = composeDeployOf({
      ...INPUT,
      replicas: 0,
      facts: withoutScheduler,
      memberSecrets: [
        "STACKRA_AUTH_SIGNING_KEY",
        "STACKRA_DB_ADMIN_PASSWORD",
        "NODE_OPTIONS",
        "STACKRA_QUEUE_WORKER",
        "STACKRA_HOSTING",
      ],
    });
    expect(plan.document).toBeUndefined();
    expect(plan.issues.map((issue) => issue.code)).toEqual([
      "compose_secret_reserved",
      "compose_secret_reserved",
      "compose_secret_reserved",
      "compose_secret_reserved",
      "compose_scheduler_missing",
      "compose_replicas_invalid",
    ]);
  });

  it("plans the golden Compose file, the roles SQL and the secret names for the proof app", () => {
    const plan = composeDeployOf(INPUT);
    expect(plan.issues).toEqual([]);
    expect(stringify(plan.document, { lineWidth: 0, aliasDuplicateObjects: false })).toBe(
      goldenBody("compose-deploy.fixture.yaml"),
    );
    expect(plan.rolesSql).toBe(goldenBody("compose-roles.fixture.sql"));
    expect(plan.secretNames).toEqual([
      "STACKRA_DB_ADMIN_PASSWORD",
      "STACKRA_DB_APP_PASSWORD",
      "STACKRA_AUTH_SIGNING_KEY",
    ]);
  });

  it("gives each service only the secrets it needs, as placeholders", () => {
    const services = composeDeployOf(ONE).document?.services ?? {};
    expect(Object.keys(services)).toEqual(["postgres", "roles", "migrate", "nsqd", "app"]);
    expect(services["postgres"]?.environment).toEqual({
      POSTGRES_USER: "postgres",
      POSTGRES_PASSWORD: "${STACKRA_DB_ADMIN_PASSWORD}",
    });
    expect(services["migrate"]?.environment?.["PGPASSWORD"]).toBe(
      "${STACKRA_DB_MIGRATOR_PASSWORD}",
    );
    expect(services["migrate"]?.environment).not.toHaveProperty("STACKRA_DB_ADMIN_PASSWORD");
    expect(services["app"]?.environment).toEqual({
      STACKRA_DB_APP_PASSWORD: "${STACKRA_DB_APP_PASSWORD}",
      STACKRA_AUTH_SIGNING_KEY: "${STACKRA_AUTH_SIGNING_KEY}",
      STACKRA_SCHEDULER: "in-process",
      STACKRA_QUEUE_WORKER: "in-process",
      STACKRA_QUEUE_NAMESPACE: "channels",
      STACKRA_SCHEDULER_NAMESPACE: "channels",
      STACKRA_HOSTED_SERVICES: "channels",
      STACKRA_HOSTING: "compose",
    });
  });

  it("starts the app after the migrations, hardened and on the loopback interface only", () => {
    const app = composeDeployOf(ONE).document?.services["app"];
    expect(app?.depends_on).toEqual({
      migrate: { condition: "service_completed_successfully" },
      nsqd: { condition: "service_healthy" },
    });
    expect(app?.ports).toEqual(["127.0.0.1:18080:8080"]);
    expect(app).toMatchObject({
      pull_policy: "never",
      read_only: true,
      cap_drop: ["ALL"],
      security_opt: ["no-new-privileges:true"],
    });
  });

  it("leaves out the database, the queue and the scheduler when the group has none", () => {
    const plan = composeDeployOf({
      ...ONE,
      image: pinned("registry.example.com/acme"),
      facts: { ...ONE.facts, databases: [], topics: [], crons: [], secrets: [] },
      memberSecrets: [],
    });
    expect(plan.issues).toEqual([]);
    expect(Object.keys(plan.document?.services ?? {})).toEqual(["app"]);
    expect(plan.document?.volumes).toEqual({});
    expect(plan.rolesSql).toBeUndefined();
    expect(plan.secretNames).toEqual([]);
    // only the member it boots, as no database means no queue or scheduler namespace
    expect(plan.document?.services["app"]?.environment).toEqual({
      STACKRA_HOSTED_SERVICES: "channels",
      STACKRA_HOSTING: "compose",
    });
    expect(plan.document?.services["app"]?.pull_policy).toBe("missing");
  });

  it("refuses unpinned images, an undeclared secret, a bad port, bad names and a missing migrate command", () => {
    const { migrate: _migrate, ...withoutMigrate } = COMPOSE_FACTS;
    const plan = composeDeployOf({
      ...ONE,
      project: "Compose Proof",
      image: "acme:latest",
      postgresImage: "postgres:17",
      hostPort: 70_000,
      facts: { ...withoutMigrate, services: ONE.facts.services, members: ONE.facts.members },
      memberSecrets: [],
    });
    expect(plan.document).toBeUndefined();
    expect(plan.rolesSql).toBeUndefined();
    expect(plan.issues.map((issue) => issue.code)).toEqual([
      "compose_name_invalid",
      "compose_image_unpinned",
      "compose_image_unpinned",
      "compose_port_invalid",
      "compose_secret_undeclared",
      "compose_migrate_missing",
    ]);
    expect(plan.issues.map((issue) => issue.message).join("\n")).not.toMatch(/encore/i);
  });
});
