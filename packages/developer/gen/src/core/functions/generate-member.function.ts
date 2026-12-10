/**
 * Stackra file contract:
 * Purpose: `generateMember`, gen-core's whole output for one member as a pure function of what discovery read: the
 *          committed `stackra.manifest.json` (and `openapi.json` for a service or app with endpoints), one schemas
 *          file and one entity file per module, the wiring, the member module when none is authored, the
 *          registrations, the notification listeners (`#stackra/notifications`, STA-3602), a service's boot, its dev seed list (`#stackra/seeders`, V7), its tracer binding
 *          (`#stackra/tracing`, when its runway names a collector; A8) and inbound webhook route, the cross-app inbox (`#stackra/inbox` and its
 *          Encore `api.raw` adapter, for a listener of a contract-only producer's event) and relay configuration
 *          (`#stackra/events-relay`, for a runway `events` block; STA-1910), a service's Encore service declaration and its `api()` endpoints per action and query (STA-2063), its Encore CronJobs, its Encore database (stackra-250), its Encore secrets, cache and buckets (STA-2935), its HTTP adapter
 *          (CORS preflights and headers, STA-1385), its Encore wiring suite and the config that runs it (STA-2838), broker-delivered
 *          queue topics, integration event topics and (for a relay service) the subscriptions to every product topic, the public id prefixes, an app's route tables and blocks, its client tool table (`#stackra/client-tools`, ADR 0490), the public SDKs (TypeScript, Python and PHP) of the actions marked public, one generated client per consumed
 *          service (injected, listened to, or imported by any file, so an app's routes count), `#stackra/settings`
 *          (the setting keys of its settings classes, stackra-209), `#stackra/ui` (the class components' `Component`
 *          base, STA-2069), `#stackra/reports` (one query per report,
 *          ADR 0470), `#stackra/commands` and `.stackra/entry/console.ts` (the console commands, ADR 0506, STA-1731),
 *          `#stackra/search` (one query per `@Searchable` model, ADR 0221 d6; both
 *          kinds of generated query are declared beside the authored ones, so each gets its manifest entry, endpoint,
 *          MCP tool and wiring, STA-1459), `#stackra/i18n` from
 *          the lang catalogues and those of the declared `@stackra/*` packages, the package entries or runtime entries, the tool configs, an app's Expo config and the
 *          member's part of the system graph (`.stackra/graph.json`, ADR 0452), after the identity checks and,
 *          against the committed manifest, the `@Renamed` lock.
 * Boundary: pure: returns files, never writes them. Any error (discovery's, the manifest's or the lock's) means no
 *           file at all, so a broken run never leaves half an output behind. Two narrower passes break cycles between
 *           services: the manifest pass (the manifest alone, not blocked by a consumed workspace service whose
 *           manifest is still to come) and the clients pass (the client files alone, from the producers' manifests). A client or schema file that imports
 *           a `@stackra/*` package (a schema file also zod) the member does not declare is refused (`client_dependency_missing`,
 *           `schema_dependency_missing`), and so is any other generated file (`generated_dependency_missing`, STA-1296), and so is a lang namespace clash
 *           or a key no merged catalogue ships (`i18n_namespace_clash`, `i18n_key_missing`, STA-1298), and so is a broken
 *           convention (`checkConventions`, STA-1306), a route or surface option that breaks the endpoint convention or
 *           ADR 0305 rule 30 (`checkEndpoints`, STA-340), a semantic `@Searchable` over an `ai: never` field
 *           (`checkSemanticSearch`, STA-1251), a facet that differs from its table's latest `t.searchable` literals
 *           (`checkSearchableDrift`, `searchable_columns_drift`, data-layer gap se10), a facet path that ends at an
 *           encrypted field (`checkSearchableEncrypted`, `searchable_field_encrypted`, STA-2241), an encryption mismatch or a write past the unit of work on an encrypted
 *           model (`checkEncryptedFields`, stackra-262), a field or model that breaks its data class (`checkDataClasses`,
 *           ADR 0540), a `PersonalData` declaration that breaks its model's classes (`checkPersonalData`, ADR 0540), a
 *           personal- or secret-looking model field with no class and no opt-out (`checkUnclassifiedFields`,
 *           `field_unclassified`, STA-3957), a
 *           service model neither owned nor global (`checkModelScope`,
 *           `model_tenancy_missing`, stackra-258, packages too) or a service that owns tenant rows with no CallIsolation driver to
 *           bind (`checkCallIsolation`, `call_isolation_missing`, STA-2807, staged) or a site-cached query that reads its caller
 *           (`checkQueryCache`, `site_cache_reads_caller`, ADR 0305 rule 31) or a slot fill that breaks its slot's contract (`checkSlotFills`,
 *           ADR 0438) or two shell dependencies on one surface with different lines (`checkSurfaces`,
 *           `surface_targets_conflict`, ADR 0436) or a resource table recorded this run that sorts or filters on an unindexed path
 *           (`checkTableIndexes`, `sort_not_indexed`, `filter_not_indexed`, ADR 0307 rule 2) or a client tool that collides, prefills a `tool: false` action, points at an undeclared anchor or publishes a record that is not a public id (`clientToolsOf`: `client_tool_collision`, `prefill_tool_off`, `anchor_undeclared`, `context_record_not_public_id`, ADR 0490) or, in an app, one panel resource key two dependencies record with different
 *           classes (`hostResourcesOf`, `resource_duplicate`, STA-1947) or an adapter that reaches a workflow directly
 *           (`checkActionFirst`, `workflow_without_action`, ADR 0101) or a service that could boot a deployment as
 *           `dev`: one running `@stackra/app` from an authored `src/main.ts`, or on an `@stackra/app` older than the
 *           `environment.ts` it gets needs (`checkServerEnvironment`, `authored_main_environment`, `app_version_floor`,
 *           STA-1571) on the full pass only. A warning
 *           (`severity: "warning"`, such as `action_without_workflow`, or `deprecated_use` and
 *           `deprecation_past_sunset` of `checkDeprecations`, ADR 0131 decision 4) or an info notice
 *           (`hatch_column_type`) never blocks: the full pass returns it in
 *           `warnings` beside the files (STA-340). An app that hosts the panel
 *           also gets `#stackra/resources` (`emitResources`). Other per-target outputs (navigation trees, the rest of the Encore app, ...)
 *           are added by their owning targets. Every JSON file is written in the repository formatter's shape
 *           (`formatJson`, stackra-247), so the committed manifest and openapi.json pass `oxfmt --check`. The
 *           committed manifest's `migrations` section (the migration lock) is carried into the new one unchanged: only
 *           the migration target of `generate` rewrites it, so a manifest-only write never unlocks a migration
 *           (STA-2160).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 10, 22 and 26); ADR 0295 (decisions 5 and 7); ADR 0305 (rules 15, 16 and
 *                     36); ADR 0097 (decision 3); registry v3.1 section 5 (gen-core items 2 to 6 and gap G1); ADR 0148
 *                     (decisions 3, 4 and 6: Encore CronJobs and Pub/Sub in SaaS); ADR 0260 (decision 3: one
 *                     generated client per service; decision 4: the relay hears every event; a cycle between services is allowed at the manifest level); STA-1293 (the i18n target, clients
 *                     imported by any file, undeclared packages refused); ADR 0452 (the member graph); STA-1365 (a
 *                     member off `@stackra/container` gets no wiring and no member module, `usesContainer`); ADR 0490
 *                     (the client tool table, STA-1631).
 */
import type { StackraManifest } from "@stackra/contracts";

import { buildManifest } from "#core/functions/build-manifest.function";
import { checkConventions } from "#core/functions/check-conventions.function";
import { checkEncoreEndpoints } from "#core/functions/check-encore-endpoints.function";
import { checkProbePaths } from "#core/functions/check-probe-paths.function";
import { checkEndpoints } from "#core/functions/check-endpoints.function";
import { checkBlindIndexes } from "#core/functions/check-blind-indexes.function";
import { checkDataClasses } from "#core/functions/check-data-classes.function";
import { checkEncryptedFields } from "#core/functions/check-encrypted-fields.function";
import { checkCallIsolation } from "#core/functions/check-call-isolation.function";
import { checkPersonalData } from "#core/functions/check-personal-data.function";
import { checkUnclassifiedFields } from "#core/functions/check-unclassified-fields.function";
import { checkHatchColumns } from "#core/functions/check-hatch-columns.function";
import { checkModelScope } from "#core/functions/check-model-scope.function";
import { checkApproval } from "#core/functions/check-approval.function";
import { checkServerEnvironment } from "#core/functions/check-server-environment.function";
import { checkQueryCache } from "#core/functions/check-query-cache.function";
import { checkSearchableDrift } from "#core/functions/check-searchable-drift.function";
import { checkSearchableEncrypted } from "#core/functions/check-searchable-encrypted.function";
import { checkSemanticSearch } from "#core/functions/check-semantic-search.function";
import { checkShownOnce } from "#core/functions/check-shown-once.function";
import { checkI18n } from "#core/functions/check-i18n.function";
import { checkIdentityLock } from "#core/functions/check-identity-lock.function";
import { checkActionFirst } from "#core/functions/check-action-first.function";
import { checkDeprecations } from "#core/functions/check-deprecations.function";
import { unboundPorts } from "#core/functions/unbound-ports.function";
import { checkSlotFills } from "#core/functions/check-slot-fills.function";
import { checkTableIndexes } from "#core/functions/check-table-indexes.function";
import { checkSurfaces } from "#core/functions/check-surfaces.function";
import { checkWorkerCrons } from "#core/functions/check-worker-crons.function";
import { hostResourcesOf } from "#core/functions/host-resources-of.function";
import { hostRoutesOf } from "#core/functions/host-routes-of.function";
import { formatJson } from "#core/functions/format-json.function";
import { emitBlocks } from "#core/functions/emit-blocks.function";
import { emitBoot } from "#core/functions/emit-boot.function";
import { emitEncoreSqldbTypes } from "#core/functions/emit-encore-sqldb-types.function";
import { emitEncoreWiringTest } from "#core/functions/emit-encore-wiring-test.function";
import { emitIsolationTest } from "#core/functions/emit-isolation-test.function";
import { emitWiringTierConfig } from "#core/functions/emit-wiring-tier-config.function";
import { emitClients } from "#core/functions/emit-clients.function";
import { emitClientTools } from "#core/functions/emit-client-tools.function";
import { emitEncoreApi } from "#core/functions/emit-encore-api.function";
import { emitEncoreBuckets } from "#core/functions/emit-encore-buckets.function";
import { emitEncoreCache } from "#core/functions/emit-encore-cache.function";
import { emitEncoreCronJobs } from "#core/functions/emit-encore-cron-jobs.function";
import { emitEncoreDatabase } from "#core/functions/emit-encore-database.function";
import { emitEncoreEnvironment } from "#core/functions/emit-encore-environment.function";
import { emitEncoreBrokerMessage } from "#core/functions/emit-encore-broker-message.function";
import { emitEncoreEvents } from "#core/functions/emit-encore-events.function";
import { emitEncoreHttp } from "#core/functions/emit-encore-http.function";
import { emitEncoreInbox } from "#core/functions/emit-encore-inbox.function";
import { emitEventsRelay } from "#core/functions/emit-events-relay.function";
import { emitInbox } from "#core/functions/emit-inbox.function";
import { emitEncoreQueues } from "#core/functions/emit-encore-queues.function";
import { emitEncoreSecrets } from "#core/functions/emit-encore-secrets.function";
import { emitEncoreService } from "#core/functions/emit-encore-service.function";
import { emitWorkerFiles } from "#core/functions/emit-worker-files.function";
import { emitQueues } from "#core/functions/emit-queues.function";
import { emitEntities } from "#core/functions/emit-entities.function";
import { PACKAGE_ENTITIES_FILE } from "#core/constants/package-entities-file.constant";
import { STAGED_REFUSAL_CODES } from "#core/constants/staged-refusal-codes.constant";
import { entitiesFile } from "#core/functions/entities-file.function";
import { emitHostedEntities } from "#core/functions/emit-hosted-entities.function";
import { emitI18n } from "#core/functions/emit-i18n.function";
import { emitMemberModule } from "#core/functions/emit-member-module.function";
import { emitNotifications } from "#core/functions/emit-notifications.function";
import { emitPackageEntries } from "#core/functions/emit-package-entries.function";
import { emitPrefixes } from "#core/functions/emit-prefixes.function";
import { emitCommands } from "#core/functions/emit-commands.function";
import { emitConsoleEntry } from "#core/functions/emit-console-entry.function";
import { emitReports } from "#core/functions/emit-reports.function";
import { emitSearchQueries } from "#core/functions/emit-search-queries.function";
import { emitSeeders } from "#core/functions/emit-seeders.function";
import { emitRegistrations } from "#core/functions/emit-registrations.function";
import { emitResources } from "#core/functions/emit-resources.function";
import { emitPackageRoutes } from "#core/functions/emit-package-routes.function";
import { emitRoutes } from "#core/functions/emit-routes.function";
import { emitRuntimeEntries } from "#core/functions/emit-runtime-entries.function";
import { emitRunwayConfig } from "#core/functions/emit-runway-config.function";
import { emitSchemas } from "#core/functions/emit-schemas.function";
import { emitExpoConfig } from "#core/functions/emit-expo-config.function";
import { emitSdks } from "#core/functions/emit-sdks.function";
import { emitSettings } from "#core/functions/emit-settings.function";
import { emitToolConfigs } from "#core/functions/emit-tool-configs.function";
import { emitTracing } from "#core/functions/emit-tracing.function";
import { emitUiFacade } from "#core/functions/emit-ui-facade.function";
import { emitWebhooks } from "#core/functions/emit-webhooks.function";
import { emitWiring } from "#core/functions/emit-wiring.function";
import { usesContainer } from "#core/functions/uses-container.function";
import { memberGraphOf } from "#core/functions/member-graph-of.function";
import { openApiOf } from "#core/functions/open-api-of.function";
import { reportQueriesOf } from "#core/functions/report-queries-of.function";
import { schemaModules } from "#core/functions/schema-modules.function";
import { searchQueriesOf } from "#core/functions/search-queries-of.function";
import { transitiveRefusals } from "#core/functions/transitive-refusals.function";
import { undeclaredPackages } from "#core/functions/undeclared-packages.function";
import type { GenError } from "#core/types/gen-error.type";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/** JSON as gen commits it: in the repository formatter's shape, so `oxfmt --check` passes (stackra-247). */
const json = formatJson;

/**
 * Every file gen-core writes for `authored`.
 *
 * @param authored - the member read by discovery.
 * @param previous - the committed manifest, whose identities are locked; absent on the first run.
 * @param options - `pass`: `"manifests"` returns the manifest alone, refused by anything but a consumed workspace
 *                  service still to come; `"clients"` returns the client files alone, refused only by the clients
 *                  target. Omitted, every file. `generatorVersion`: gen's own version, so the `@stackra/app` floor
 *                  never exceeds it (`checkServerEnvironment`).
 * @example
 * const { files, errors } = generateMember(ir, committed);
 * if (errors.length === 0) files.map((file) => file.path);
 */
export function generateMember(
  authored: MemberIR,
  previous?: StackraManifest,
  options: {
    readonly pass?: "manifests" | "clients";
    readonly strict?: boolean;
    readonly generatorVersion?: string;
  } = {},
): {
  readonly files: readonly GeneratedFile[];
  readonly errors: readonly GenError[];
  readonly warnings?: readonly GenError[];
  readonly manifest: StackraManifest;
} {
  // The generated report and search queries are queries like any authored one (STA-1459).
  const ir: MemberIR = {
    ...authored,
    classes: [
      ...authored.classes,
      ...reportQueriesOf(authored).map((pair) => pair.query),
      ...searchQueriesOf(authored).map((pair) => pair.query),
    ],
  };
  const built = buildManifest(ir);
  const errors = built.errors;
  // The migration lock is the migration target's: carried forward here, rewritten by `generate` (STA-2160).
  const manifest: StackraManifest =
    previous?.["migrations"] === undefined
      ? built.manifest
      : { ...built.manifest, migrations: previous["migrations"] };
  const all: GenError[] = [...ir.errors, ...errors];
  if (previous !== undefined) {
    const renames = new Map(
      ir.classes.flatMap((declared) =>
        declared.renamed === undefined ? [] : [[declared.name, declared.renamed] as const],
      ),
    );
    all.push(...checkIdentityLock(previous, manifest, renames));
  }
  const emitted = emitClients(ir);
  const undeclared = undeclaredPackages(ir, emitted.files, "client_dependency_missing");
  const clients =
    undeclared.length > 0 ? { files: [], errors: [...emitted.errors, ...undeclared] } : emitted;
  if (options.pass === "clients") return { ...clients, manifest };
  if (options.pass === "manifests") {
    // A manifest never depends on a client: services of the same workspace are still to come, so only others refuse.
    all.push(...emitClients(ir, { pending: new Set(ir.workspaceServices) }).errors);
    return all.length > 0
      ? { files: [], errors: all, manifest }
      : {
          files: [{ path: "stackra.manifest.json", content: json(manifest) }],
          errors: [],
          manifest,
        };
  }
  // The i18n target refuses a namespace clash and a key no merged catalogue ships (STA-1298); the quality-gate
  // conventions refuse here too, never in the manifest pass, so `stackra gen --manifests` still writes (STA-1306).
  // The slot contract refuses a fill of an undeclared slot, another surface or other props (ADR 0438); one surface on
  // two shell lines is refused too (ADR 0436).
  all.push(
    ...clients.errors,
    ...checkI18n(ir),
    ...checkConventions(ir, manifest),
    ...checkEndpoints(ir, manifest),
    // The `encore.endpoints` section and, in typed mode, what a typed Encore endpoint cannot carry (STA-2934).
    ...checkEncoreEndpoints(ir, manifest),
    // A Workers service whose Cron Triggers fell back to the one minute tick, or whose settings disagree (ADR 0542).
    ...checkWorkerCrons(ir, manifest),
    // The probe owner's own route on /healthz or /readyz, where gen writes the probe routes (STA-3274).
    ...checkProbePaths(ir, manifest),
    ...checkSemanticSearch(ir),
    ...checkSearchableDrift(ir),
    ...checkSearchableEncrypted(ir),
    ...checkEncryptedFields(ir),
    ...checkDataClasses(ir),
    ...checkPersonalData(ir),
    // A personal- or secret-looking model field with no class and no opt-out reason (STA-3957, ADR 0147).
    ...checkUnclassifiedFields(ir),
    ...checkBlindIndexes(ir),
    ...checkModelScope(ir),
    // A service that owns tenant rows needs a CallIsolation driver to bind (STA-2807; staged).
    ...checkCallIsolation(ir),
    ...checkHatchColumns(ir),
    ...checkApproval(ir),
    ...checkQueryCache(ir),
    ...checkShownOnce(ir),
    ...checkSlotFills(ir),
    ...checkSurfaces(ir),
    // A service that could boot a deployment as dev: a v2 main or an app older than its environment.ts (STA-1571).
    ...checkServerEnvironment(ir, options.generatorVersion),
    // This run's recorded trees, so an unindexed path is refused in the run that adds it (ADR 0307 rule 2).
    ...checkTableIndexes(ir, manifest),
    // ADR 0101: an action crossing a boundary without a workflow warns; an adapter reaching a workflow refuses.
    ...checkActionFirst(ir),
    // ADR 0131 decision 4: a use of something deprecated, and an own deprecation past its sunset, warn (STA-2836).
    ...checkDeprecations(ir),
    // A port a constructor takes that no driver binds would fail every container-built test at boot.
    ...unboundPorts(ir),
    // One panel resource key recorded by two classes across the host's dependencies (STA-1947).
    ...(ir.layout === "app" ? hostResourcesOf(ir).errors : []),
    // One route or menu key two owners ship, or the app's own too (STA-1947).
    ...(ir.layout === "app" ? hostRoutesOf(ir).errors : []),
  );
  // An app's Expo config, from `defineApp`, the config classes, the lang and the icon sets (ADR 0295 decision 5).
  const expo = emitExpoConfig(ir);
  all.push(...expo.errors);
  // An app's client tools, from its routes, resources, placements, theming, tours and anchors (ADR 0490).
  const clientTools = emitClientTools(ir);
  all.push(...clientTools.errors);
  // A staged check warns until gen runs strict, for one release cycle (STAGED_REFUSAL_CODES; STA-2807, STA-2808).
  if (options.strict !== true)
    for (const [index, error] of all.entries())
      if (STAGED_REFUSAL_CODES.has(error.code)) all[index] = { ...error, severity: "warning" };
  // A warning prints and never stops writing (STA-340); only the refusals below block.
  // An info notice (`severity: "info"`, `hatch_column_type`) travels with the warnings and never blocks either.
  const warnings = all.filter((error) => error.severity !== undefined);
  const refusals = all.filter((error) => error.severity === undefined);
  if (refusals.length > 0) return { files: [], errors: refusals, warnings, manifest };

  const files: GeneratedFile[] = [{ path: "stackra.manifest.json", content: json(manifest) }];
  if (
    (ir.layout === "service" || ir.layout === "app") &&
    (manifest.actions ?? []).some((action) => typeof action["endpoint"] === "object")
  )
    files.push({ path: "openapi.json", content: json(openApiOf(manifest)) });
  if (ir.layout === "service" || ir.layout === "app") files.push(...emitSdks(manifest));
  const schemas = schemaModules(ir).map((module) => ({
    path: `.stackra/gen/schemas/${module}.ts`,
    content: emitSchemas(ir, module),
  }));
  // A schemas file also imports zod, which a member with schemas to compile declares (most enum-only ones have none).
  const missing = undeclaredPackages(ir, schemas, "schema_dependency_missing", ["zod"]);
  if (missing.length > 0) return { files: [], errors: missing, warnings, manifest };
  files.push(...schemas);
  const entityFiles: GeneratedFile[] = [];
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  for (const module of [...new Set(ir.shapes.map((shape) => shape.module))].sort()) {
    const entities = emitEntities(ir, module);
    if (entities !== undefined)
      entityFiles.push({ path: entitiesFile(ir, module).path, content: entities });
  }
  // A package's one committed entity file holds one module's list (STA-1874); a second module would overwrite it.
  if (ir.layout === "package" && entityFiles.length > 1)
    return {
      files: [],
      errors: [
        {
          code: "package_entities_modules",
          file: PACKAGE_ENTITIES_FILE,
          line: 0,
          column: 0,
          subject: ir.package,
          message: `${ir.package} has models in ${entityFiles.length} modules, but a package commits one entity list`,
          fix: "keep a package's models in its one module (the package folder's key)",
        },
      ],
      warnings,
      manifest,
    };
  files.push(...entityFiles);
  files.push(...emitHostedEntities(ir));
  // A member off the container (`@stackra/testing`, rule 6c) has nothing to wire and no module (STA-1365 item 8).
  const container = usesContainer(ir);
  if (container) files.push({ path: ".stackra/gen/wiring.ts", content: emitWiring(ir) });
  const memberModule = container ? emitMemberModule(ir) : undefined;
  if (memberModule !== undefined)
    files.push({ path: ".stackra/gen/module.ts", content: memberModule });
  const optional: readonly (readonly [string, string | undefined])[] = [
    [".stackra/gen/registrations.ts", emitRegistrations(ir, manifest)],
    // The listener of each notification with an event trigger, which the wiring binds and the registrations subscribe
    // (STA-3602); only where the member is wired.
    [".stackra/gen/notifications.ts", container ? emitNotifications(ir) : undefined],
    [".stackra/gen/boot.ts", emitBoot(ir, manifest)],
    // Boot imports the generated Encore database file; its types stand in for encore.dev here (STA-1795).
    [".stackra/gen/encore-sqldb.d.ts", emitEncoreSqldbTypes(ir)],
    [".stackra/gen/webhooks.ts", emitWebhooks(ir)],
    // The cross-app relay (STA-1910): a consumer's inbox route and key table, a producer's relay configuration.
    [".stackra/gen/inbox.ts", emitInbox(ir)],
    [".stackra/gen/events-relay.ts", emitEventsRelay(ir)],
    // Runway's config values per environment, which the entries hand bootApp (ADR 0296, STA-2798).
    [".stackra/gen/runway-config.ts", emitRunwayConfig(ir)],
    // The dev boot's seed list (V7) and the tracer binding the server entry wraps the wiring in (A8).
    [".stackra/gen/seeders.ts", emitSeeders(ir)],
    [".stackra/gen/tracing.ts", emitTracing(ir)],
    [".stackra/gen/prefixes.ts", emitPrefixes(manifest)],
    [".stackra/gen/i18n.ts", emitI18n(ir)?.content],
    [".stackra/gen/client-tools.ts", clientTools.content],
    [".stackra/gen/queues.ts", emitQueues(ir, manifest)],
    [".stackra/gen/settings.ts", emitSettings(ir)],
    // The class components' `Component` base, for a member that declares `@stackra/ui` (STA-2069).
    [".stackra/gen/ui.ts", emitUiFacade(ir)],
    [".stackra/gen/commands.ts", emitCommands(ir, manifest)],
    [".stackra/gen/reports.ts", emitReports(authored)],
    [".stackra/gen/search.ts", emitSearchQueries(authored)],
    [".stackra/tests/tenant-isolation.int.test.ts", emitIsolationTest(ir)],
  ];
  for (const [path, content] of optional) if (content !== undefined) files.push({ path, content });
  for (const encore of [
    emitEncoreService(ir, manifest),
    emitEncoreApi(ir, manifest),
    emitEncoreCronJobs(ir, manifest),
    emitEncoreEnvironment(ir),
    emitEncoreDatabase(ir, manifest),
    emitEncoreSecrets(ir, manifest),
    emitEncoreCache(ir, manifest),
    emitEncoreBuckets(ir, manifest),
    emitEncoreQueues(ir, manifest),
    emitEncoreHttp(ir),
    emitEncoreInbox(ir),
  ])
    if (encore !== undefined) files.push(encore);
  files.push(...emitEncoreEvents(ir, manifest));
  // The Workers target beside the engine output, for a service an environment sends to Workers (ADR 0542). A port
  // whose production driver a Worker cannot load refuses the run (`worker_driver_not_loadable`), so nothing is written.
  const workers = emitWorkerFiles(ir, manifest);
  if (workers.errors.length > 0) return { files: [], errors: workers.errors, warnings, manifest };
  files.push(...workers.files);
  // The BrokerMessage those topic files import, declared beside them: Encore cannot resolve it through a package's dist.
  const brokerMessage = emitEncoreBrokerMessage(ir, files);
  if (brokerMessage !== undefined) files.push(brokerMessage);
  // The thin Encore suite over the files above and the config that runs it in the engine's test run (ADR 0182 d3).
  const wiringSuite = emitEncoreWiringTest(ir, manifest, files);
  if (wiringSuite !== undefined) files.push(wiringSuite, emitWiringTierConfig(ir.package));
  files.push(
    ...clients.files,
    ...emitRoutes(ir),
    ...emitPackageRoutes(ir),
    ...emitBlocks(ir),
    ...expo.files,
  );
  // The composed panel resources' route constants, for an app that hosts the panel (STA-1947).
  const resources = emitResources(ir);
  if (resources !== undefined) files.push(resources);
  // The console entry, for a member with commands; a v2 service's authored main does not stop it (ADR 0506).
  const consoleEntry = emitConsoleEntry(
    ir,
    files.map((file) => file.path),
  );
  if (consoleEntry !== undefined) files.push(consoleEntry);
  // A v2 service runs from its authored src/main.ts and configs, so it gets no entry or tool config (STA-344).
  if (ir.authoredMain !== true) {
    const entries = [
      ...emitPackageEntries(ir),
      ...emitRuntimeEntries(
        ir,
        files.map((file) => file.path),
      ),
    ];
    files.push(
      ...entries,
      ...emitToolConfigs(ir, {
        entries,
        registrations: files.some((file) => file.path === ".stackra/gen/registrations.ts"),
      }),
    );
  }
  // Every other generated file is held to the same rule: the wiring's driver entries (`@stackra/content/node`), the
  // test setup's testing subpaths, the tool configs (STA-1296), and the Encore files' `encore.dev`, which Encore Cloud
  // installs from the service's own package.json (STA-2194).
  const elsewhere = undeclaredPackages(
    ir,
    files.filter(
      (file) =>
        !file.path.startsWith(".stackra/gen/clients/") &&
        !file.path.startsWith(".stackra/gen/schemas/"),
    ),
    "generated_dependency_missing",
    ["encore.dev"],
  );
  if (elsewhere.length > 0) {
    // The packages those undeclared ones bring in the same way, so the member adds them all in one go.
    const seeds = elsewhere
      .map((error) => error.subject)
      .filter((name) => name.startsWith("@stackra/"));
    return {
      files: [],
      errors: [...elsewhere, ...transitiveRefusals(ir, seeds, "generated_dependency_missing")],
      warnings,
      manifest,
    };
  }
  // The member's part of the system graph, read by the repo step (ADR 0452).
  files.push({ path: ".stackra/graph.json", content: json(memberGraphOf(ir, manifest)) });
  return { files, errors: [], warnings, manifest };
}
