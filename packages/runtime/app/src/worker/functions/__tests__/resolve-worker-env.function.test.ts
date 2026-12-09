/**
 * Stackra file contract:
 * Purpose: unit tests of `resolveWorkerEnv`: string bindings are copied and binding objects and JSON vars are not; each
 *          Secrets Store ref is read under its env name and wins over a plain binding of that name; the given
 *          environment wins over a `STACKRA_ENVIRONMENT` binding; a missing, non-store, failing or empty binding is a
 *          `WorkerSecretMissingError` naming the binding and the env name, never the value; a plain string binding
 *          stands in for a ref on a developer machine (`STACKRA_WORKER_PLATFORM=local`) only; the answer is frozen.
 * Boundary: test only; in-memory bindings stand in for the runtime's.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (consequences: Secrets Store or Worker secrets); ADR 0173.
 */
import { describe, expect, it } from "@stackra/testing";

import { WorkerSecretMissingError } from "#worker/errors/worker-secret-missing.error";
import { resolveWorkerEnv } from "#worker/functions/resolve-worker-env.function";

/** A Secrets Store binding that answers `value`. */
const store = (value: unknown): { get: () => Promise<unknown> } => ({
  get: () => Promise.resolve(value),
});

describe("resolveWorkerEnv", () => {
  it("copies the string bindings and leaves binding objects out", async () => {
    const env = await resolveWorkerEnv(
      {
        STACKRA_BEARER_ISSUER: "https://auth.example.test",
        HYPERDRIVE: { connectionString: "postgres://x" },
        FLAGS: { beta: true },
        CF_VERSION_METADATA: { id: "v1" },
      },
      [],
    );
    expect(env).toEqual({ STACKRA_BEARER_ISSUER: "https://auth.example.test" });
  });

  it("reads each Secrets Store ref under its env name, over a plain binding of that name", async () => {
    const env = await resolveWorkerEnv(
      { EDGE_KEYS: store("k1,k2"), STACKRA_EDGE_SIGNING_KEYS: "stale" },
      [{ name: "STACKRA_EDGE_SIGNING_KEYS", binding: "EDGE_KEYS" }],
    );
    expect(env["STACKRA_EDGE_SIGNING_KEYS"]).toBe("k1,k2");
  });

  it("sets the given environment over the binding", async () => {
    const env = await resolveWorkerEnv({ STACKRA_ENVIRONMENT: "staging" }, [], "production");
    expect(env["STACKRA_ENVIRONMENT"]).toBe("production");
    expect(
      (await resolveWorkerEnv({ STACKRA_ENVIRONMENT: "staging" }, []))["STACKRA_ENVIRONMENT"],
    ).toBe("staging");
  });

  it("refuses a ref whose binding is missing, not a store, failing or empty, naming the binding only", async () => {
    const ref = [{ name: "STACKRA_VISITOR_SIGNING_KEY", binding: "VISITOR_KEY" }];
    const cases: Record<string, unknown>[] = [
      {},
      { VISITOR_KEY: "plain-string-binding" },
      { VISITOR_KEY: { get: () => Promise.reject(new Error("store down")) } },
      { VISITOR_KEY: store("") },
      { VISITOR_KEY: store(42) },
    ];
    for (const bindings of cases) {
      const refusal = await resolveWorkerEnv(bindings, ref).then(
        () => undefined,
        (error: unknown) => error,
      );
      expect(refusal).toBeInstanceOf(WorkerSecretMissingError);
      expect((refusal as WorkerSecretMissingError).binding).toBe("VISITOR_KEY");
      expect((refusal as WorkerSecretMissingError).secret).toBe("STACKRA_VISITOR_SIGNING_KEY");
      expect((refusal as Error).message).not.toContain("plain-string-binding");
    }
  });

  it("reads a plain string binding for a ref on a developer machine only (`wrangler dev`'s .dev.vars)", async () => {
    const ref = [{ name: "STACKRA_TENANT_ROOT_KEYS", binding: "STACKRA_TENANT_ROOT_KEYS" }];
    const local = await resolveWorkerEnv(
      { STACKRA_WORKER_PLATFORM: "local", STACKRA_TENANT_ROOT_KEYS: "r1:dev-value" },
      ref,
    );
    expect(local["STACKRA_TENANT_ROOT_KEYS"]).toBe("r1:dev-value");
    // A deployed Worker (no platform binding), the test harness and an empty value still need the Secrets Store.
    for (const bindings of [
      { STACKRA_TENANT_ROOT_KEYS: "r1:dev-value" },
      { STACKRA_WORKER_PLATFORM: "test", STACKRA_TENANT_ROOT_KEYS: "r1:dev-value" },
      { STACKRA_WORKER_PLATFORM: "local", STACKRA_TENANT_ROOT_KEYS: "" },
    ]) {
      const refusal = await resolveWorkerEnv(bindings, ref).then(
        () => undefined,
        (error: unknown) => error,
      );
      expect(refusal).toBeInstanceOf(WorkerSecretMissingError);
      expect((refusal as Error).message).not.toContain("r1:dev-value");
    }
  });

  it("answers a frozen env", async () => {
    const env = await resolveWorkerEnv({ A: "1" }, []);
    expect(Object.isFrozen(env)).toBe(true);
  });
});
