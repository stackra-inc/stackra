/**
 * Stackra file contract:
 * Purpose: `RunwayIdentityCommand`, `runway identity <plan|apply> <env> [--rotate] [--token-days N] [--write]`
 *          (STA-3856, gap G2): bootstraps the identity provider (self-hosted ZITADEL) of one environment from the root
 *          runway's `providers.zitadel`. `plan` prints the instance, the organisation, the project, each app, the
 *          admin user, the events target, the claims target (STA-4010) and the vault locations, and calls nothing.
 *          `apply`, in a proved CI job only, makes what is missing, brings what drifted in line, writes every value
 *          the IdP issues into the vault by name (the project id, each BFF's client secret, the admin token, the
 *          events and claims signing keys, and copies for each consumer product), and prints the project id as the
 *          bearer audience; `--write` also replaces the
 *          instance's `ref:identity.projectId.<instance>` values in `runway.yaml` with it.
 * Boundary: a thin shell over `identityApplyPlan` and `applyIdentity`; names and ids only in every line, never a
 *           value. The ZITADEL driver reads `STACKRA_ZITADEL_BOOTSTRAP_TOKEN`, and the vault driver
 *           `INFISICAL_API_URL`, `INFISICAL_CLIENT_ID` and `INFISICAL_CLIENT_SECRET`, from the job's environment.
 *           Deploys nothing.
 * Runtime: node
 * Governing contract: ADR 0206 (ZITADEL); ADR 0173; ADR 0506 (decision 8: the runway binary's commands); ADR 0544
 *                     (decision 7); STA-2100; STA-3856; STA-4010.
 */
import { join } from "node:path";

import { Argument, Command, Option, type CommandIo } from "@stackra/console";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { identityApplyPlan } from "#core/functions/identity-apply-plan.function";
import type { IdentityProviderAdmin } from "#core/ports/identity-provider-admin.port";
import type { VaultWriter } from "#core/ports/vault-writer.port";
import { applyIdentity } from "#node/functions/apply-identity.function";
import { readRunway } from "#node/functions/read-runway.function";
import { repositoryRoot } from "#node/functions/repository-root.function";
import { writeIdentityAudience } from "#node/functions/write-identity-audience.function";

/** The command's actions. */
const ACTIONS = ["plan", "apply"] as const;

/** Bootstraps an environment's identity provider. */
export class RunwayIdentityCommand extends Command({
  name: "identity",
  bin: true,
  description:
    "Plan, or in CI apply, the identity provider's bootstrap from runway.yaml: the ZITADEL organisation, project, apps, admin token, auth-events target and claims target, every issued value written into the vault by name",
  examples: [
    "runway identity plan staging",
    "runway identity apply staging --write",
    "runway identity apply staging --rotate --token-days 90",
  ],
}) {
  /** `plan` or `apply`. */
  @Argument({ description: "The action (plan, apply)" })
  action!: string;

  /** The environment whose instance is bootstrapped. */
  @Argument({ description: "The environment (dev, preview, staging, production)" })
  environment!: string;

  /** Issue every secret again. */
  @Option({
    description:
      "With apply: issue a new client secret for each BFF, a new admin token, and new events and claims signing keys",
  })
  rotate = false;

  /** How long an issued admin token lives, in days. */
  @Option({
    description: "With apply: how long an issued admin token lives, in days (default 365)",
  })
  tokenDays?: string;

  /** Replace the project-id references in runway.yaml. */
  @Option({
    description:
      "With apply: replace ref:identity.projectId.<instance> in runway.yaml with the project id",
  })
  write = false;

  /** The identity provider; a test replaces it (default: the ZITADEL driver on the plan's issuer). */
  idp: IdentityProviderAdmin | undefined = undefined;

  /** Where issued values go; a test replaces it (default: the self-hosted vault). */
  vault: VaultWriter | undefined = undefined;

  /** A test's answer to "is this a proved CI job"; the GitHub OIDC token answers it by default. */
  ci: boolean | undefined = undefined;

  /**
   * Prints the plan, or applies it, and resolves with 0.
   *
   * @throws RunwayInvalidError when the root runway's `providers.zitadel` is not valid; RunwayUnresolvedError for an
   *         unknown action, `--rotate`, `--token-days` or `--write` with `plan`, outside a proved CI job when
   *         applying, or when a call fails.
   */
  async handle(io: CommandIo): Promise<number> {
    if (!(ACTIONS as readonly string[]).includes(this.action))
      throw new RunwayUnresolvedError(
        `runway identity takes ${ACTIONS.join(" or ")}, not ${this.action}`,
      );
    const apply = this.action === "apply";
    if (!apply && (this.rotate || this.write || this.tokenDays !== undefined))
      throw new RunwayUnresolvedError("--rotate, --token-days and --write need apply");
    const repository = repositoryRoot(io.cwd);
    const file = join(repository, "runway.yaml");
    const root = readRunway(file, "root");
    const plan = identityApplyPlan(root, this.environment);
    const outcome = await applyIdentity(plan, {
      idp: this.idp,
      vault: this.vault,
      apply,
      rotate: this.rotate,
      tokenDays: this.tokenDays === undefined ? undefined : Number(this.tokenDays),
      log: (line) => io.output.line(line),
      github: root.providers?.github,
      ci: this.ci,
    });
    if (this.write && outcome.projectId !== undefined) {
      const replaced = writeIdentityAudience(file, plan.instance, outcome.projectId);
      io.output.line(
        replaced === 0
          ? `runway.yaml holds no ref:identity.projectId.${plan.instance}: nothing to write`
          : `wrote the project id into runway.yaml (${replaced} value${replaced === 1 ? "" : "s"})`,
      );
    }
    return 0;
  }
}
