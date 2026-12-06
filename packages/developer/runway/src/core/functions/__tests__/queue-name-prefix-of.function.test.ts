/**
 * Stackra file contract:
 * Purpose: unit tests of `queueNamePrefixOf`: the default template gives each environment its own prefix, a fixed
 *          prefix renders as written, and a template that needs an environment none was given for, or renders into a
 *          name Cloudflare Queues would refuse, is refused naming the setting.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 2 and 4).
 */
import { describe, expect, it } from "@stackra/testing";

import { WORKER_SERVICE_SETTINGS_SCHEMA } from "#core/constants/worker-service-settings-schema.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { queueNamePrefixOf } from "#core/functions/queue-name-prefix-of.function";

/** The default template the schema fills in. */
const DEFAULT = WORKER_SERVICE_SETTINGS_SCHEMA.parse({}).queues.namePrefix;

describe("queueNamePrefixOf", () => {
  it("defaults to the environment, so staging and production never share a queue", () => {
    expect(DEFAULT).toBe("{environment}-");
    expect(queueNamePrefixOf(DEFAULT, "staging", "example")).toBe("staging-");
    expect(queueNamePrefixOf(DEFAULT, "production", "example")).toBe("production-");
  });

  it("renders a fixed prefix, alone or around the environment", () => {
    expect(queueNamePrefixOf("", undefined, "example")).toBe("");
    expect(queueNamePrefixOf("acme-", undefined, "example")).toBe("acme-");
    expect(queueNamePrefixOf("acme-{environment}-", "staging", "example")).toBe("acme-staging-");
  });

  it("refuses a template with no environment to render, and a prefix Cloudflare would refuse", () => {
    expect(() => queueNamePrefixOf(DEFAULT, undefined, "example")).toThrow(RunwayInvalidError);
    expect(() => queueNamePrefixOf(DEFAULT, "load_test", "example")).toThrow(
      /targets\.cloudflare-workers\.members\.example\.service\.queues\.namePrefix/,
    );
  });

  it("is refused by the schema when it is not a prefix template", () => {
    expect(
      WORKER_SERVICE_SETTINGS_SCHEMA.safeParse({ queues: { namePrefix: "{member}-" } }).success,
    ).toBe(false);
    expect(
      WORKER_SERVICE_SETTINGS_SCHEMA.safeParse({ queues: { namePrefix: "acme" } }).success,
    ).toBe(false);
  });
});
