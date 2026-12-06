/**
 * Stackra file contract:
 * Purpose: integration tests of `ValkeyLockDriver` on a real Valkey server: two drivers (two processes of a member)
 *          on one server pass the whole shared lock conformance suite, including the cases that wait for a lease's
 *          `PX` lifetime to run out on the server's own clock (`lock.ttl`, `lock.renew`).
 * Boundary: integration tier (`.int`): needs Docker for Testcontainers; the image is pinned. The URL is the container's
 *           mapped port with no password, built here, never a secret value. Lapses are waited out in real time.
 * Runtime: node (vitest)
 * Governing contract: ADR 0103 (decision 2); ADR 0149 (decisions 1 to 3); ADR 0182 (integration tier); ADR 0542
 *                     (conformance plan); ADR 0022; ADR 0269.
 */
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { afterAll, beforeAll, describe, expect, it } from "@stackra/testing";
import type { StartedTestContainer } from "testcontainers";
import { GenericContainer, Wait } from "testcontainers";

import { LockingConfig } from "#config/locking.config";
import { ValkeyLockDriver } from "#node/drivers/valkey-lock.driver";
import { runLockConformance } from "#testing/functions/run-lock-conformance.function";

/** The Valkey image the driver is proven against (the cache driver's, so one image serves both). */
const IMAGE = "valkey/valkey:8.1";

/** How long pulling and starting the container may take. */
const BOOT_TIMEOUT_MS = 120_000;

const state: { container?: StartedTestContainer; drivers: ValkeyLockDriver[] } = { drivers: [] };

/** A secret store holding only the container's URL. */
class ContainerSecrets extends SecretStore {
  private readonly url: string;

  constructor(url: string) {
    super();
    this.url = url;
  }

  get(name: string): string | undefined {
    return name === "LOCKING_VALKEY_URL" ? this.url : undefined;
  }
}

/** One more driver (one more process of the member) on the container. */
function instance(): ValkeyLockDriver {
  const { container } = state;
  if (container === undefined) throw new Error("the Valkey container did not start");
  const driver = new ValkeyLockDriver(
    buildConfig(LockingConfig, {
      values: { driver: "valkey", valkey: { keyPrefix: "it-lock:" } },
      secrets: new ContainerSecrets(
        `redis://${container.getHost()}:${container.getMappedPort(6379)}`,
      ),
    }),
  );
  state.drivers.push(driver);
  return driver;
}

beforeAll(async () => {
  state.container = await new GenericContainer(IMAGE)
    .withExposedPorts(6379)
    .withWaitStrategy(Wait.forLogMessage(/Ready to accept connections/))
    .start();
}, BOOT_TIMEOUT_MS);

afterAll(async () => {
  await Promise.all(state.drivers.map((driver) => driver.client.quit()));
  await state.container?.stop();
});

describe("ValkeyLockDriver on Valkey", () => {
  it("passes every case of the lock conformance suite", async () => {
    const results = await runLockConformance(() => instance());
    expect(results.flatMap((result) => result.mismatches)).toEqual([]);
    expect(results).toHaveLength(6);
  });
});
