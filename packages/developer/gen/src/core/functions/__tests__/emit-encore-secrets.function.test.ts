/**
 * Stackra file contract:
 * Purpose: unit tests of `emitEncoreSecrets`, `encoreSecretNames` and `runwaySelects`: a service whose runway selects
 *          `config.secrets.store: encore` gets `stackra-encore/<member>/secrets.ts` with one top-level
 *          `secret("<name>")` per secret name of its manifest `env` section (here its events signing keys), under the
 *          Encore name the manifest records (the `@Secret` name, or the adopted one), handed to `provideEncoreSecrets`
 *          by `@Secret` name; a service on another store, or with no secret, and a package get none, because Encore
 *          refuses to deploy while a declared secret is unset.
 * Boundary: test only; runs on the cross-app producer IR fixture and the manifest built from it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0173; ADR 0124; STA-2935.
 */
import { describe, expect, it } from "@stackra/testing";

import { buildManifest } from "#core/functions/build-manifest.function";
import { emitEncoreSecrets } from "#core/functions/emit-encore-secrets.function";
import { encoreSecretNames } from "#core/functions/encore-secret-names.function";
import { runwaySelects } from "#core/functions/runway-selects.function";
import type { MemberIR } from "#core/types/member-ir.type";
import { PRODUCER_IR } from "#core/__tests__/fixtures/cross-app-ir.fixture";
import { LOYALTY_KIT_IR } from "#core/__tests__/fixtures/loyalty-kit-ir.fixture";

/** The pay service with runway selecting the `store` secret store in production. */
function pay(store: string, encore?: MemberIR["encore"]): MemberIR {
  return {
    ...PRODUCER_IR,
    runwayConfig: { production: { "config.secrets": { store } } },
    ...(encore === undefined ? {} : { encore }),
  };
}

describe("runwaySelects", () => {
  it("is true when one environment of a service sets the field to the value", () => {
    expect(runwaySelects(pay("encore"), "config.secrets", "store", "encore")).toBe(true);
    expect(runwaySelects(pay("memory"), "config.secrets", "store", "encore")).toBe(false);
    expect(runwaySelects(PRODUCER_IR, "config.secrets", "store", "encore")).toBe(false);
    expect(
      runwaySelects(
        {
          ...LOYALTY_KIT_IR,
          runwayConfig: { production: { "config.secrets": { store: "encore" } } },
        },
        "config.secrets",
        "store",
        "encore",
      ),
    ).toBe(false);
  });
});

describe("encoreSecretNames", () => {
  it("lists the env section's secret names, sorted, only for a service on the encore store", () => {
    expect(encoreSecretNames(pay("encore"))).toEqual([
      "PAY_EVENTS_SIGNING_KEY",
      "STACKRA_EVENTS_SIGNING_KEY",
    ]);
    expect(encoreSecretNames(pay("aws_secrets_manager"))).toEqual([]);
  });
});

describe("emitEncoreSecrets", () => {
  it("declares one top-level secret per name and provides each reader under its @Secret name", () => {
    const ir = pay("encore");
    const file = emitEncoreSecrets(ir, buildManifest(ir).manifest);
    expect(file?.path).toBe("stackra-encore/pay/secrets.ts");
    expect(file?.content).toContain('import { provideEncoreSecrets } from "@stackra/config";');
    expect(file?.content).toContain('import { secret } from "encore.dev/config";');
    expect(file?.content).toContain(
      'const secretPayEventsSigningKey = secret("PAY_EVENTS_SIGNING_KEY");',
    );
    expect(file?.content).toContain(
      'const secretStackraEventsSigningKey = secret("STACKRA_EVENTS_SIGNING_KEY");',
    );
    expect(file?.content).toContain(
      [
        "provideEncoreSecrets({",
        "  PAY_EVENTS_SIGNING_KEY: secretPayEventsSigningKey,",
        "  STACKRA_EVENTS_SIGNING_KEY: secretStackraEventsSigningKey,",
        "});",
      ].join("\n"),
    );
  });

  it("reads an adopted secret from the existing app's Encore name, still under its @Secret name", () => {
    const ir = pay("encore", { secrets: { PAY_EVENTS_SIGNING_KEY: "PayEventsSigningKey" } });
    const content = emitEncoreSecrets(ir, buildManifest(ir).manifest)?.content ?? "";
    expect(content).toContain('const secretPayEventsSigningKey = secret("PayEventsSigningKey");');
    expect(content).toContain("  PAY_EVENTS_SIGNING_KEY: secretPayEventsSigningKey,");
  });

  it("writes nothing for a service on another store, nor for a package", () => {
    const ir = pay("memory");
    expect(emitEncoreSecrets(ir, buildManifest(ir).manifest)).toBeUndefined();
    expect(
      emitEncoreSecrets(LOYALTY_KIT_IR, buildManifest(LOYALTY_KIT_IR).manifest),
    ).toBeUndefined();
  });
});
