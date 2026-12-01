/**
 * Stackra file contract:
 * Purpose: unit tests of `workflowHeartbeats`: one Better Stack heartbeat per scheduled CI workflow with its period and
 *          grace, mailing and pushing the on-call person, and each ping URL as a secret output keyed by the CI secret
 *          name that will hold it.
 * Boundary: test only; Pulumi under mocks, so no provider or cloud call.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0184 (decision 4), ADR 0185 (decision 1). STA-2955.
 */
import * as pulumi from "@pulumi/pulumi";
import { beforeEach, describe, expect, it } from "@stackra/testing";

import {
  inputsByName,
  mockPulumi,
  settled,
  valueOf,
  type DeclaredResource,
} from "#node/functions/__tests__/fixtures/pulumi-mocks.fixture";
import { workflowHeartbeats } from "#node/functions/workflow-heartbeats.function";

let declared: DeclaredResource[];

beforeEach(async () => {
  declared = await mockPulumi();
});

describe("workflowHeartbeats", () => {
  it("declares one heartbeat per CI workflow and returns its URL as a secret, by CI secret name", async () => {
    const result = workflowHeartbeats({
      project: "stackra",
      heartbeats: [
        {
          name: "ci-nightly",
          workflow: "ci.yml",
          periodSeconds: 86_400,
          graceSeconds: 10_800,
          secret: "HEARTBEAT_URL_CI_NIGHTLY",
        },
        {
          name: "latest-installable",
          workflow: "heartbeats.yml",
          periodSeconds: 21_600,
          graceSeconds: 3600,
          secret: "HEARTBEAT_URL_LATEST_INSTALLABLE",
        },
      ],
    });
    await settled(result);

    expect(inputsByName(declared, "better-uptime:index/heartbeat:Heartbeat")).toEqual({
      "heartbeat-ci.ci-nightly": {
        name: "stackra ci ci-nightly (ci.yml)",
        period: 86_400,
        grace: 10_800,
        email: true,
        push: true,
      },
      "heartbeat-ci.latest-installable": {
        name: "stackra ci latest-installable (heartbeats.yml)",
        period: 21_600,
        grace: 3600,
        email: true,
        push: true,
      },
    });
    expect(Object.keys(result.urls)).toEqual([
      "HEARTBEAT_URL_CI_NIGHTLY",
      "HEARTBEAT_URL_LATEST_INSTALLABLE",
    ]);
    const url = result.urls["HEARTBEAT_URL_CI_NIGHTLY"];
    if (url === undefined) throw new Error("no ci-nightly ping url");
    expect(await valueOf(url)).toBe("https://uptime.betterstack.test/heartbeat-ci.ci-nightly");
    // The ping URL beats the heartbeat, so it never leaves the stack in the clear.
    expect(await pulumi.isSecret(url)).toBe(true);
  });

  it("declares nothing without CI heartbeats", () => {
    expect(workflowHeartbeats({ project: "stackra", heartbeats: [] })).toEqual({
      heartbeats: [],
      urls: {},
    });
    expect(declared).toEqual([]);
  });
});
