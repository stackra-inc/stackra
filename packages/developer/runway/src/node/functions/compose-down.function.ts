/**
 * Stackra file contract:
 * Purpose: `composeDown(context, options)`, `stackra runway compose down` (loop 1 step 10, STA-3273): stops and removes
 *          one environment's Compose project: the file in that environment's own folder, and only when its project
 *          name is `<project>-<env>` (review H2: another environment's data is never touched). With `volumes` it also removes its named volumes (the database's and the
 *          queue's data); with `images` it also removes the app image `compose build` recorded and the builder image,
 *          so a host can be left as it was before the first build.
 * Boundary: runs `docker` through the given runner and touches only this project's containers, network and volumes
 *           (Compose scopes them by the project name) and the two images it names; never a prune. Data is removed
 *           only when asked (`--volumes`).
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10.
 */
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { CommandRunner } from "#node/types/command-runner.type";
import type { ComposeContext } from "#node/types/compose-context.type";
import type { ComposeImage } from "#node/types/compose-image.type";

/**
 * Stops the project.
 *
 * @param context - the Compose context (`readComposeContext`).
 * @param options - the runner, a line logger, and whether to remove the volumes and the images too.
 * @throws RunwayUnresolvedError when the environment's Compose file names another project.
 * @example
 * await composeDown(readComposeContext(root, "production"), { run: runProgram, log: console.log, volumes: true });
 */
export async function composeDown(
  context: ComposeContext,
  options: {
    readonly run: CommandRunner;
    readonly log: (line: string) => void;
    readonly volumes?: boolean;
    readonly images?: boolean;
  },
): Promise<void> {
  const { run, log } = options;
  const file = join(context.deployDir, COMPOSE_DEPLOY.composeFile);
  if (existsSync(file)) {
    const expected = `${context.project}-${context.environment}`;
    const named = /^name: (.+)$/m.exec(readFileSync(file, "utf8"))?.[1]?.trim();
    if (named !== expected)
      throw new RunwayUnresolvedError(
        `${COMPOSE_DEPLOY.composeFile} in ${context.environment}'s folder runs the project ${named ?? "(no name)"}, not ${expected}: render it again before down`,
      );
    const secrets = join(context.deployDir, COMPOSE_DEPLOY.secretsFile);
    await run(
      "docker",
      [
        "compose",
        "-f",
        file,
        ...(existsSync(secrets) ? ["--env-file", secrets] : []),
        "down",
        "--remove-orphans",
        ...(options.volumes === true ? ["--volumes"] : []),
      ],
      { cwd: context.deployDir },
    );
    // With the data gone, the record of which Postgres wrote it goes too, so the next up may start any major.
    if (options.volumes === true)
      rmSync(join(context.deployDir, COMPOSE_DEPLOY.stateFile), { force: true });
    log(
      `stopped ${context.project}-${context.environment}${options.volumes === true ? " and removed its volumes" : ""}`,
    );
  }
  const record = join(context.deployDir, COMPOSE_DEPLOY.imageFile);
  if (options.images === true && existsSync(record)) {
    const image = JSON.parse(readFileSync(record, "utf8")) as ComposeImage;
    const builder = `stackra-${context.project}-builder:${image.engine}-${image.target}`;
    // One image per member when the build made one per member.
    const references = [
      ...new Set([
        image.reference,
        ...Object.values(image.services ?? {}).map((one) => one.reference),
      ]),
    ];
    for (const reference of [...references, builder])
      await run("docker", ["image", "rm", reference], {}).catch(() => "");
    log(`removed the images ${references.join(", ")} and ${builder}`);
  }
}
