/**
 * Stackra file contract:
 * Purpose: `structureFindings(context, options)`, the `structure` phase of `stackra check` (what `pnpm validate` ran
 *          as validate-repository.mjs, minus the config and catalogue checks): test placement and forbidden files,
 *          the runway schemas and files, member imports, raw SQL reasons, no platform actor made as a fallback in
 *          the runtime packages (ADR 0495, STA-3981), the Expo form factor and window sizing, the
 *          native module packages (ADR 0478), the Workers driver import closure (ADR 0542 amendment of 2026-12-09), the approval workflows' concurrency groups (STA-2953), row-security tests in the integration tier (ADR 0239), the brand NOTICE, public id prefixes across apps and services, and
 *          per member its manifest, required files and service shape, no `@stackra/*` dependency of a published
 *          package that only its tests import (`test-only-dependency`, STA-3936), a notice listing every anonymous-callable call
 *          not in REVIEWED_ANONYMOUS_SURFACES (STA-2025), memory and ephemeral config defaults (`dev-only-defaults`,
 *          ADR 0541 amendment of 2026-12-09), and in the Stackra repository its npm and
 *          `stackra` metadata; each member's threat model, required of the security-relevant ones in the Stackra
 *          repository, and the platform page that links them (constitution SEC10, STA-316).
 * Boundary: reads the listed files and runs `pnpm -r list`; returns findings and never prints. The runway check loads
 *           the built `@stackra/runway` (local member first, then the installed package); unbuilt is a finding when
 *           `options.ci` and the member is local, otherwise a notice through `options.warn`.
 * Runtime: node
 * Governing contract: ADR 0022; ADR 0025; ADR 0090; ADR 0124; ADR 0177; ADR 0195; ADR 0233; ADR 0296; STA-461;
 *                     ADR 0024 (decision 2: the brand NOTICE); ADR 0453 (decision 11, amendment of 2026-10-27); ADR 0478;
 *                     ADR 0160 (decision 1: the `raw-sql` reason, stackra-288); ADR 0541 (amendment of 2026-12-09, STA-3944); ADR 0135 (public id prefixes);
 *                     ADR 0239 (decision 1: row-security tests run on Postgres); ADR 0542 (Enforcement; amendment of
 *                     2026-12-09, STA-3921: the Workers driver closure); STA-2936 (product folders and deployed
 *                     integrations place their runway files); constitution SEC10 (threat models).
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { REVIEWED_ANONYMOUS_SURFACES } from "#node/constants/reviewed-anonymous-surfaces.constant";
import { RAW_SQL_BASELINE } from "#node/constants/raw-sql-baseline.constant";
import { SYSTEM_ACTOR_ALLOWED } from "#node/constants/system-actor-allowed.constant";
import { TEST_FILE_PATTERN } from "#node/constants/test-file-pattern.constant";
import { THREAT_MODEL } from "#node/constants/threat-model.constant";
import { DEV_ONLY_DEFAULTS_ALLOWED } from "#node/constants/dev-only-defaults-allowed.constant";
import { DEV_ONLY_DEFAULTS_BASELINE } from "#node/constants/dev-only-defaults-baseline.constant";
import { checkThreatModel } from "#node/functions/check-threat-model.function";
import { checkThreatModelIndex } from "#node/functions/check-threat-model-index.function";
import { needsThreatModel } from "#node/functions/needs-threat-model.function";
import { checkImports } from "#node/functions/check-imports.function";
import { checkTestOnlyDependencies } from "#node/functions/check-test-only-dependencies.function";
import { checkIosFormFactor } from "#node/functions/check-ios-form-factor.function";
import { checkIsolationTier } from "#node/functions/check-isolation-tier.function";
import { checkDevOnlyDefaults } from "#node/functions/check-dev-only-defaults.function";
import { checkMemberFiles } from "#node/functions/check-member-files.function";
import { checkMemberMetadata } from "#node/functions/check-member-metadata.function";
import { checkRawSql } from "#node/functions/check-raw-sql.function";
import { checkSystemActorFallback } from "#node/functions/check-system-actor-fallback.function";
import { checkWorkerDriverClosure } from "#node/functions/check-worker-driver-closure.function";
import { checkWorkerImports } from "#node/functions/check-worker-imports.function";
import { checkForkingPeers } from "#node/functions/check-forking-peers.function";
import { checkHostedPeers } from "#node/functions/check-hosted-peers.function";
import { checkEncoreService } from "#node/functions/check-encore-service.function";
import { encoreReferenceVersion } from "#node/functions/encore-reference-version.function";
import { checkMember } from "#node/functions/check-member.function";
import { checkNativeModules } from "#node/functions/check-native-modules.function";
import { checkPublicIdPrefixes } from "#node/functions/check-public-id-prefixes.function";
import { checkRunwayFiles } from "#node/functions/check-runway-files.function";
import { checkRunwaySchemas } from "#node/functions/check-runway-schemas.function";
import { checkRunwayUnreadFields } from "#node/functions/check-runway-unread-fields.function";
import { checkService } from "#node/functions/check-service.function";
import { checkTestPlacement } from "#node/functions/check-test-placement.function";
import { checkWranglerOperationalKeys } from "#node/functions/check-wrangler-operational-keys.function";
import { checkWindowSizing } from "#node/functions/check-window-sizing.function";
import { checkWorkflowTriggers } from "#node/functions/check-workflow-triggers.function";
import { checkApprovalConcurrency } from "#node/functions/check-approval-concurrency.function";
import { checkMiseActionVersion } from "#node/functions/check-mise-action-version.function";
import { fillTemplateTokens } from "#node/functions/fill-template-tokens.function";
import { isExpoAppConfig } from "#node/functions/is-expo-app-config.function";
import { isMemberSource } from "#node/functions/is-member-source.function";
import { isRawSqlSource } from "#node/functions/is-raw-sql-source.function";
import { isSystemActorSource } from "#node/functions/is-system-actor-source.function";
import { isWranglerConfig } from "#node/functions/is-wrangler-config.function";
import { isRunwayFile } from "#node/functions/is-runway-file.function";
import { anonymousSurfacesOf } from "#node/functions/anonymous-surfaces-of.function";
import { listMembers } from "#node/functions/list-members.function";
import { workerDriverClosure } from "#node/functions/worker-driver-closure.function";
import { readJsonc } from "#node/functions/read-jsonc.function";
import { serviceKeysOf } from "#node/functions/service-keys-of.function";
import { tierFor } from "#node/functions/tier-for.function";
import type { PackageManifest } from "#node/types/package-manifest.type";
import type { RawFinding } from "#node/types/raw-finding.type";
import type { RepoContext } from "#node/types/repo-context.type";
import type { RunwayApi } from "#node/types/runway-api.type";
import type { WorkerDriverClosureRow } from "#node/types/worker-driver-closure-row.type";

/** The runway member inside this repository (core); products use the installed package. */
const RUNWAY_DIR = "packages/developer/runway";

/** The member that owns `STACKRA_MANIFEST_SCHEMA`, and its built `./contracts` entry. */
const SKILLS_DIR = "packages/developer/skills";
const SKILLS_CONTRACTS = `${SKILLS_DIR}/dist/contracts.mjs`;

/**
 * The one `stackra` field schema, from the built `@stackra/skills/contracts`, or undefined before it is built: its
 * sources import `@stackra/contracts`, which plain Node loads only from its build (ADR 0233).
 */
async function loadManifestSchema(
  root: string,
): Promise<Parameters<typeof checkMemberMetadata>[0]["schema"]> {
  const entry = join(root, SKILLS_CONTRACTS);
  if (!existsSync(entry)) return undefined;
  const contracts = (await import(pathToFileURL(entry).href)) as {
    readonly STACKRA_MANIFEST_SCHEMA: Parameters<typeof checkMemberMetadata>[0]["schema"];
  };
  return contracts.STACKRA_MANIFEST_SCHEMA;
}

/** An app's own source, where a screen lays itself out. */
const isAppSource = (p: string): boolean =>
  /^(?:apps|tools\/scaffold\/templates\/apps)\/[^/]+\/src\/.+\.(?:ts|tsx)$/.test(p) &&
  !p.includes("/__tests__/");

/** The built file of `@stackra/runway`'s `subpath` entry (`.` or `./node`), or undefined when there is none. */
function runwayEntry(root: string, subpath: "." | "./node"): string | undefined {
  const dir = join(root, RUNWAY_DIR);
  if (existsSync(join(dir, "package.json"))) {
    const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as {
      readonly exports: Record<string, { readonly default: string }>;
    };
    const fallback = subpath === "." ? "dist/index.mjs" : "dist/node.mjs";
    return join(dir, pkg.exports[subpath]?.default ?? fallback);
  }
  try {
    return createRequire(join(root, "package.json")).resolve(
      subpath === "." ? "@stackra/runway" : "@stackra/runway/node",
    );
  } catch {
    return undefined;
  }
}

/**
 * The built `@stackra/runway` entry, or undefined before it is built or when it is not installed: its sources use
 * extensionless `#core/*` imports that plain Node cannot load (ADR 0233). The `./node` entry's `runtimeOnlyFieldsOf`
 * joins it when that entry is built (STA-2844).
 */
async function loadRunway(root: string): Promise<RunwayApi | undefined> {
  const entry = runwayEntry(root, ".");
  if (entry === undefined || !existsSync(entry)) return undefined;
  const core = (await import(pathToFileURL(entry).href)) as RunwayApi;
  const nodeEntry = runwayEntry(root, "./node");
  if (nodeEntry === undefined || !existsSync(nodeEntry)) return core;
  const node = (await import(pathToFileURL(nodeEntry).href)) as Pick<
    RunwayApi,
    "runtimeOnlyFieldsOf"
  >;
  return node.runtimeOnlyFieldsOf === undefined
    ? core
    : { ...core, runtimeOnlyFieldsOf: node.runtimeOnlyFieldsOf };
}

/**
 * The structure findings of the repository.
 *
 * @param context - the root and its file list.
 * @param options - `ci` makes an unbuilt local runway member a finding; `warn` receives notices; `workerDrivers`, when
 *   given, receives the Workers driver closure report the `worker-driver-closure` rule judged (STA-3921).
 * @example
 * await structureFindings(readRepoContext(root), { ci: false, warn: console.warn });
 */
export async function structureFindings(
  context: RepoContext,
  options: {
    readonly ci: boolean;
    readonly warn: (text: string) => void;
    readonly workerDrivers?: (rows: readonly WorkerDriverClosureRow[]) => void;
  },
): Promise<RawFinding[]> {
  const { root, files } = context;
  const out: RawFinding[] = [];
  const report = (rule: string, dir: string, texts: readonly string[]): void => {
    for (const text of texts) out.push({ rule, dir, text });
  };
  const text = (p: string): string => readFileSync(join(root, p), "utf8");
  const maybe = (p: string): string | undefined =>
    existsSync(join(root, p)) ? text(p) : undefined;
  const members = listMembers(root);

  const manifests = members.flatMap(({ dir }) => {
    const file = `${dir}/stackra.manifest.json`;
    if (!(dir.startsWith("services/") || dir.startsWith("apps/")) || !files.includes(file))
      return [];
    const source = text(file);
    try {
      return [{ dir, manifest: JSON.parse(source) as unknown }];
    } catch {
      // Other checks report malformed manifests.
      return [];
    }
  });
  report("public-id-prefixes", "", checkPublicIdPrefixes(manifests));

  report("test-placement", "", checkTestPlacement(files));
  for (const p of files.filter((f) => TEST_FILE_PATTERN.test(f)))
    report("isolation-tier", "", checkIsolationTier(p, text(p)));
  report(
    "workflow-triggers",
    "",
    checkWorkflowTriggers(
      files
        .filter((p) => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(p))
        .map((p): [string, string] => [p, text(p)]),
    ),
  );
  report(
    "approval-concurrency",
    "",
    checkApprovalConcurrency(
      files
        .filter((p) => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(p))
        .map((p): [string, string] => [p, text(p)]),
    ),
  );
  report(
    "mise-action-version",
    "",
    checkMiseActionVersion(
      files
        .filter((p) => /^\.github\/(?:workflows\/[^/]+|actions\/[^/]+\/action)\.ya?ml$/.test(p))
        .map((p): [string, string] => [p, text(p)]),
    ),
  );
  if (existsSync(join(root, RUNWAY_DIR))) {
    report("runway-schemas", "", checkRunwaySchemas(maybe));
    report("runway-unread-fields", "", checkRunwayUnreadFields(maybe, files));
  }
  for (const p of files.filter(isWranglerConfig))
    report("wrangler-operational-keys", "", checkWranglerOperationalKeys(p, text(p)));
  const runwayFiles = files.filter(isRunwayFile);
  if (runwayFiles.length) {
    const runway = await loadRunway(root);
    // CI builds before it validates, so an unbuilt package there is a broken gate; locally it is only a notice.
    if (runway)
      report(
        "runway-files",
        "",
        checkRunwayFiles({
          files: runwayFiles,
          read: (p) => fillTemplateTokens(p, text(p)),
          readManifest: (p) => {
            const manifest = maybe(p);
            return manifest === undefined ? undefined : (JSON.parse(manifest) as unknown);
          },
          runway,
          // A service member may sit in a product folder (`services/<product>/<name>`, STA-2936).
          services: serviceKeysOf(members.map(({ dir }) => dir)),
          members: members.map(({ dir }) => dir),
          runtimeOnly: runway.runtimeOnlyFieldsOf?.(root) ?? [],
        }),
      );
    else if (options.ci && existsSync(join(root, RUNWAY_DIR)))
      report("runway-files", RUNWAY_DIR, [
        "not built, so no runway file was checked: build @stackra/runway before `pnpm validate`",
      ]);
    else
      options.warn(
        `validate: ${runwayFiles.length} runway file(s) not checked: @stackra/runway is not built (pnpm turbo run build --filter=@stackra/runway)`,
      );
  }
  for (const p of files.filter(isMemberSource)) report("imports", "", checkImports(p, text(p)));
  // STA-3936: a published package lists no @stackra dependency in `dependencies` that only its tests import. gen's
  // output is read too when gen has run, since generated wiring may import a package `src/` never does.
  for (const { dir } of members.filter((member) => member.dir.startsWith("packages/"))) {
    const manifest = maybe(`${dir}/package.json`);
    if (manifest === undefined) continue;
    const { dependencies } = JSON.parse(manifest) as { dependencies?: Record<string, string> };
    const own = files.filter(
      (f) => f.startsWith(`${dir}/`) && /\.[cm]?[jt]sx?$/.test(f) && !f.includes("/node_modules/"),
    );
    const genDir = join(root, dir, ".stackra");
    const generated = existsSync(genDir)
      ? readdirSync(genDir, { recursive: true, encoding: "utf8" }).map(
          (f) => `${dir}/.stackra/${f}`,
        )
      : [];
    report(
      "test-only-dependency",
      dir,
      checkTestOnlyDependencies(
        { dir, ...(dependencies === undefined ? {} : { dependencies }) },
        [...own, ...generated.filter((f) => /\.[cm]?[jt]sx?$/.test(f))].map((path) => ({
          path,
          text: text(path),
        })),
      ),
    );
  }
  // ADR 0542 Enforcement: a `./worker` entry reaches no Node-only module and no `./node` entry.
  for (const p of files.filter(isMemberSource))
    report("worker-imports", "", checkWorkerImports(p, text(p)));
  // ADR 0542 amendment of 2026-12-09 (STA-3921): a driver a Worker may load reaches, through its whole static import
  // closure inside the workspace, no Node-only module.
  const closure = workerDriverClosure({
    files,
    read: maybe,
    members: members.map(({ name, dir }) => ({ name, dir })),
  });
  options.workerDrivers?.(closure);
  report("worker-driver-closure", "", checkWorkerDriverClosure(closure));
  for (const p of files.filter(isRawSqlSource))
    report("raw-sql", "", checkRawSql(p, text(p), RAW_SQL_BASELINE[p] ?? 0));
  // ADR 0495 (amendment of 2026-12-09): runtime source never makes a platform actor as a fallback (STA-3981).
  for (const p of files.filter(isSystemActorSource))
    report(
      "system-actor-fallback",
      "",
      checkSystemActorFallback(p, text(p), SYSTEM_ACTOR_ALLOWED[p]),
    );
  for (const p of files.filter(isExpoAppConfig))
    report("ios-form-factor", "", checkIosFormFactor(p, text(p)));
  // ADR 0541 (amendment of 2026-12-09): a memory or ephemeral config default is refused in deployments or reviewed.
  const devOnlyAllowed = new Set([
    ...Object.keys(DEV_ONLY_DEFAULTS_ALLOWED),
    ...DEV_ONLY_DEFAULTS_BASELINE,
  ]);
  for (const p of files.filter(
    (f) => isMemberSource(f) && !TEST_FILE_PATTERN.test(f) && !f.includes("/__tests__/"),
  ))
    report("dev-only-defaults", "", checkDevOnlyDefaults(p, text(p), devOnlyAllowed));
  // The baseline is a ratchet: an entry whose field is refused or gone must be dropped.
  for (const entry of DEV_ONLY_DEFAULTS_BASELINE) {
    const [p = "", field = ""] = entry.split("#");
    const source = maybe(p);
    const others = new Set([...devOnlyAllowed].filter((key) => key !== entry));
    // A product repository has none of these files; only an entry whose file is here is held to the ratchet.
    if (
      source !== undefined &&
      !checkDevOnlyDefaults(p, source, others).some((line) => line.includes(`\`${field}\``))
    )
      report("dev-only-defaults", "", [
        `${entry}: no longer an unrefused dev-only default; drop it from DEV_ONLY_DEFAULTS_BASELINE`,
      ]);
  }
  report(
    "native-modules",
    "",
    checkNativeModules(
      files,
      (dir) => (JSON.parse(maybe(`${dir}/package.json`) ?? "{}") as PackageManifest).files,
    ),
  );
  for (const p of files.filter(isAppSource))
    report("window-sizing", "", checkWindowSizing(p, text(p)));
  // ADR 0453 decision 11 (amendment of 2026-10-27): the member metadata rules are the Stackra repository's own.
  const isStackraRepo =
    (JSON.parse(maybe("package.json") ?? "{}") as PackageManifest).name === "stackra";
  // ADR 0024 decision 2: the brand marks carry their all-rights-reserved NOTICE (in the docs app since ADR 0302).
  if (
    isStackraRepo &&
    existsSync(join(root, "apps/docs")) &&
    !existsSync(join(root, "apps/docs/src/assets/brand/NOTICE"))
  )
    report("brand-notice", "apps/docs", ["src/assets/brand/NOTICE missing (ADR 0024)"]);

  const rootLicense = maybe("LICENSE");
  const manifestSchema = isStackraRepo ? await loadManifestSchema(root) : undefined;
  if (isStackraRepo && !manifestSchema) {
    // CI builds before it validates, as for runway; locally the other metadata rules still run.
    if (options.ci)
      report("member-metadata", SKILLS_DIR, [
        "not built, so no stackra field was checked against STACKRA_MANIFEST_SCHEMA: build @stackra/skills before `pnpm validate`",
      ]);
    else
      options.warn(
        "validate: stackra fields not checked against STACKRA_MANIFEST_SCHEMA: @stackra/skills is not built (pnpm turbo run build --filter=@stackra/skills)",
      );
  }
  // Every call an anonymous caller may make, listed so a new one shows in review (STA-2025).
  const anonymous = members.flatMap(({ path }) => {
    const file = join(path, "stackra.manifest.json");
    return existsSync(file)
      ? anonymousSurfacesOf(
          JSON.parse(readFileSync(file, "utf8")) as Parameters<typeof anonymousSurfacesOf>[0],
        )
      : [];
  });
  // A reviewed one is recorded with its reason; only the rest are named, so a new one stands out.
  const unreviewed = anonymous.filter((key) => !Object.hasOwn(REVIEWED_ANONYMOUS_SURFACES, key));
  if (unreviewed.length > 0)
    options.warn(
      `validate: ${unreviewed.length} anonymous-callable action(s) and query(ies) not yet reviewed, past the permission and record-policy steps for a caller with no session (not in REVIEWED_ANONYMOUS_SURFACES of @stackra/repo-checks): ${unreviewed.join(", ")}`,
    );
  const catalogEncore = encoreReferenceVersion(maybe("package.json"), maybe("pnpm-workspace.yaml"));
  for (const { dir, path } of members) {
    const at = (f: string): unknown =>
      existsSync(join(path, f)) ? readJsonc(join(path, f)) : undefined;
    const read = (f: string): string | undefined =>
      existsSync(join(path, f)) ? readFileSync(join(path, f), "utf8") : undefined;
    const pkg = JSON.parse(readFileSync(join(path, "package.json"), "utf8")) as PackageManifest;
    report(
      "member",
      dir,
      checkMember({
        dir,
        pkg,
        stackra: isStackraRepo,
        turbo:
          dir === ""
            ? undefined
            : (at("turbo.jsonc") as Parameters<typeof checkMember>[0]["turbo"]),
        tsconfig:
          dir === ""
            ? undefined
            : (at("tsconfig.json") as Parameters<typeof checkMember>[0]["tsconfig"]),
      }),
    );
    if (isStackraRepo && dir !== "")
      report(
        "member-metadata",
        dir,
        checkMemberMetadata({
          dir,
          pkg,
          turbo: at("turbo.jsonc") as Parameters<typeof checkMemberMetadata>[0]["turbo"],
          schema: manifestSchema,
          files: readdirSync(path),
        }),
      );
    if (dir !== "")
      report(
        "member-files",
        dir,
        checkMemberFiles({
          dir,
          pkg,
          files: readdirSync(path),
          agents: read("AGENTS.md"),
          licenseText: read("LICENSE"),
          rootLicense,
          stackra: isStackraRepo,
        }),
      );
    // Constitution SEC10: a threat model anywhere is checked for its shape; the Stackra repository's security-relevant
    // members must keep one.
    const threatModel = read(THREAT_MODEL.file);
    if (dir !== "" && (threatModel !== undefined || (isStackraRepo && needsThreatModel(dir))))
      report("threat-model", dir, checkThreatModel(`${dir}/${THREAT_MODEL.file}`, threatModel));
    // A library's peers never fork its dependents' installs (FORKING_PEERS).
    if (tierFor(dir) === "tier:lib") report("forking-peers", dir, checkForkingPeers(pkg));
    // A library takes the packages whose values carry an identity in the host as peers (HOSTED_PEER_PACKAGES).
    if (tierFor(dir) === "tier:lib")
      report(
        "hosted-peers",
        dir,
        checkHostedPeers({
          pkg,
          sources: files
            .filter(
              (p) => p.startsWith(`${dir}/src/`) && /\.tsx?$/.test(p) && !p.includes("/__tests__/"),
            )
            .map((p) => readFileSync(join(root, p), "utf8")),
        }),
      );
    if (tierFor(dir) === "tier:service")
      report(
        "service",
        dir,
        checkEncoreService({
          pkg,
          tsconfig: at("tsconfig.json") as Parameters<typeof checkEncoreService>[0]["tsconfig"],
          catalogEncore,
        }),
      );
    if (tierFor(dir) === "tier:service")
      report(
        "service",
        dir,
        checkService({
          dir,
          pkg,
          paths: files.filter((p) => p.startsWith(`${dir}/`)).map((p) => p.slice(dir.length + 1)),
        }),
      );
  }
  // Constitution SEC10: the platform threat model links every member's model.
  if (isStackraRepo)
    report(
      "threat-model-index",
      "",
      checkThreatModelIndex(
        THREAT_MODEL.page,
        maybe(THREAT_MODEL.page),
        members.map(({ dir }) => dir).filter((dir) => dir !== "" && needsThreatModel(dir)),
      ),
    );
  return out;
}
