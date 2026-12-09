/**
 * Stackra file contract:
 * Purpose: `deployUpStage(deploy)`, the `deploy` stage of `stackra runway up` (STA-3856): ships the environment through
 *          `stackra deploy --env <environment>` (`runRunwayDeploy`, the same body as the command), which builds and
 *          uploads the product's API gateway and its private service Workers (STA-3827), and every other target of the
 *          environment, behind the deploy's own lock, approval proof and data step. A production run hands on the
 *          owner's `--confirm <product>-production`; a staging run hands on none, since the `data` stage has applied
 *          the data plan already and the deploy finds it empty.
 *          - plan: the deploy it will run and the Workers it ships (the gateway and each Workers member), names only;
 *          - apply: runs the deploy; its exit code 0 is `done`, any other is `failed`;
 *          - verify: nothing more to read: the deploy verifies each target, and the smoke stage calls the gateway.
 * Boundary: the deploy prints its own lines; this stage adds none and reads no value.
 * Runtime: node
 * Governing contract: STA-3856; ADR 0542 (amendment of 2026-12-09); ADR 0352 (decisions 3 and 6); STA-3842.
 */
import type { RunwayUpStage } from "@stackra/runway/node";

import type { DeployRunner } from "#node/runway-deploy/types/deploy-runner.type";

/** The Workers member keys of the root runway's `targets.cloudflare-workers`, with the gateway first. */
function workersOf(targets: unknown): string[] {
  const block = (targets as Record<string, { members?: Record<string, unknown> }> | undefined)?.[
    "cloudflare-workers"
  ];
  if (block === undefined) return [];
  return ["gateway", ...Object.keys(block.members ?? {})];
}

/** The deploy's option values for the context. */
const valuesOf = (
  environment: string,
  confirmation: string | undefined,
): Readonly<Record<string, string>> => ({
  env: environment,
  ...(confirmation === undefined ? {} : { confirm: confirmation }),
});

/**
 * The deploy stage.
 *
 * @param deploy - runs `stackra deploy`; `stackra runway up` passes the command's own body.
 * @example
 * await deployUpStage(run).plan(context); // ["stackra deploy --env staging", "worker gateway", "worker billing"]
 */
export function deployUpStage(deploy: DeployRunner): RunwayUpStage {
  return {
    name: "deploy",
    title: "the API gateway and the private service Workers",
    available: true,
    plan: async ({ runway, environment, confirmation }) => [
      `stackra deploy --env ${environment}${confirmation === undefined ? "" : " --confirm <owner's word>"}`,
      ...workersOf(runway.targets).map((key) => `worker ${key}`),
    ],
    async apply({ environment, confirmation }) {
      const code = await deploy(valuesOf(environment, confirmation));
      return code === 0
        ? { status: "done", detail: `stackra deploy --env ${environment} shipped` }
        : { status: "failed", detail: `stackra deploy --env ${environment} exited ${code}` };
    },
    verify: async () => ({ status: "done", detail: "" }),
  };
}
