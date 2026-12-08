/**
 * Stackra file contract:
 * Purpose: `composeSmoke(context, options)`, `stackra runway compose smoke` and the first step of `up` (loop 1 step 10,
 *          STA-3273): boots the built app image with no network before anything else touches it, as hardened as the
 *          Compose file runs it (`--network none`, read-only root, `/tmp` in memory, every capability dropped, no new
 *          privileges, the image's non-root user). Two checks:
 *          1. without its variables the image must refuse to start (fail closed, questionnaire X4 check 10), when its
 *             runtime config needs any (a database password or a secret);
 *          2. with a throwaway placeholder for each variable (never a real secret: nothing is reachable with no
 *             network), `/healthz` must answer 200 from inside the container within the time limit (questionnaire
 *             Z6: the production tree boots with no network). The in-process scheduler is not started.
 * Boundary: runs `docker` through the given runner; starts two containers named `stackra-<project>-<env>-smoke*` and
 *           removes both whatever happens. The images are `composeImagesOf`'s: the ones given, the pinned ones, or the
 *           last build's, one per member for an app of several, each run as its member (`STACKRA_HOSTED_SERVICES`,
 *           `STACKRA_HOSTING=compose`, as the Compose file runs it). Throws `RunwayComposeFailedError` when
 *           a check fails, with the container's last log lines, and `RunwayUnresolvedError` when no image is built.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10; questionnaire sections Z (row 6) and X4 (check 10);
 *                     ADR 0289 (decision 8: an image is smoked before it is promoted).
 */
import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { RunwayComposeFailedError } from "#core/errors/runway-compose-failed.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { composeMembersOf } from "#core/functions/compose-members-of.function";
import { composeImagesOf } from "#node/functions/compose-images-of.function";
import type { CommandRunner } from "#node/types/command-runner.type";
import type { ComposeContext } from "#node/types/compose-context.type";
import type { ComposeSmokeResult } from "#node/types/compose-smoke-result.type";

/** The hardening the smoke runs the image with, the same as the Compose file's. */
const HARDENED = [
  "--network",
  "none",
  "--read-only",
  "--tmpfs",
  "/tmp",
  "--cap-drop",
  "ALL",
  "--security-opt",
  "no-new-privileges:true",
];

/** What the runtime prints when a variable its config names is not set: the fail-closed refusal the smoke expects. */
const MISSING_VARIABLE = /environment variable not found/;

/** The placeholder every variable gets in the boot check: not a secret, and nothing can be reached with it. */
const PLACEHOLDER = "smoke-placeholder-not-a-secret";

/** The probe of `path` run inside the container: prints `<status> <body>`, or `ERR <message>`. */
const probeOf = (path: string): string =>
  `fetch('http://127.0.0.1:${COMPOSE_DEPLOY.containerPort}${path}').then(async (r) => console.log(r.status, await r.text()), (e) => console.log('ERR', e.message))`;

/**
 * Smokes the built image with no network.
 *
 * @param context - the Compose context (`readComposeContext`).
 * @param options - the runner, a line logger, the time limit, and for tests the sleep and the clock.
 * @returns what the smoke proved.
 * @throws RunwayComposeFailedError when the image starts without its variables or never answers `/healthz`.
 * @throws RunwayUnresolvedError when no image has been built.
 * @example
 * await composeSmoke(readComposeContext(root, "production"), { run: runProgram, log: console.log });
 * // { image: "sha256:…", withoutVariables: "refused", healthz: "200 {\"status\":\"ok\"}", seconds: 2 }
 */
export async function composeSmoke(
  context: ComposeContext,
  options: {
    readonly run: CommandRunner;
    readonly log: (line: string) => void;
    readonly timeoutSeconds?: number;
    readonly image?: string;
    readonly sleep?: (milliseconds: number) => Promise<void>;
    readonly now?: () => number;
  },
): Promise<ComposeSmokeResult> {
  const { run, log } = options;
  const sleep =
    options.sleep ??
    ((ms: number) =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, ms);
      }));
  const now = options.now ?? (() => Date.now());
  const limit = (options.timeoutSeconds ?? 60) * 1000;
  const images = composeImagesOf(context, options.image);
  if (images === undefined)
    throw new RunwayUnresolvedError(
      "no app image yet: run `stackra runway compose build` first, or pass --image <repository>@sha256:<digest> (one per member: <member>=<image>,…)",
    );
  const variables = [
    ...(context.facts.databases.length > 0 ? [COMPOSE_DEPLOY.databaseSecrets.app] : []),
    ...context.facts.secrets,
  ];
  const name = `stackra-${context.project}-${context.environment}-smoke`;
  const remove = async (container: string): Promise<void> => {
    await run("docker", ["rm", "-f", container], {}).catch(() => "");
  };

  /**
   * Smokes one image as the Compose file runs it for `member` (its hosted list and the self-hosted marker, the member
   * key): without its variables it must refuse to start; with placeholders, `path` must answer 200. A process whose
   * hosted list cannot stand refuses to start, so it never answers (round 6).
   */
  const smokeOne = async (
    id: string,
    path: string,
    member: string | undefined,
  ): Promise<Omit<ComposeSmokeResult, "services">> => {
    const hosting =
      member === undefined
        ? []
        : ["-e", `STACKRA_HOSTED_SERVICES=${member}`, "-e", "STACKRA_HOSTING=compose"];
    // 1. Without its variables, the image must not start.
    let withoutVariables: ComposeSmokeResult["withoutVariables"] = "skipped";
    if (variables.length > 0) {
      const closed = `${name}-closed`;
      await remove(closed);
      try {
        await run("docker", ["run", "-d", "--name", closed, ...HARDENED, ...hosting, id], {});
        const start = now();
        let state = "";
        while (now() - start < limit) {
          state = (
            await run(
              "docker",
              ["inspect", "--format", "{{.State.Status}} {{.State.ExitCode}}", closed],
              {},
            )
          ).trim();
          if (state.startsWith("exited")) break;
          await sleep(500);
        }
        if (!state.startsWith("exited") || state.endsWith(" 0"))
          throw new RunwayComposeFailedError(
            "smoke",
            `the image ${id} started without its variables (${state || "no state"}); it must refuse to start`,
          );
        // It must stop for the missing variables, not for another reason (a missing module also exits 1).
        const logs = await run("sh", ["-c", `docker logs ${closed} 2>&1`], {}).catch(() => "");
        if (!MISSING_VARIABLE.test(logs))
          throw new RunwayComposeFailedError(
            "smoke",
            `the image ${id} stopped without its variables, but not because they were missing (${state}):\n${logs.split("\n").slice(-10).join("\n")}`,
          );
        withoutVariables = "refused";
        log(`no-network smoke: without its variables the image refused to start (${state})`);
      } finally {
        await remove(closed);
      }
    }

    // 2. With placeholders and no network, the health route must answer 200.
    await remove(name);
    try {
      await run(
        "docker",
        [
          "run",
          "-d",
          "--name",
          name,
          ...HARDENED,
          ...hosting,
          ...variables.flatMap((variable) => ["-e", `${variable}=${PLACEHOLDER}`]),
          id,
        ],
        {},
      );
      const start = now();
      let answer = "";
      while (now() - start < limit) {
        answer = (
          await run("docker", ["exec", name, "node", "-e", probeOf(path)], {}).catch(
            () => "ERR not running",
          )
        ).trim();
        if (answer.startsWith("200 ")) break;
        await sleep(1000);
      }
      if (!answer.startsWith("200 ")) {
        const logs = await run("docker", ["logs", "--tail", "20", name], {}).catch(() => "");
        throw new RunwayComposeFailedError(
          "smoke",
          `the image ${id} did not answer ${path} with no network within ${limit / 1000}s (${answer}):\n${logs}`,
        );
      }
      const seconds = Math.round((now() - start) / 1000);
      log(
        `no-network smoke: ${path} answered ${answer} after ${seconds}s, read-only, non-root, no network`,
      );
      return { image: id, withoutVariables, healthz: answer, seconds };
    } finally {
      await remove(name);
    }
  };

  // One image per member: each is smoked as its member, the probe routes' owner on /healthz and every other member on
  // the engine's own health route (STA-3273). An app of one member runs its one image as that member.
  const members = composeMembersOf(context.facts);
  if (images.members === undefined)
    return smokeOne(
      images.image,
      "/healthz",
      members.length === 1 ? members[0]?.member : undefined,
    );
  const services: Record<string, { image: string; path: string; answer: string }> = {};
  let owner: Omit<ComposeSmokeResult, "services"> | undefined;
  for (const [member, id] of Object.entries(images.members)) {
    const path = context.facts.probes === member ? "/healthz" : COMPOSE_DEPLOY.engineHealthPath;
    log(`no-network smoke of ${member}`);
    const result = await smokeOne(id, path, member);
    services[member] = { image: id, path, answer: result.healthz };
    if (owner === undefined || context.facts.probes === member) owner = result;
  }
  if (owner === undefined) throw new RunwayUnresolvedError("no member image to smoke");
  return { ...owner, services };
}
