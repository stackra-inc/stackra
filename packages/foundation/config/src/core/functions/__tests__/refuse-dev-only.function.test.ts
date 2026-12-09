/**
 * Stackra file contract:
 * Purpose: unit tests of `refuseDevOnly` and `RUNNING_ENVIRONMENT_SCHEMA`: a deployed environment refuses each named
 *          field's dev-only value (`memory` by default, or the values the field lists) with an issue naming the field,
 *          the value and the runway key to set; `dev` and `test` allow it; a durable value passes everywhere; and
 *          through `buildConfig` the refusal is a `ConfigInvalidError` whose environment comes from
 *          `STACKRA_ENVIRONMENT` only (STA-3944).
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0541 (amendment of
 *                     2026-12-09); STA-2844; STA-3944.
 */
import { describe, expect, it } from "@stackra/testing";
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

import { Config } from "#core/bases/config.base";
import { RUNNING_ENVIRONMENT_SCHEMA } from "#core/constants/running-environment-schema.constant";
import { StackraEnvironment } from "#core/enums/stackra-environment.enum";
import { ConfigInvalidError } from "#core/errors/config-invalid.error";
import { buildConfig } from "#core/functions/build-config.function";
import { refuseDevOnly } from "#core/functions/refuse-dev-only.function";

/** A schema with one memory-by-default field, one ephemeral-by-default field and one free field. */
const SCHEMA = z
  .object({
    store: z.enum(["memory", "postgres"]).default("memory"),
    signer: z.string().min(1).default("ephemeral"),
    label: z.string().default("memory"),
    environment: RUNNING_ENVIRONMENT_SCHEMA,
  })
  .superRefine(
    refuseDevOnly("demo.things", {
      store: {
        why: "keeps the things in one process and loses them on restart",
        select: "postgres",
      },
      signer: {
        values: ["ephemeral", "memory"],
        why: "makes a new key on every start",
        select: "kms",
      },
    }),
  );

/** The shape class the configuration below reads. */
class DemoOptions extends Schema {
  store: "memory" | "postgres" = "memory";

  signer = "ephemeral";

  label = "memory";

  environment: StackraEnvironment = StackraEnvironment.Dev;
}

registerSchemas([[DemoOptions, SCHEMA]]);

/** The configuration, its environment runtime-only. */
class DemoConfig extends Config({
  schema: DemoOptions,
  env: { environment: "STACKRA_ENVIRONMENT" },
}) {}

describe("refuseDevOnly", () => {
  it("allows every dev-only value in dev and test", () => {
    for (const environment of [StackraEnvironment.Dev, StackraEnvironment.Test])
      expect(SCHEMA.safeParse({ environment }).success).toBe(true);
  });

  it.each([StackraEnvironment.Preview, StackraEnvironment.Staging, StackraEnvironment.Production])(
    "refuses each named field's dev-only value in %s, naming the field and what to set",
    (environment) => {
      const result = SCHEMA.safeParse({ environment });
      expect(result.success).toBe(false);
      expect(result.error?.issues.map(({ path, message }) => ({ path, message }))).toEqual([
        {
          path: ["store"],
          message:
            `the memory driver keeps the things in one process and loses them on restart, so ${environment} ` +
            "refuses it: select postgres (runway config.demo.things.store)",
        },
        {
          path: ["signer"],
          message:
            `the ephemeral driver makes a new key on every start, so ${environment} refuses it: select kms ` +
            "(runway config.demo.things.signer)",
        },
      ]);
    },
  );

  it("passes a durable value and leaves unnamed fields alone", () => {
    expect(
      SCHEMA.safeParse({ store: "postgres", signer: "kms", environment: "production" }).success,
    ).toBe(true);
  });

  it("refuses at boot through buildConfig, reading the environment from STACKRA_ENVIRONMENT only", () => {
    expect(() => buildConfig(DemoConfig, { env: { STACKRA_ENVIRONMENT: "staging" } })).toThrow(
      ConfigInvalidError,
    );
    expect(() =>
      buildConfig(DemoConfig, {
        env: { STACKRA_ENVIRONMENT: "staging" },
        values: { store: "postgres", signer: "kms" },
      }),
    ).not.toThrow();
    expect(buildConfig(DemoConfig, { env: {} }).store).toBe("memory");
    // a value for the environment is refused: it is runtime-only (STA-2844)
    expect(() => buildConfig(DemoConfig, { values: { environment: "dev" } })).toThrow(
      ConfigInvalidError,
    );
  });
});
