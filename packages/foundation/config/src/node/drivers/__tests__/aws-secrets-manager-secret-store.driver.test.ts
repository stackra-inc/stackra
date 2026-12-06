/**
 * Stackra file contract:
 * Purpose: unit tests of `AwsSecretsManagerSecretStoreDriver`: it is the `SecretStore` port; `load` reads the ids in
 *          batches of twenty in the configured region, a JSON-object secret gives one secret per string member and a
 *          plain one a secret under its name; every client has a connection timeout, a request timeout that throws
 *          (`timeoutMs`) and at most three attempts, since the SDK's defaults never time out; a `get` before the load
 *          throws; a missing region or id, or an id AWS refuses, rejects naming ids only; a reload that fails (a
 *          refused id or a request that throws) keeps the last good copy.
 * Boundary: test only; the AWS SDK is mocked, so no call leaves the process. Every value is a made-up canary.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0173; ADR 0371 (amendment 2026-12-06, STA-258).
 */
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { AwsSecretsManagerConfig } from "#config/aws-secrets-manager.config";
import { SecretStore } from "#contracts/ports/secret-store.port";
import { buildConfig } from "#core/functions/build-config.function";
import { AwsSecretsManagerSecretStoreDriver } from "#node/drivers/aws-secrets-manager-secret-store.driver";

const aws = vi.hoisted(() => ({
  regions: [] as unknown[],
  batches: [] as string[][],
  errors: [] as { SecretId: string }[],
  /** When set, `send` rejects with it, as a timed-out or refused request does. */
  thrown: undefined as Error | undefined,
  destroyed: 0,
}));

vi.mock("@aws-sdk/client-secrets-manager", () => ({
  BatchGetSecretValueCommand: class {
    readonly input: { SecretIdList: string[] };

    constructor(input: { SecretIdList: string[] }) {
      this.input = input;
    }
  },
  SecretsManagerClient: class {
    constructor(options: unknown) {
      aws.regions.push(options);
    }

    async send(command: { input: { SecretIdList: string[] } }) {
      aws.batches.push(command.input.SecretIdList);
      if (aws.thrown !== undefined) throw aws.thrown;
      return {
        SecretValues: command.input.SecretIdList.map((id) => ({
          Name: id,
          SecretString:
            id === "app/json"
              ? JSON.stringify({ RESEND_API_KEY: "json-canary", COUNT: 3 })
              : `${id}-canary`,
        })),
        Errors: aws.errors,
      };
    }

    destroy() {
      aws.destroyed += 1;
    }
  },
}));

function store(values: Record<string, unknown>): AwsSecretsManagerSecretStoreDriver {
  return new AwsSecretsManagerSecretStoreDriver(buildConfig(AwsSecretsManagerConfig, { values }));
}

describe(AwsSecretsManagerSecretStoreDriver, () => {
  it("is a SecretStore that throws before it is loaded", () => {
    const driver = store({});
    expect(driver).toBeInstanceOf(SecretStore);
    expect(() => driver.get("X")).toThrow(/not loaded/);
  });

  it("reads the ids in batches of twenty and splits JSON secrets", async () => {
    const ids = ["app/json", ...Array.from({ length: 20 }, (_, n) => `plain/${n}`)];
    const driver = store({ region: "me-central-1", secretIds: ids });
    await driver.load();
    expect(aws.regions.at(-1)).toEqual({
      region: "me-central-1",
      maxAttempts: 3,
      requestHandler: {
        connectionTimeout: 3000,
        requestTimeout: 10_000,
        throwOnRequestTimeout: true,
      },
    });
    expect(aws.batches.map((batch) => batch.length)).toEqual([20, 1]);
    expect(driver.get("RESEND_API_KEY")).toBe("json-canary");
    expect(driver.get("COUNT")).toBeUndefined();
    expect(driver.get("plain/19")).toBe("plain/19-canary");
    expect(aws.destroyed).toBe(1);
  });

  it("bounds every request with the configured timeoutMs, so a dropped connection fails the load", async () => {
    await store({ region: "me-central-1", secretIds: ["app/prod"], timeoutMs: 2500 }).load();
    expect(aws.regions.at(-1)).toMatchObject({
      maxAttempts: 3,
      requestHandler: {
        connectionTimeout: 3000,
        requestTimeout: 2500,
        throwOnRequestTimeout: true,
      },
    });
  });

  it("keeps the last good copy when a reload fails, by a refused id or a request that throws", async () => {
    const driver = store({ region: "me-central-1", secretIds: ["app/prod"] });
    await driver.load();
    expect(driver.get("app/prod")).toBe("app/prod-canary");

    // AWS answers the value but refuses an id in the same batch: the load fails and swaps nothing.
    aws.errors = [{ SecretId: "app/prod" }];
    try {
      await expect(driver.load()).rejects.toThrow("AWS Secrets Manager could not read: app/prod");
    } finally {
      aws.errors = [];
    }
    expect(driver.get("app/prod")).toBe("app/prod-canary");

    // The request itself throws (the request timeout): the load rejects and the copy stays.
    aws.thrown = Object.assign(new Error("request timed out"), { name: "TimeoutError" });
    try {
      await expect(driver.load()).rejects.toThrow("request timed out");
    } finally {
      aws.thrown = undefined;
    }
    expect(driver.get("app/prod")).toBe("app/prod-canary");
  });

  it("refuses a missing region or id, and names refused ids only", async () => {
    await expect(store({ secretIds: ["a"] }).load()).rejects.toThrow(/needs a region/);
    await expect(store({ region: "me-central-1" }).load()).rejects.toThrow(/at least one/);
    aws.errors = [{ SecretId: "app/missing" }];
    const failed = store({ region: "me-central-1", secretIds: ["app/missing"] }).load();
    await expect(failed).rejects.toThrow("AWS Secrets Manager could not read: app/missing");
    await failed.catch((error: Error) => expect(error.message).not.toContain("canary"));
  });
});
