/**
 * Stackra file contract:
 * Purpose: `planData(declared, live)`, the diff of `runway data plan` (ADR 0544 decision 8): every change between a
 *          cluster's declaration and what is live, in apply order (settings, database, schema, extension, role,
 *          grant, credentials, Hyperdrive), each labelled `create`, `alter`, `revoke`, `restart-required` or
 *          `replace-refused`. For self-hosted clusters it also refuses a pool budget over `max_connections` less the
 *          reserve; for managed Neon clusters it plans databases, Neon login roles, credentials and Hyperdrive
 *          (resolving the live Neon direct endpoint host) while leaving server parameters and SQL-level schemas/grants
 *          to Neon and migrations.
 * Boundary: pure and total: it reads nothing and writes nothing; an invalid declaration becomes a problem line, not a
 *           throw, so the whole plan always prints. Lines carry names and settings only, never a value from the vault.
 *           Revokes are planned only for the database's own roles (`<db>_…`), so nothing Runway did not create is ever
 *           touched. A setting's context comes from `live.settingContexts` (pg_settings) and falls back to
 *           `DATA_SERVER_PARAMETERS`. The credentials line names the vault environment the logins go to
 *           (`declared.vaultEnvironment`: `prod` for `production`, STA-3858).
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 5 to 10, 15 and "Enforcement"; proposed, STA-3616); ADR 0473 (decision 2); ADR 0238; STA-3858.
 */
import { DATA_SERVER_PARAMETERS } from "#core/constants/data-server-parameters.constant";
import { DataChangeKind } from "#core/enums/data-change-kind.enum";
import { DataRoleKind } from "#core/enums/data-role-kind.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { dataGrantTokens } from "#core/functions/data-grant-tokens.function";
import { dataSpecsOf } from "#core/functions/data-specs-of.function";
import { isDataRoleOf } from "#core/functions/is-data-role-of.function";
import type { DataDeclaration } from "#core/types/data-declaration.type";
import type { DataLive } from "#core/types/data-live.type";
import type { DataPlan } from "#core/types/data-plan.type";
import type { DataPlanLine } from "#core/types/data-plan-line.type";
import type { DataStep } from "#core/types/data-step.type";
import type { DataSpecs } from "#core/types/data-specs.type";

/** Apply order of the steps; lines are sorted by it. */
const ORDER: readonly DataStep[] = [
  "settings",
  "database",
  "schema",
  "extension",
  "role",
  "grant",
  "credentials",
  "hyperdrive",
];

/** The runbook a change that cannot be made in place names. */
const REBUILD_RUNBOOK =
  "docs: runway data, Replacing a database (restore to a new name, switch, archive)";

/** Connections Postgres keeps for superusers when the cluster does not say. */
const DEFAULT_RESERVED = 3;

/**
 * The plan of `declared` against `live`.
 *
 * @example
 * const plan = planData({ cluster, databases, environment: "staging" }, live);
 * if (plan.refused) for (const problem of plan.problems) console.error(problem);
 * for (const line of plan.lines) console.log(`${line.kind} ${line.target}: ${line.detail}`);
 */
export function planData(declared: DataDeclaration, live: DataLive): DataPlan {
  const { cluster, environment } = declared;
  const isNeon = cluster.driver === "neon";
  const lines: DataPlanLine[] = [];
  const problems: string[] = [];
  const add = (line: DataPlanLine): void => {
    lines.push(line);
  };

  // 1. Server settings: self-hosted clusters only (Patroni's dynamic configuration).
  if (!isNeon) {
    for (const [name, value] of Object.entries(cluster.settings.overrides)) {
      const wanted = String(value);
      const current = live.cluster?.settings[name];
      if (current === wanted) continue;
      const context = live.settingContexts?.[name] ?? DATA_SERVER_PARAMETERS[name] ?? "restart";
      add({
        kind: context === "restart" ? DataChangeKind.RestartRequired : DataChangeKind.Alter,
        step: "settings",
        target: `setting ${name}`,
        detail: `${current ?? "(unknown)"} -> ${wanted}`,
      });
    }
  }

  // 2. Each database placed on this cluster for this environment.
  let poolBudget = 0;
  for (const database of declared.databases) {
    if (database.cluster[environment] !== cluster.key) continue;
    let specs: DataSpecs;
    try {
      specs = dataSpecsOf(cluster, database, environment, declared.vaultEnvironment);
    } catch (error) {
      if (!(error instanceof RunwayInvalidError)) throw error;
      problems.push(error.message);
      continue;
    }
    if (!isNeon)
      poolBudget +=
        (database.pool.size ?? cluster.pooler.defaultPoolSize) +
        (database.hyperdrive.enabled ? database.hyperdrive.originConnectionLimit : 0);
    planDatabase(specs, live, isNeon, add);
  }

  // 3. The pool budget against the server's connections (self-hosted clusters only; ADR 0473 decision 2, STA-3649).
  if (!isNeon) {
    const maxConnections = Number(
      cluster.settings.overrides["max_connections"] ?? live.cluster?.settings["max_connections"],
    );
    const reserved = Number(
      cluster.settings.overrides["superuser_reserved_connections"] ??
        live.cluster?.settings["superuser_reserved_connections"] ??
        DEFAULT_RESERVED,
    );
    if (Number.isFinite(maxConnections) && poolBudget > maxConnections - reserved)
      problems.push(
        `cluster ${cluster.key}: pools and Hyperdrive need ${poolBudget} connections, more than max_connections ${maxConnections} less ${reserved} reserved`,
      );
  }

  lines.sort((left, right) => ORDER.indexOf(left.step) - ORDER.indexOf(right.step));
  for (const line of lines)
    if (line.kind === DataChangeKind.ReplaceRefused)
      problems.push(`${line.target}: ${line.detail}`);
  return { lines, refused: problems.length > 0, problems };
}

/** Plans one database's lines from its specs. */
function planDatabase(
  specs: DataSpecs,
  live: DataLive,
  isNeon: boolean,
  add: (line: DataPlanLine) => void,
): void {
  const name = specs.database.database;
  const state = live.databases[name];
  const exists = state?.exists === true;

  // Database.
  if (!exists) {
    add({
      kind: DataChangeKind.Create,
      step: "database",
      target: `database ${name}`,
      detail: `owner ${specs.database.owner}`,
    });
  } else {
    if (state.comment !== specs.database.comment)
      add({
        kind: DataChangeKind.ReplaceRefused,
        step: "database",
        target: `database ${name}`,
        detail: `exists without "${specs.database.comment}": Runway does not adopt a database it did not create`,
        runbook: REBUILD_RUNBOOK,
      });
    if (
      (state.collate !== undefined && state.collate !== specs.database.locale.collate) ||
      (state.ctype !== undefined && state.ctype !== specs.database.locale.ctype)
    )
      add({
        kind: DataChangeKind.ReplaceRefused,
        step: "database",
        target: `database ${name}`,
        detail: `locale ${state.collate}/${state.ctype} -> ${specs.database.locale.collate}/${specs.database.locale.ctype} is fixed at creation`,
        runbook: REBUILD_RUNBOOK,
      });
    if (state.owner !== specs.database.owner)
      add({
        kind: DataChangeKind.Alter,
        step: "database",
        target: `database ${name}`,
        detail: `owner ${state.owner} -> ${specs.database.owner}`,
      });
    if (!isNeon && state.connectionLimit !== specs.database.connectionLimit)
      add({
        kind: DataChangeKind.Alter,
        step: "database",
        target: `database ${name}`,
        detail: `connection limit ${state.connectionLimit} -> ${specs.database.connectionLimit}`,
      });
    if (!isNeon && state.publicConnectRevoked !== true)
      add({
        kind: DataChangeKind.Revoke,
        step: "database",
        target: `database ${name}`,
        detail: "CONNECT from PUBLIC (lock-down)",
      });
  }

  // Schemas and extensions (SQL-level; Neon REST API v2 does not manage schemas/extensions).
  if (!isNeon) {
    for (const schema of specs.schemas) {
      const found = state?.schemas.find((entry) => entry.name === schema.schema);
      if (found === undefined)
        add({
          kind: DataChangeKind.Create,
          step: "schema",
          target: `schema ${name}.${schema.schema}`,
          detail: `owner ${schema.owner}`,
        });
      else if (found.owner !== schema.owner)
        add({
          kind: DataChangeKind.Alter,
          step: "schema",
          target: `schema ${name}.${schema.schema}`,
          detail: `owner ${found.owner} -> ${schema.owner}`,
        });
    }

    for (const extension of specs.extensions) {
      const found = state?.extensions.find((entry) => entry.name === extension.name);
      if (found === undefined)
        add({
          kind: DataChangeKind.Create,
          step: "extension",
          target: `extension ${name}.${extension.name}`,
          detail: `in schema ${extension.schema}${extension.version === undefined ? "" : ` at ${extension.version}`}`,
        });
      else if (extension.version !== undefined && found.version !== extension.version)
        add({
          kind: DataChangeKind.Alter,
          step: "extension",
          target: `extension ${name}.${extension.name}`,
          detail: `version ${found.version} -> ${extension.version} (maintenance window)`,
        });
    }
  }

  // Roles.
  const liveRole = (role: string) => state?.roles.find((entry) => entry.name === role);
  for (const role of specs.roles) {
    if (isNeon) {
      // Neon REST API creates login roles directly (no NOLOGIN group roles or SQL per-role settings).
      if (role.kind === DataRoleKind.Owner) {
        if (liveRole(role.role) === undefined)
          add({
            kind: DataChangeKind.Create,
            step: "role",
            target: `role ${role.role}`,
            detail: "owner (neon login role)",
          });
        continue;
      }
      if (!role.enabled) continue;
      for (const alternate of role.alternates) {
        if (liveRole(alternate) === undefined)
          add({
            kind: DataChangeKind.Create,
            step: "role",
            target: `role ${alternate}`,
            detail: `${role.kind} (neon login role)`,
          });
      }
      continue;
    }

    const group = liveRole(role.role);
    if (group === undefined)
      add({
        kind: DataChangeKind.Create,
        step: "role",
        target: `role ${role.role}`,
        detail: `${role.kind}, no login`,
      });
    for (const alternate of role.alternates) {
      const found = liveRole(alternate);
      if (found === undefined) {
        add({
          kind: DataChangeKind.Create,
          step: "role",
          target: `role ${alternate}`,
          detail: `member of ${role.role}, connection limit ${role.connectionLimit}`,
        });
        continue;
      }
      if (found.connectionLimit !== role.connectionLimit)
        add({
          kind: DataChangeKind.Alter,
          step: "role",
          target: `role ${alternate}`,
          detail: `connection limit ${found.connectionLimit} -> ${role.connectionLimit}`,
        });
      for (const [setting, value] of Object.entries(role.settings))
        if (found.settings[setting] !== value)
          add({
            kind: DataChangeKind.Alter,
            step: "role",
            target: `role ${alternate}`,
            detail: `${setting} ${found.settings[setting] ?? "(unset)"} -> ${value} in ${name}`,
          });
      if (!found.memberOf.includes(role.role))
        add({
          kind: DataChangeKind.Alter,
          step: "role",
          target: `role ${alternate}`,
          detail: `membership of ${role.role}`,
        });
      if (!role.enabled && found.login)
        add({
          kind: DataChangeKind.Revoke,
          step: "role",
          target: `role ${alternate}`,
          detail: "LOGIN (the kind is disabled)",
        });
    }
  }

  // Grants (SQL-level; self-hosted clusters only).
  if (!isNeon) {
    const wanted = new Set(dataGrantTokens(specs.grant));
    const held = new Set(
      (state?.grants ?? []).filter((token) => isDataRoleOf(name, token.split(":")[1] ?? "")),
    );
    for (const token of wanted)
      if (!held.has(token))
        add({
          kind: DataChangeKind.Create,
          step: "grant",
          target: `grant ${token}`,
          detail: "declared",
        });
    for (const token of held)
      if (!wanted.has(token))
        add({
          kind: DataChangeKind.Revoke,
          step: "grant",
          target: `grant ${token}`,
          detail: "not declared",
        });
  }

  // Credentials: a login group with no alternate holding a password gets its first rotation.
  for (const login of specs.logins) {
    const role = specs.roles.find((entry) => entry.role === login.role);
    const armed =
      role?.alternates.some((alternate) => liveRole(alternate)?.hasPassword === true) === true;
    if (!armed)
      add({
        kind: DataChangeKind.Create,
        step: "credentials",
        target: `credentials ${login.role}`,
        detail: `first password, written to ${specs.vault.project}/${specs.vault.environment}:${specs.vault.path}/${login.kind}`,
      });
  }

  // Hyperdrive.
  if (specs.hyperdrive !== undefined) {
    const resolvedHost =
      specs.hyperdrive.originHost !== ""
        ? specs.hyperdrive.originHost
        : (live.cluster?.endpointHost ?? "");
    const found = live.hyperdrive[specs.hyperdrive.name];
    const target = `hyperdrive ${specs.hyperdrive.name}`;
    if (found === undefined || found === null)
      add({
        kind: DataChangeKind.Create,
        step: "hyperdrive",
        target,
        detail: `origin ${resolvedHost === "" ? "(neon endpoint)" : resolvedHost}, caching off`,
      });
    else {
      // Drift that apply repairs: caching is always sent off.
      if (found.caching)
        add({
          kind: DataChangeKind.Alter,
          step: "hyperdrive",
          target,
          detail: "caching on -> off (drift; ADR 0542 decision 3)",
        });
      if (found.originConnectionLimit !== specs.hyperdrive.originConnectionLimit)
        add({
          kind: DataChangeKind.Alter,
          step: "hyperdrive",
          target,
          detail: `origin connection limit ${found.originConnectionLimit ?? "(unset)"} -> ${specs.hyperdrive.originConnectionLimit}`,
        });
      if (
        found.database !== specs.hyperdrive.database ||
        (resolvedHost !== "" && found.originHost !== resolvedHost)
      )
        add({
          kind: DataChangeKind.Alter,
          step: "hyperdrive",
          target,
          detail: `origin ${found.originHost}/${found.database} -> ${resolvedHost}/${specs.hyperdrive.database}`,
        });
    }
  }
}
