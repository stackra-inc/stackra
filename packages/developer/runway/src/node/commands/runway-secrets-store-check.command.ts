/**
 * Stackra file contract:
 * Purpose: `RunwaySecretsStoreCheckCommand`, `runway secrets store-check --names <file>` (`runway secrets:store-check`):
 *          the preflight a vault to Cloudflare Secrets Store sync runs first (STA-3698). It reads the store secrets the
 *          root runway's Worker members bind (`secretsStoreRequirementsOf`) and the names the vault folder holds (a
 *          file of names, one per line), then checks every name against `SECRETS_STORE_NAME_PATTERN` and that every
 *          required store secret is in the vault (`checkSecretsStoreSync`). Each failure is one line naming the
 *          secret; any failure exits 1, so the sync step that follows never runs and nothing reaches the store.
 *          Without `--names` it checks the runway's own store names only, and says the vault was not checked.
 *          `--environment <env>` resolves each store name for that environment (its override, then `{environment}`
 *          replaced, STA-3796), for a vault folder that holds one environment's secrets; without it, a member whose
 *          names differ by environment is checked for every deployed environment the root declares.
 * Boundary: names only: the names file holds names, never values, and no line prints a value. The command writes
 *           nothing anywhere (the store is filled by the vault's own sync, which the owner configures; ADR 0542
 *           decision 8). Blank lines and `#` comments in the names file are skipped; every other line is a name as
 *           written, so a trailing dot or space is reported, never trimmed away. A root runway whose
 *           `targets.cloudflare-workers` block does not parse (a store name that breaks the rule, or any other fault)
 *           fails the check, naming each fault's path: its required list cannot be read, so a pass would be silent.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 8); ADR 0173 (names in git, values never); STA-3698; STA-3796.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { Command, Option, type CommandIo } from "@stackra/console";
import { Enum } from "@stackra/contracts";
import { Str } from "@stackra/validation";

import { CLOUDFLARE_WORKERS_SETTINGS_SCHEMA } from "#core/constants/cloudflare-workers-settings-schema.constant";
import { RunwayEnvironment } from "#core/enums/runway-environment.enum";
import { checkSecretsStoreSync } from "#core/functions/check-secrets-store-sync.function";
import { secretsStoreRequirementsOf } from "#core/functions/secrets-store-requirements-of.function";
import { secretsStoreSyncLines } from "#core/functions/secrets-store-sync-lines.function";
import { readRunways } from "#node/functions/read-runways.function";
import { repositoryRoot } from "#node/functions/repository-root.function";
import { vaultNamesOf } from "#node/functions/vault-names-of.function";

/** Checks the names and required secrets of a vault to Secrets Store sync before it runs. */
export class RunwaySecretsStoreCheckCommand extends Command({
  name: "secrets:store-check",
  bin: true,
  description:
    "Before a vault to Secrets Store sync: check every name against ^[a-z0-9_]+$ and that every store secret a Worker binds is in the vault (names only)",
  examples: [
    "runway secrets store-check --names vault-names.txt",
    "runway secrets store-check --names vault-names.txt --environment production",
    "runway secrets store-check",
  ],
}) {
  /** The file of the vault folder's names, one per line; relative to the working folder. */
  @Option({
    description:
      "A file listing the vault folder's secret names, one per line (names only, never values)",
  })
  @Str
  names?: string;

  /** The environment the vault folder holds; each store name is resolved for it (STA-3796). */
  @Option({
    description:
      "The environment whose store names are checked (preview, staging, production); default: every deployed one",
  })
  @Str
  environment?: string;

  /** Reads the names file; a test replaces it. */
  readNames: (path: string) => string = (path) => readFileSync(path, "utf8");

  /**
   * Prints each finding and resolves with 1 when there is one, else 0.
   *
   * @throws Error when `--names` names a file that cannot be read.
   */
  async handle(io: CommandIo): Promise<number> {
    // An environment Runway does not know resolves to names no deploy binds: refuse it before reading anything.
    if (
      this.environment !== undefined &&
      !(Enum.values(RunwayEnvironment) as readonly string[]).includes(this.environment)
    ) {
      io.output.error(
        `secrets store preflight failed: --environment ${this.environment} is not a runway environment (${Enum.values(RunwayEnvironment).join(", ")})`,
      );
      return 1;
    }
    const root = repositoryRoot(io.cwd);
    const runway = readRunways(root).root;
    // A Workers target that does not parse yields no required list: refuse it instead of passing with nothing checked.
    const target = runway.targets?.["cloudflare-workers"];
    if (target !== undefined) {
      const parsed = CLOUDFLARE_WORKERS_SETTINGS_SCHEMA.safeParse(target);
      if (!parsed.success) {
        for (const issue of parsed.error.issues)
          io.output.error(`targets.cloudflare-workers.${issue.path.join(".")}: ${issue.message}`);
        io.output.error(
          "secrets store preflight failed: targets.cloudflare-workers in runway.yaml does not parse, so its required store secrets cannot be read; fix it (runway validate) before the sync",
        );
        return 1;
      }
    }
    const required = secretsStoreRequirementsOf(runway, this.environment);
    const vault =
      this.names === undefined
        ? undefined
        : vaultNamesOf(this.readNames(resolve(io.cwd, this.names)));
    // Without a vault listing, the runway's own names are still checked; a missing secret cannot be judged.
    const report = checkSecretsStoreSync({
      required,
      vault: vault ?? required.map((entry) => entry.name),
    });
    for (const line of secretsStoreSyncLines(report)) io.output.error(line);
    if (vault === undefined)
      io.output.warn(
        "the vault was not checked: pass --names <file> with the vault folder's names to find a missing secret",
      );
    if (!report.ok) {
      io.output.error(
        `secrets store preflight failed: ${report.invalid.length} invalid, ${report.missing.length} missing; do not run the sync until each is fixed`,
      );
      return 1;
    }
    io.output.success(
      `secrets store preflight passed: ${required.length} required${this.environment === undefined ? "" : ` in ${this.environment}`}, ${vault?.length ?? 0} vault names checked`,
    );
    return 0;
  }
}
