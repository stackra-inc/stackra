# @stackra/gen

<!--
Stackra file contract:
Purpose: the package's reader guide: what gen is, its entries and symbols, a run, what one run writes (the generated
         service clients included, and the two passes that break a cycle between services) and what is not here.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0294; ADR 0295; ADR 0260 (generated clients); ADR 0261; ADR 0263; ADR 0162 and ADR 0222
                    (the translated and upload shape kinds); ADR 0338 (a replica query's `ReplicaPage` output); STA-1290 (the
                    shipped shape kind); STA-1293 (the i18n target, clients for apps, undeclared packages refused); STA-1296
                    (client modules and permission sets, config overrides, the root Vitest shim); STA-1298 (package lang
                    namespaces merged into `I18n`, missing keys and namespace clashes refused); STA-1251
                    (`searchable_semantic_ai_never`); ADR 0438 (shell slots and
                    fills, stackra-03); ADR 0436 (surface targets and the extension bundle's modulepreload list,
                    stackra-04); ADR 0336 (model additions, stackra-64); ADR 0452 (the system graph, stackra-59);
                    STA-1363 (consumed services' lang, forms over remote shapes, `Settings.pick`, unresolved enum
                    cases); stackra-209 (the `#stackra/settings` keys and `Settings.pick` forms); STA-1365 (gen agrees with the
                    base-matches-suffix lint, `I18nKey`, members off the container); ADR 0101 and STA-340 (gen
                    warnings, the action-first checks).
-->

The Stackra compiler. Gen reads a member's source through the TypeScript compiler API, derives every identity and
locks it in the committed `stackra.manifest.json`, compiles shape classes to zod, writes the container wiring, the
member module and the entries, and compiles class components to function components.

**Tier:** `tier:lib` (`packages/developer/gen`). Entries `.`, `./node`, `./testing` and the `./metro-transformer` tool
hook (ADR 0127, 2026-10-24 note). Depends on `@stackra/contracts`, `@stackra/errors`, `@stackra/money`, `@stackra/support`
(case helpers), `typescript`
7.0.2 (with 6.0.3 as `typescript6`, the fallback host) and `@babel/core`. It folds the old `ir` and `source` packages:
the committed manifest is the IR, and source is read behind one host seam, never through ts-morph.

## What is here

| Entry                 | Symbol                                                                       | Use                                                                                                                     |
| --------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `.`                   | `generateMember`                                                             | every file of a member from its IR, or none on an error                                                                 |
| `.`                   | `buildManifest`, `checkIdentityLock`, `compareManifests`                     | identities, the `@Renamed` lock, backward compatibility                                                                 |
| `.`                   | `emitSchemas`, `jsonSchemaOf`                                                | the shape compiler (`#stackra/schemas/<module>`)                                                                        |
| `.`                   | `emitWiring`, `emitMemberModule`, `emitPackageEntries`, `emitRuntimeEntries` | `#stackra/wiring`, `#stackra/module`, `.stackra/entry/*`                                                                |
| `.`                   | `emitEntities`                                                               | `#stackra/entities/<module>` (a package's: `#node/entities.gen`): `[OptionalProps]`, `EntitySchema`, `registerEntities` |
| `.`                   | `emitRegistrations`, `emitBoot`, `emitWebhooks`                              | a service's `#stackra/registrations`, `#stackra/boot`, `#stackra/webhooks`                                              |
| `.`                   | `emitRoutes`, `emitBlocks`                                                   | an app's `#stackra/routes/<runtime>`, `#stackra/blocks/<runtime>`                                                       |
| `.`                   | `emitPrefixes`, `PUBLIC_ID_PREFIXES`                                         | `#stackra/prefixes`; the shared prefix registry (ADR 0135)                                                              |
| `.`                   | `emitClients`, `CLIENTS_SPECIFIER`                                           | `#stackra/clients/<service>`: one injectable client per consumed service (ADR 0260)                                     |
| `.`                   | `emitToolConfigs`                                                            | `.stackra/{tsdown,vitest}.config.ts`, `.stackra/vitest.setup.ts`                                                        |
| `.`                   | `emitExpoConfig`                                                             | an app's `.stackra/app.config.ts` and the root `app.config.ts` shim (see "The Expo config")                             |
| `.`                   | `emitI18n`                                                                   | `#stackra/i18n`: `I18n` (typed keys of `assets/lang`), `locales`, `catalogues` and `loadMessages`                       |
| `.`                   | `emitQueues`                                                                 | `#stackra/queues`: `Queues`, a service's job queues and `default`                                                       |
| `.`                   | `emitSettings`                                                               | `#stackra/settings`: `Settings`, the typed setting keys of the member's settings classes                                |
| `.`                   | `emitUiFacade`                                                               | `#stackra/ui`: `Component`, the class-component base from `@stackra/ui/react` or `/native`                              |
| `.`                   | `reportsOf`, `emitReports`                                                   | the manifest's `reports` section and `#stackra/reports`: one query per `Report` (ADR 0470)                              |
| `.`                   | `DocsConfig`, `emitDocsSite`, `DOCS_CONFIG_FILE`, `DOCS_SITE_DIR`            | a docs app's typed site config and the Mintlify site gen assembles (see below)                                          |
| `.`                   | `navigationOfMeta`, `DOCS_APP_SOURCE`, `DOCS_MEMBER_SOURCE`                  | a docs member's navigation from its `meta.json` files, and where each input's source lives (see below)                |
| `.`                   | `openApiOf`                                                                  | `openapi.json`, the projection of the manifest                                                                          |
| `.`                   | `actionKey`, `eventName`, `permissionKey`, `modelKey`, `tableName`, ...      | the identity formulas of ADR 0294 decision 20                                                                           |
| `.`                   | `integrationKey`, `webhookPath`, `sequenceKey`, `blockKey`, `routeKey`       | integration, webhook, sequence, block and route identities                                                              |
| `.`                   | `toolHints`, `EFFECT_TAGS`, `INTEGRATION_ROLES`                              | derived MCP hints, the effect tags and the Integration roles the manifest accepts                                       |
| `./node`              | `generate`, `ModuleLoader`                                                   | one run: write, or `{ check: true }` for `--check`; `loader` imports resource classes                                   |
| `./node`              | `generateDocsSite`, `watchDocsSite`                                          | a docs app's run (`generate` takes it), and its watch for `stackra dev`                                                 |
| `./node`              | `readDocsMember`, `isDocsMember`                                             | a docs member read for the docs-site run (`generate` takes it)                                                          |
| `./schema/docs.json`  | the JSON Schema of `docs.yaml`                                               | for editors; a byte copy of `tools/schemas/docs.schema.json`                                                            |
| `./node`              | `discoverMember`, `openHost`                                                 | discovery on TypeScript 7, falling back to TypeScript 6                                                                 |
| `./node`              | `readServiceManifests`                                                       | the committed manifests of the services a member injects a client of                                                    |
| `./node`              | `classComponents`                                                            | the Vite plugin of the class-component pass                                                                             |
| `./node`              | `compileClassComponents`, `classComponentsPlugin`                            | the pass for tsdown and other Babel hosts                                                                               |
| `./metro-transformer` | `transform`, `getCacheKey`                                                   | Metro's `babelTransformerPath`                                                                                          |
| `./testing`           | `loadManifest`, `previousRelease`, `expectBackwardCompatible`                | the manifest contract test                                                                                              |
| `./testing`           | `loadOpenApi`, `projectOpenApi`                                              | `openapi.json` is the manifest's projection                                                                             |
| `./testing`           | `discoverWithGen`                                                            | the Explorer conformance test                                                                                           |

## A run

```ts
import { generate } from "@stackra/gen/node";

const { errors, changed } = await generate("services/commerce", { check: true });
```

Gen sorts files by path, reads each class's kind from its `extends` clause (`extends Schema`, `Action({ key })`,
`Model.with(...)`, `Page.of(X)`, `Driver(Port)`, or a class of the member), its options as constants, its partner from
the heritage type argument (`Policy<Order>`, `Extension<Point["slot"]>`), and its constructor parameter types as
tokens. A dependency is described by its committed manifest, never by its `.d.ts`; a package lists
`stackra.manifest.json` in `files` so a host reads it under `node_modules`, and `--check` refuses
`manifest_unshipped` when it does not (STA-1308). The manifest is committed, never generated at pack time: the
workspace `.pnpmfile.mjs` refuses to pack a Stackra package whose `stackra.manifest.json` is missing (STA-1362), so run
`stackra gen --manifests` and commit it first. Every JSON file gen commits (`stackra.manifest.json`, `openapi.json`,
the graphs) is written in oxfmt's shape by `formatJson` (short arrays on one line within 100 columns, objects broken),
so `oxfmt --check` passes on it without a format step (stackra-247). Every refusal carries a
snake_case code, a position and the fix; when there is one, nothing is written. A warning (`GenError.severity:
"warning"`) carries the same and prints as `<at> warning <code> ...`, but never blocks writing: the full pass returns
it in `warnings`, and `stackra gen` and `stackra gen --check` print it and exit 0 (STA-340).

Action first (ADR 0101, STA-340; `checkActionFirst`, full pass only): `action_without_workflow` warns an action whose
constructor takes another service's client (`#stackra/clients/<service>`), a sibling module's service or the
integrations `ConnectionStore`, and whose body starts no workflow (`ctx.run(XWorkflow, ...)`, which the reader records
as `DeclaredClass.workflows`). `workflow_without_action` refuses a controller, command or listener that takes a
workflow class or `WorkflowRunner`, or starts a workflow itself.

The quality-gate refusals (STA-1306) hold the conventions gen can see: a kind class's file suffix and name
(`kind_suffix_mismatch`, `kind_unregistered_base`, `kind_class_name`, `kind_base_name_reserved`), module files and
edges (`empty_module`, `sibling_not_exported`, `module_cycle`), `migration_numbering`, `override_legacy_name`,
`event_name_shape`, `secret_name_missing`, `partner_mismatch` for every same-stem kind, derived enum labels
(`i18n_key_missing`), an authored `tsdown.config.ts` (`shim_authored`) and unknown or unexplained `*.extend.ts` hatches
(`tool_reason_missing`). The whole-member ones (`checkConventions`) refuse the full run only, so `stackra gen --manifests`
still writes the manifest; the reader's (`kind_base_name_reserved`, `secret_name_missing`, `partner_mismatch`) refuse
both.

`@Lowercase` compiles to `.toLowerCase()` after `.trim()`; a `@Hidden` field is left out of `X$`, `X$Check` (omitted
like a relation) and the manifest's JSON Schema, so it never reaches an action output, OpenAPI or a tool schema
(stackra-260). `@Visible({ audience })` is read by no target yet.

`model_tenancy_missing` (`checkModelScope`, full pass only, stackra-258): in a service that declares
`@stackra/tenancy`, a model with neither `BelongsToTenant`/`BelongsToTenantOrPlatform` nor a `Model.global(...)` base is
refused (a model extending an own model takes its base's answer). A package's models are checked too, as errors
(since the tenancy contract step); a table an ADR names (`MODEL_SCOPE_EXEMPTIONS`, today `achievements.award_verifications`, ADR 0368 d5) is
skipped. `model_tenancy_migration_missing` refuses an owned model
whose table some own migration touches but none calls `t.belongsToTenant()`. The reader reads the traits of `Model.global(...)`
and marks the class `global`, which the manifest's model records. Such a service with an owned model and
`@stackra/testing` also gets `.stackra/tests/tenant-isolation.int.test.ts` (`emitIsolationTest`): its compiled
migrations, then `assertRowSecurity` with `tenantIsolationOptions()` and, as `platform`, the tables of its
`Model.global` models and of `MODEL_SCOPE_EXEMPTIONS`, so every other table without `tenant_id` fails it (ADR 0347 d5).

Shown-once output (STA-2568): `secret_output_kept` (`checkShownOnce`, full pass only) warns when an action that is not
`Idempotency.Never` returns an output field named like a secret (`signingSecret`, `apiKey`, `accessToken`) that is
neither `@ShownOnce` nor `@Hidden`: the idempotency store would keep it for a replay. Every `registerActions` row
carries its output class, so the pipeline drops `@ShownOnce` fields before it stores the output.

The endpoint convention and ADR 0305 rule 30 (STA-340): every derived route starts with its area, `/<area>`
(`/app` when the action or query writes no `area`, or a service's own `defineService({ area })`), and every manifest
action entry records `area`. `checkEndpoints` (full pass only) refuses `endpoint_collision` (two calls, own or hosted,
on one method and path once parameter names are erased: `GET /app/orders/:orderId` and `GET /app/orders/:id`; each is
named, and no `openapi.json` is written), `endpoint_versioned` (a `v<digits>` path segment, ADR 0118),
`endpoint_area_mismatch` (a path neither `/<area>` nor under `/<area>/`; a public call may sit under RFC 8615's
`/.well-known/`), `endpoint_method_mismatch` (a query on neither
`GET` nor `POST`, an action on `GET`, or a transition overridden away from `PUT`; a query on `POST` is a body read, a
preview or a quote whose input travels as a JSON body, and its generated client is still a `remoteQuery`, so `useQuery`
caches it by its key and input, STA-2942), `job_without_system_actor` (a `job` without
the `system` or `job` actor), `cron_input_invalid` (a `job.cron.input` property the input's JSON Schema does not have,
a required one it omits, or a value of another JSON type; a run without `input` gets `{}`, and a schema without
`properties` has only `required` checked) and `intent_phrases_missing` (`intent: true` without a non-empty
`actions.<key>.intents` list in each base-language catalogue that ships the module's namespace, or in
`assets/lang/en/<module>.json` when none does).

A read addressed by two arguments (STA-2943, ADR 0260 amendment of 2026-11-30) is one `GET` query: the record in the
route path (`/app/athletes/:athleteId/attendance`) and the rest as query fields. Its `remoteQuery` keeps the route
path literal, so the app's `useQuery` waits until every `:param` is there. In `openapi.json` a query field that is an
object is a parameter with `content: application/json` (it travels as one JSON value, `filters={"from":"..."}`);
scalars and arrays keep `schema`.

The query cache (ADR 0305 rule 31, STA-1445): `site_cache_reads_caller` (`checkQueryCache`, full pass only) refuses a
query cached `per: CacheScope.Site` whose `handle` reads its caller from its context (`ctx.actor`, `scopeId`, `scope`,
`authorize`, `deviceId`, `assurance`, `client`, or a destructuring of them; the reader records them as
`DeclaredClass.callerReads`) or whose input has a caller id field (`actorId`, `userId`, `principalId`, `customerId`,
`scopeId`, `tenantId`). The registrations call `registerCachedQueries` from `@stackra/actions` with every query (own
or hosted) whose `cache.invalidateOn` names events, and a service that declares `@stackra/cache` binds
`QueryCacheEvictorListener` (a `SERVER_CONTRIBUTIONS` row; `@stackra/actions`' own wiring never binds it, nor links
the cache drivers its tokens reach), so an invalidating event forgets the cached answers after commit. A service that runs `@stackra/realtime` and the bus also gets each live query's refresh in its boot: one
`liveQueryRoutes` call per query with `cache.invalidateOn` (its permission, the principal's audience for
`per: principal` and the scope's otherwise), each route subscribed on the bus for its registered event class and sent
through `RealtimeRelay` when bound, else `RealtimeBroadcaster`.

The approval stage (ADR 0509, STA-1724; `checkApproval`, full pass only) has seven refusals:

- `approval_not_constant`: an `approval` option gen cannot read as a constant.
- `approval_on_query`: `approval` on a query.
- `approval_window_too_long`: an `expiresAfter` above 30 days (`"720h"`).
- `approval_actor_not_allowed`: `actors` with a kind other than `user`, `agent` or `external_agent`, or not constant.
- `approval_credential_input`: `approval` on an action whose input has a `credential` field.
- `approval_condition_dependency`: an `ApprovalCondition` with any constructor dependency.
- `approval_condition_reads_unmarked`: a condition `reads` key that is not a setting marked `approval`.

A service with a `reads: "replica"` query (STA-1504), its own or one a hosted package's manifest records (`buildManifest`
writes a query's `reads`), reaches the `ReplicaReads` port (`replicaReadsPorts`), which the
pipeline resolves optionally, so its wiring writes the port's table from the declared packages' manifests:
`@stackra/database`'s `DatabaseReplicaReadsDriver` (`database`) with the `DatabaseConfig` row (`readYourWrites`). A
service that declares `@stackra/database` and has any query reaches it too, so configuration can place a query on a
replica (`DatabaseConfig.replicaReads`, STA-1464); `buildManifest` also writes a query's `maxLag`, and the boot hands
`replicaReads.probeEvery` to `connect` as `replicaProbe`.

One classification source (ADR 0540, full pass only): a field's data class is its `@Classify` class, its
`@Classified` code's row of @stackra/contracts' `DATA_CLASSIFICATION_EFFECTS`, or the stricter of both per effect.
`checkDataClasses` refuses a `@Classify` class that leaves an effect out (`data_class_effects_missing`), one looser than
the field's `@Classified` class (`data_class_looser_than_classified`), and a model holding a field whose class needs a
bounded retention without `Retention` (`classified_model_without_retention`). `checkPersonalData` reads each
`PersonalData` declaration of an own model and refuses an unknown field (`personal_data_field_unknown`), a credential
(`personal_data_credential_field`), a method weaker than the field's class (`personal_data_looser_than_class`), a shred
the model does not seal under the declaration's subject (`personal_data_shred_unsealed`) and an anonymise on a field
that cannot hold null (`personal_data_anonymise_not_nullable`); a declaration without `fields` is checked on the
fields its model's classes derive, and one left with no field at all (none listed, or an empty list, and none
derived) is refused (`personal_data_no_fields`), since erasure would touch nothing while the receipt says erased. A
`@Classify` argument that resolves to a built-in class of `@stackra/model` (`CredentialDataClass`,
`PrivilegedDataClass`) is recognised by package and takes its effects from `BUILT_IN_DATA_CLASSES` of
`@stackra/contracts`, since a published `.d.ts` does not carry its `DataClass({...})` call (ADR 0540 decision 7).

The model encryption path (`checkEncryptedFields`, full pass only, stackra-262): `encrypted_field_unknown` (a
`HasEncryptedFields` field the model does not declare), `encrypted_field_unclassified` (an encrypted field without
`@Classified`; a `@Classify` class alone does not count, since the log redaction and the exports read only
`@Classified`), `credential_field_not_encrypted` (a `@Classified(DataClassification.Credential)` field not named by
`HasEncryptedFields`, ADR 0494), `classified_field_not_encrypted` / `classified_field_not_subject_sealed` (a field
whose data class rests `sealed` or `subject_sealed` and the trait does not give it, ADR 0540), and `encrypted_native_write` (a `nativeInsert`, `nativeUpdate`, `insert`, `insertMany`, query-builder
insert or update, or raw `insert into`/`update` statement on an encrypted model, own or a declared package's, found by
`readNativeWrites` outside `__tests__` and `database/`). A service with an encrypted model gets
`new EncryptedFieldsSubscriber(container.get(FieldCipher), undefined, <the bound KeyProvider>)` among its boot
subscribers, so a cipher must be bound, and a key provider too for a `lookup` field. `checkBlindIndexes` (full pass
only, STA-1482) refuses a `lookup` field the trait does not encrypt (`encrypted_lookup_unknown`), `lookup` with
`subject` (`encrypted_lookup_subject`), a model without the `<field>Bidx: string | null` property
(`encrypted_lookup_undeclared`) and one whose `@Index` does not lead with it (`encrypted_lookup_not_indexed`).

`searchable_semantic_ai_never` (`checkSemanticSearch`, full pass only, STA-1251) refuses a model whose
`@Searchable({ semantic: true })` lists a text field (its own, an own base model's, or a dotted path through a relation
to an own model) whose `@Classify` data class says `ai: never`: semantic search embeds the text through a model
provider, which ADR 0380 forbids for that class. The reader puts the data class's constant effects on the `@Classify`
facet (`options.dataClass`). `SearchableOptions` in `@stackra/model` has no `semantic` field yet, so the check refuses
nothing until it does.

`searchable_columns_drift` (`checkSearchableDrift`, full pass only, data-layer gap se10) refuses a model whose
`@Searchable` text fields (in order: position is their weight) or filters (in any order) differ from the latest
`t.searchable({ text, filters })` literals of its table in the member's own migrations (`readSearchableColumns`, a text
scan; `memberId` and `member_id` agree). The fix is a migration with the facet's fields, then
`stackra search:reindex <Model>`. A table no migration gives search columns is not judged.

`searchable_field_encrypted` (`checkSearchableEncrypted`, full pass only, STA-2241) refuses a model whose `@Searchable`
text, filter, sortable or range path ends at a field `HasEncryptedFields` keeps sealed (its own, an own base model's,
or one a dotted path reaches through a relation to an own model). The index reads the loaded row, which holds the
field opened, so its plain text would rest in the search columns, reach the embedder and show in snippets. The fix
drops the path; a row is found by an encrypted value through `HasEncryptedFields({ lookup })` and `whereEncrypted`.

Shell slots (ADR 0438, stackra-03): a shell package declares `export const X = defineSlot<Props>({ key, surface })`
and a product UI package fills it with `export const Y = fillSlot(X, Component, { surface })` (both `@stackra/panel`).
Gen lists `slots` and `fills` in the manifest for the OS registry and refuses, on the full run, a fill whose slot no
manifest declares (`slot_undeclared`), on another surface (`slot_surface_mismatch`), built against other props than
the shell's committed manifest (`slot_props_mismatch`), a second fill of a `one` slot (`slot_fill_duplicate`) and two
own slots with one key (`slot_key_duplicate`); non-static options are `slot_options_not_constant`.

Panel resources (ADR 0307 rule 5, STA-1947): gen records each `Resource<Model>({...})` class in the manifest's
`ui.resources`, under `<module>.<model>`, as the tree `describeResource` returns (its options and the nodes of the
`table`, `views`, `form`, `infolist`, `relations` and `actions` members) plus `module`, `class` and, in a package,
`from`. Every action or query class in the tree is written as its locked key (`loyalty_kit.account.enroll@1`). A
service or app also lists its hosted packages' resources. To get a tree, gen runs each class's members once through a
module loader: `stackra gen` passes one built on Vite's module runner (resource files carry decorators, which Node's
type stripping refuses), and a `generate` call without `loader` refuses a member with a resource
(`resource_loader_missing`). A file that fails to import is `resource_unloadable`, a member that throws is
`builder_impure`, an operation class that is no known action or query is `resource_operation_unknown`, and one key
from two classes is `resource_duplicate`.

An app that hosts `@stackra/panel` composes the resources its declared packages and consumed services record
(`hostResourcesOf`, through the shared `dependencyContributionsOf` walk; one key from two classes is `resource_duplicate`). Its
route tables register those trees on the browser and on native, and the browser also gets the panel's pages. It gets
`#stackra/resources`: `Resources`, each resource's `resource(key, { base, list, view, create, update })` with the
operation refs its consumed services' clients export (`true` reads the standard `list` or `get`), and `resourceList`
for the shell's data routes (`...resourceList.flatMap(toResource)`). A page whose operation no client exports, the
List page included, is left out, so no route reaches an empty page, and is recorded with its reason in
`unboundOperations` (a `true` list or get waits on gen writing the standard reads, STA-1971).

Package routes and menus (ADR 0111 decisions 1 and 4, STA-1947): a package records the `Route` and `Menu` classes its
`react` and `native` entries declare in `ui.routes` (key `<module>_<stem>`, path and the page beside the route) and
`ui.menus` (key and `MenuKind`); a `node` or core one is not a UI contribution. An app's route table for each runtime
lists the routes its declared packages ship in the entry that serves it (`react` for the browser, `native` for
native), imported from `<package>/<entry>`, and registers every menu, its own and theirs, in `menuTable` through
`registerMenus` (`useMenus` of `@stackra/navigation` lists them). The walk is the shared `dependencyContributionsOf`; one key
from two owners, or one the app has too, is `route_duplicate` or `menu_duplicate`.

Surface targets (ADR 0436, stackra-04): a dependency whose committed manifest declares slots is the shell of the
surfaces those slots sit on, and its major is the line the member targets there. Gen writes `surfaces` to the
manifest (`[{ surface: "console", targets: "console@3", shell: "@os/console-shell" }]`; `surfacesOf`), which the
extension-bundle build of `@stackra/vite-plugin` copies into `bundle.manifest.json` and the registry checks against the
lines the edge serves. Two shell dependencies on one surface at different majors are refused on the full run
(`surface_targets_conflict`, `checkSurfaces`). `modulepreloadOf(shellEntry, bundleBase, bundleManifest)` is the pure,
isomorphic list of URLs the edge Worker preloads: the shell's entry, then the bundle's entry and static chunks; its
input type is `ExtensionBundleManifest`.

An event's wire name is always `<module>.<name>.v<n>` (`orders.order.paid.v1`): there is no member-level or
service-key-prefixed wire name, and a `name` that starts with the module or member key is refused
(`event_name_prefixed`, STA-1255).

## The docs site (STA-1316)

A docs app is a member with `src/config/docs.config.ts`, which exports one `DocsConfig` subclass. Its authored source
is `src/docs/` (pages), `src/assets/`, `src/snippets/` and `src/config/`; `README.md`, `AGENTS.md`, `package.json`
and `stackra.config.ts` sit at the member root. `generate` assembles the Mintlify root into `.stackra/site/`
(gitignored): `docs.json` rendered from the config, the pages at the site root (`src/docs/guides/x.mdx` serves
`/guides/x`), the assets and snippets, `api-reference/<service>/openapi.json` for each `apiReference` service and
`llms.txt`. A navigation entry is a page path, a nested group or `{ folder }` (every page in that folder, `index`
first). Refusals: `docs_source_misplaced` (a `docs.json`, `README.md` or stray file under `src/`),
`docs_page_outside`, `docs_page_missing`, `docs_page_unlisted`, `docs_asset_missing`, `docs_asset_unreferenced`
(media only), `docs_owned_key`, `docs_service_unknown` and `docs_config_invalid`. `stackra dev` keeps gen watching
`src/` under `mint dev`; `stackra build` runs `mint validate` and `stackra lint` runs `mint broken-links` and
`mint a11y`, all in `.stackra/site/` (ADR 0002 amendment of 2026-10-27).

A docs member is the second input (ADR 0514 amendment of 2026-11-09): a workspace member whose `package.json` has
`"stackra": { "kind": "docs" }`, with no `src/config/docs.config.ts` and no `stackra.config.ts`. Its pages are
`content/**/*.mdx|md`, its assets `content/assets/` and its snippets `content/snippets/`. Each folder's `meta.json`
sets the navigation (`title`, `icon`, `pages`, `root`, `defaultOpen`): a `root` folder directly under `content/` is a
tab, `---Label---` starts a group, a subfolder is a nested group and `...` is the rest, `index` first
(`navigationOfMeta`). `docs.yaml` at the member root holds every other `DocsConfig` field (no `navigation`, no
`theme`); editors read its shape from `@stackra/gen/schema/docs.json`. The site is always Fumadocs, written to
`.stackra/site/` the same way, and the refusals name `content/`, `docs.yaml` and `content/**/meta.json`. Added
refusals: `docs_meta_invalid`, `docs_meta_entry_invalid` (`!name`, `z...a`, links, an entry naming nothing) and
`docs_meta_root_nested`.

A Fumadocs site ships its search and share layer by default (STA-3788), built from `@stackra/seo` (ADR 0301), never
hand-written tags:

- **Every page's head** (`app/seo.json`, read by the page route's loader at prerender time and written by its `meta`
  export): title, description (the site's when the page has none), a canonical link on the site's origin, hreflang
  alternates for a translated page, Open Graph (`og:locale` and its alternates, the 1200×630 card with its size, type
  and alt text), the X large-image card, `theme-color` for light and dark, and JSON-LD: the publisher's
  `Organization` (Figentra unless `organization` says otherwise) on every page, `WebSite` with its `SearchAction`
  (`/?q=` opens the search dialog on that query) and a `WebPage` on a home page, `TechArticle` and `BreadcrumbList`
  on every other page.
- **Build files**: `sitemap.xml` (each page's last commit date, its alternates and its card; a sitemap index past
  50,000 URLs), `robots.txt` (everything allowed, the sitemap named; `llms.txt` stays), `site.webmanifest`, and
  `favicon.ico` (16, 32, 48) with PNG icons at 32, 180 (Apple touch), 192 and 512 drawn from an SVG `favicon`.
- **Share cards**: one 1200×630 PNG per page at `/og/<path>.png`, drawn at build time in the stackra theme (ink card,
  paper text, the site's dark wordmark, the page's section and title) in the theme's own faces from
  `@stackra/tokens/fonts/raster/`, right to left for an Arabic page; nothing is fetched. `/og/site.png` is the
  fallback a page gets when its card cannot be drawn (`docs_share_card_fallback`). Unchanged cards are not drawn again
  (`.stackra/site/.og-cache.json`).
- **The origin** is the config's `url` (docs.yaml `url`), else the production domain of the member's `runway.yaml`;
  with neither, gen warns `docs_site_url_missing` and the URLs are site-relative. `themeColor` overrides the theme's
  page background for `theme-color` and the manifest.
- **The build check**: the generated `react-router.config.ts` fails the build when a prerendered page lacks its
  canonical link, its description or its `og:image`, or when that card file is missing, and logs the cards' count and
  size beside the search index's.

## Tools, effects, listings and replacements

- **Tools by default (ADR 0360 decision 4).** A query, or an action whose `actors` include `user`, gets a `tool`
  entry (`name`, `default`, and the `hints` of ADR 0099 decision 3). `tool: false` on such a class needs a reason on
  the line above, `// reason: <why an agent may not call it>`, or trailing on the same line
  (`tool: false, // reason: …`); without one gen refuses with `tool_reason_missing`, and with one the entry records it
  as `toolOff`.
- **Query permissions.** A query takes `<module>.<model>.read`, unless its Permissions class declares the verb of its
  key (`audit_record.search` with `static readonly search`): then it takes that one. A `permission` option wins.
- **Call shape (STA-340).** `checkCallShape` refuses, from the manifest pass: a query whose permission is L2 or above
  (`query_above_l1`; an unknown permission is `permission_unknown` only), a query with `preconditions`
  (`query_precondition`), an action with `cache` (`action_cache`), an L3 or L4 action whose `actors` include `user`
  with no `stepUp` (`step_up_missing`; the pipeline asks step-up of a user caller only, ADR 0406 as amended) and a
  client write, an action with an endpoint or a tool, with no written `idempotency` (`idempotency_missing`;
  `Idempotency.Optional` written out is a declaration, ADR 0136 decision 3). A written `idempotency` also sets the
  tool's `idempotentHint`.
- **Write floor (STA-2096).** An action's permission is at least L2: gen refuses an action whose permission is L0 or
  L1 with `action_risk_below_write`, since ADR 0360 decision 3 lets an agent run L0 and L1 without approval. A query
  keeps L0 or L1 unless it names an action's static, which carries that level.
- **Effect tags (ADR 0099 decision 2, ADR 0360 decision 10).** `effects: [...]` is copied into the entry and feeds the
  hints; a tag outside `EFFECT_TAGS` is `effect_unknown`.
- **Listings (ADR 0355 decision 1, ADR 0308 rule 21).** An Integration's `roles` (plus `webhooks` when it receives
  them) and its `listing` (the entitlement reference) land on its entry; a role outside `INTEGRATION_ROLES` is
  `integration_role_unknown`.
- **Webhook event ids.** The inbox dedupes inbound webhooks by event id. Only Standard Webhooks carries one in its
  `webhook-id` header, so an Integration whose `webhooks` use any other scheme (`hmac`, a regional gateway's) and name
  neither `eventId` (a payload `path`, or `parts` of paths and headers) nor `signature.idHeader` is
  `webhook_event_id_undeclared`: every event would share the id `""` and be kept once.
- **Replacements.** Every `@Replaces(Base)` is listed in a `replaces` section.
- **Agents and passes (STA-903, ADR 0399, ADR 0348 decision 5).** `agent` and `pass` are binding kinds. An
  `Agent({ key, task, tools })` lands in `agents` (tools as action keys) and a `Pass({ key })` in `passes`; both keys
  are written and locked, a missing one is `identity_missing`. An Agent with no constructor is bound with
  `AgentRuntime`, the way an Integration gets `IntegrationRuntime`.
- **Entitlements (STA-903, ADR 0215).** Each entitlement lands in `entitlements` with its derived key
  (`<module>.<snake name without Entitlement>`), kind, counted model, `where` filter and `gates`: a limit gates its
  counted model's `create` actions, a quota (`meter`, `per`) gates the actions whose `meter` names its meter, and an
  action or query naming it in an `entitlement` option is gated by it (the action entry lists them in `entitlements`).
  An entitlement or counted model a hosted package ships resolves through that package's manifest, and its merged
  entry gates the host's calls too; a name that resolves to none is `entitlement_unknown` (an `entitlement` option) or
  `entitlement_counts_unknown` (a limit's `counts`). The
  registrations file calls `registerEntitlements` with one row per entitlement, so `PlanSnapshotEntitlementSource`
  resolves every registered class. A class thunk option (`counts: () => Till`) is read as its class.

## Reports (ADR 0470, stackra-389)

`Report<Source>({ key, dimensions, measures })` of `@stackra/reports` is the `report` kind (file
`reports/<name>.report.ts`, class `<Name>Report`). `reportsOf` lists each one under the manifest's `reports`: key
`<module>.<key>`, the source model's key, the dimensions, measures and default filter as written, the permission key
and the generated query key `<module>.report.<key>@1`. It refuses `report_misplaced`, `report_vocabulary_invalid` (a
grain, measure kind or metric outside ADR 0470's closed set, `REPORT_VOCABULARY`), and `report_dimension_unknown` /
`report_measure_unknown` (a path whose segment an own source model does not declare, followed through its own
relations). `emitReports` writes `.stackra/gen/reports.ts` (`#stackra/reports`): `<Name>ReportQuery extends Query({
key: "report.<key>", permission })`, whose `handle` calls the injected `ReportRunner`. `emitSearchQueries` writes `.stackra/gen/search.ts`
(`#stackra/search`): `Search<Model>Query extends SearchQuery(<Model>)` per own `@Searchable` model (key `<model>.search`).
Both generated kinds are declared beside the authored queries (`reportQueriesOf`, `searchQueriesOf`), so
`generateMember` gives each its manifest entry, derived endpoint, MCP tool and wiring binding like an authored query
(STA-1459); its input and output are the package shapes (`SearchQueryInput`/`SearchQueryOutput`,
`ReportRequest`/`ReportResult`), written under the module's `schemas` from `GENERATED_QUERY_SCHEMAS`, and it gets
no `X$` in `#stackra/schemas`. The runner's driver is stackra-390.

## Model additions (ADR 0336)

An edition's `ModelAddition(Base)` class in `models/<base>.model-addition.ts` (`ProductAddition`) is the
`model_addition` kind; its fields are a shape (`ProductAddition$`). `additionsOf` lists each in the manifest's
`additions` section: key, class, file, the base model key read from the base's released manifest, the package it comes
from, the side table `<module>.<addition>s` (`fashion.product_additions`), the wire key (the module key) and the field
names. The module's entity file writes a side-table `EntitySchema` per addition, keyed by the base record's `id`.
Refusals: `addition_base_source` (base imported from source), `addition_target_missing` (no released manifest declares
the base) and `addition_key_collision` (two additions on one base under one wire key, another edition's included).

Not built yet: the side table's migration (the edition writes it: the base id as primary key, `t.belongsToTenant()`,
`after:` the base's), nesting the fields on the base's queries and actions, the layer 2b panel placements and the
field-level `@Renamed` check against the base version.

## The system graph (ADR 0452)

Every full run also writes `.stackra/graph.json`, the member's part of the system map (`memberGraphOf`): its modules,
the services it calls through a generated client, the integration events it publishes and the ones its listeners
consume (wire names from the producer's committed manifest), its model tables, the packages it builds on and its ports
with their driver candidates. Nothing is authored; it comes from the IR and the manifest.

Two steps in `./node` turn those into the map. `writeRepoGraph(root, repo)` finds every member graph under a repo,
stamps each node `<repo>.<member>` with its folder, reads the flows the repo declares once in `stackra.flows.json`
(`{ "flows": [{ "id", "title", "summary"?, "steps": [{ "from", "to", "kind", "label", "event"?, "data"? }] }] }`, a
step naming node ids, `actor.<key>` or `provider.<key>`) and writes `stackra.graph.json` at the root.
`mergeSystemGraphs(paths, out)` merges the os, commerce, product and stackra repo graphs into one. Both go through
`systemGraph`, which resolves calls (same repo first) and events into `edges`, derives each node's `usedBy` and flow
tags (`flows`), and lists in `gaps` what does not resolve: an unanswered or ambiguous call, an event nobody publishes,
a flow step naming no node, a duplicate id. Gaps are never refusals, since one repo's graph points at others.

Not built yet: a `stackra graph` command in `@stackra/cli` (the steps are library calls until then), the docs renderer
(stackra-60) and flow tags declared on actions and events (the flow file is the one source for now).

## Platform field types

Besides `string`, `@Int`/`@Num` numbers, `boolean`, `Date`, enums and the member's own Schema classes, a shape field
may use these platform types (each read only when declared in a `@stackra/*` package):

| Field type                                     | zod in `#stackra/schemas`                                  | JSON Schema (manifest, openapi.json)                                            |
| ---------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `PublicId<"ord">`, `Money`, `Duration`, `Json` | `publicId("ord")`, `money()`, `duration`, `json()`         | pattern, `{ minor, currency }`, `format: duration`, any                         |
| `Url`, `Email`, `CurrencyCode`                 | `url()`, `z.email()`, `currencyCode()`                     | `format: uri`, `format: email`, `^[A-Z]{3}$`                                    |
| `I18nKey` (`@stackra/i18n`, STA-1365)          | `z.string().transform((value) => value as I18nKey)`        | `string` (a string column on a model)                                           |
| `Translated` (`@stackra/model`)                | locale map `.transform((values) => Translated.of(values))` | `object` of locale tag to string, `x-stackra-type: translated`                  |
| `TranslatedStrings` (`@stackra/validation`)    | locale map `.transform((values) => ({ values }))`          | the same locale map                                                             |
| `Upload<Bucket>` (`@stackra/media`)            | `Upload.schema`                                            | `{ id: "upl_…" }`, `x-stackra-type: upload`, `x-stackra-bucket: <Bucket class>` |

A bare `PublicId` is a polymorphic reference: any registered prefix (`^[a-z]{2,6}_…`), compiled to a format check
typed `PublicId`. `PublicId<"crl" | "prl">` compiles to a union of `publicId(prefix)`. `Readonly<Record<string, X>>`
reads as the record.

A field typed with any other `@stackra/*` type (a class, an interface, an alias or a union, such as `Address`,
`ScopeRef`, `Condition` or `Audience`) reads as `shipped` when a `@stackra/*` package's `.` or `./contracts` barrel
exports `<Type>$` (STA-1290): `#stackra/schemas` imports it as `Shipped<Type>$` instead of compiling the shape again,
the JSON Schema is `{ "x-stackra-schema": "<specifier>#<Type>$" }`, and a generated client imports the same schema back.
The type's own package wins when two ship the name; a model column of that type is `json`. A package type nobody ships
is still `shape_unknown_type`. `BusinessCalendar["workingWeek"]` (an indexed access) is not read: type the field
`WorkingWeek`.

`@Str` and `@Trim` on a translated field apply to each locale's text. A model's `Translated` field gets
`TranslatedType` in its `EntitySchema`, so it loads back as a `Translated`. `Upload<X>` where `X` is not a Bucket class
is `shape_unknown_type`. A default naming an enum case the enum does not have (`QueryScope.ActiveScope` after a
rename) is `shape_default_member_unresolved`, not `shape_default_not_constant` (STA-1363). `LocalizedText`,
`IconName` and `I18nKey` ship no `X$` and stay `shape_unknown_type`: type such a field with a `@Field(zod)` hatch
(owner call, STA-1363).

Constants and defaults: literals, enum cases, literal-typed `const`s, a `const` holding a regular expression literal
(a shared pattern imported from a constants file), and the platform constructors `Duration.*`, `Money.of|ofMinor|zero`
and `Translated.of`. An override may extend its base default with `...this.<field>` (`{ ...this.errors, enabled: true }`,
`[...this.levels, X]`); gen resolves it from the class chain.

Overrides (ADR 0305 rule 1): a config over a package config, or a class that keeps the plain name of the package class
it extends. Only one per base in a member (`override_duplicate`); a class that only builds on a package class
(`ListNotesInput extends CursorInput`) is no override. A model may reuse a registered package prefix only in the member
named after that package's module (the `identity` service for `usr`); its manifest entry records `hosts`.

An action or query's `handle` answers `Promise<Output>` with a Schema class of the member. A replica query (ADR 0338)
answers `Promise<ReplicaPage>` (or `ReplicaPage<T>`) from `@stackra/actions` instead: the manifest gives it the output
`<module>.ReplicaPage` and writes that JSON Schema (rows, removed ids, cursor, `asOf`, `full`) under `schemas`, so the
OpenAPI document and the generated clients type it. Any other output is `action_handle_signature`.

## What one run writes

| File                                                                      | For                                                   | Holds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `stackra.manifest.json`, `openapi.json`                                   | every member                                          | every locked identity: actions, events (a version bump passes), permissions, roles, config keys, schema names, endpoints, reports, a member's `seeders` (key, module, profile, class, file, in module order) and `factories` (class, file, model) a host seeds from, refusals, models and prefixes, drivers, integrations, sequences, an app's blocks and routes (one `LOCKS` table in `check-identity-lock`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `.stackra/gen/schemas/<module>.ts`                                        | a member with a shape to register                     | `X$`, `X$Check`, `registerSchemas`, `registerChanges`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `src/node/entities.gen.ts` (committed, STA-1874)                          | a package with models                                 | `[OptionalProps]`, one `EntitySchema` per model, `<MODULE>_ENTITIES`, `registerEntities`; `gen --check` compares it like the manifest                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `.stackra/gen/entities/<module>.ts`                                       | a service's or app's module with models               | `[OptionalProps]`, one `EntitySchema` per model, `<MODULE>_ENTITIES`, `registerEntities`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `.stackra/gen/wiring.ts`, `module.ts`                                     | every member                                          | the container wiring (with `repositoryOf(M)`, `journalOf(M)`, the platform services gen binds and, in a service, the `OriginGuard`/`CsrfGuard` request guards with `app.cors`/`app.csrf` and the health indicator drivers of its declared packages; in a host, the `SystemAccessibility`, `SystemSettings` and `SystemPermissions` tables defaulting to `accessibility_info`, `expo` and the app's own driver on an Expo-only app and to `memory` elsewhere, and the `AppLock`, `Passkeys`, `LiveActivities`, `DeviceSearchIndex`, `IncomingShare` and `AppIcon` tables with their config rows defaulting to `expo` the same way; a web-and-native app's native entry takes `nativeWiring`, with the native drivers as those defaults) and the member module |
| `.stackra/gen/registrations.ts`                                           | package, service                                      | `registerEntities` (hosted), `registerModelPartners`, `registerEventNames`, `registerChangeConsumers` (each `@ConsumesChanges` service with its models), `registerJobs`, `registerScheduledJobs`, `registerConnections`, `registerWebhookEvents`, `registerOutboundWebhooks`, `registerSequences`, `registerSearchableModels`, `registerCachedQueries`, `registerListeners` (each listener and gen's listener of each triggered notification), `registerNotificationMails` (each notification's `.mail.tsx` body with `#stackra/i18n`'s `catalogues`, when a notification has a body; STA-3602)                                                                                                                                                                                                                                                                                                                                                                                                       |
| `.stackra/gen/boot.ts`                                                    | service                                               | `boot(container, { signal })`: the database (at the Encore database's url, the `DATABASE_REPLICA_URLS` replicas, the `DatabaseConfig` timeouts and pool, `DATABASE_POOL_MAX` over its max) with the hold, stamp and outbox writer subscribers, `segments.connect`, `EventBus#connect` and `InboxService#connect` (disconnected when `signal` aborts), the live queries' refresh routes, the relay; nothing when `signal` has already aborted                                                                                                                                                                                                                                                                                                                 |
| `.stackra/gen/encore-sqldb.d.ts`                                          | service with a database                               | the ambient `encore.dev/storage/sqldb` types boot's import of the Encore database file needs, so the service typechecks without `encore.dev`; the Encore program keeps the real types (STA-1795)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `.stackra/gen/webhooks.ts`                                                | service                                               | `InboundWebhooksController` on `/webhooks/<module>/<name>/:connectionId`, raw body and decoded query to `WebhookReceiver`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `.stackra/gen/notifications.ts` | package, service with a notification whose `recipients` parameter is an event | one `<Name>NotificationListener` per such notification (`extends Listener`, after the commit), injecting the `Notifier` port and the notification and calling `notify(notification, event)`; the wiring binds it and the registrations subscribe it, so nothing is wired by hand. A notification an own class (a hand-written listener, an action, a job or a service) already injects gets none (STA-3602) |
| `.stackra/gen/inbox.ts` | service with a listener of a contract-only producer's event | `InboundEventsController` on `/events/inbox` (raw body to `RelayInboxService`), `RelayInboxConfig` with the pinned producers' keys and events |
| `.stackra/encore/<member>/inbox.ts` | the same service | the `api.raw` `POST /events/inbox` adapter (exposed, `auth: false`) through `answerHttp` |
| `.stackra/gen/events-relay.ts` | service whose `runway.yaml` has an `events` block | `EventsRelayConfig` with every environment's block, the running one picked by `STACKRA_ENVIRONMENT` |
| `.stackra/gen/runway-config.ts` | service whose runway (or the root's `defaults.service.config`) sets a `config` value | `runwayConfig`: each environment's values by config key, the member's over the root's field by field; the server, seed and console entries hand it to `bootApp`, which applies the running environment's (ADR 0296, STA-2798) |
| `.stackra/gen/clients/<service>.ts`                                       | a client consumer                                     | the producer's enums, shapes, refusals and integration events, one `remoteAction`/`remoteQuery` per call, `<Service>Client`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `.stackra/gen/settings.ts`                                                | members with a settings class and `@stackra/settings` | `Settings = settingKeys({...})`: one key per setting field of each settings class, by group (stackra-209); `Settings.pick([...])` forms compile in `#stackra/schemas`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `.stackra/gen/ui.ts`                                                      | members with `@stackra/ui`                            | `export { Component }` from `@stackra/ui/native` on an app that renders only on iOS and Android, `@stackra/ui/react` otherwise; the class-components compiler removes the import, so it only serves tsc (STA-2069)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `.stackra/gen/i18n.ts`                                                    | members with `assets/lang` and `@stackra/i18n`        | `I18n = keys({...})` from the base locale (`en`) plus the namespaces of declared Stackra packages (`@stackra/*`, or any that ships `stackra.manifest.json`) that ship `assets/lang` (`I18n.loyalty_kit.*`), `locales` from the member's locale folders, `catalogues` (one lazy JSON loader per namespace and locale file, a package's through its `./assets/*` export; runtime `dependencies` only) and `loadMessages(locale)` over them; `$comment` notes are not keys; a key no catalogue ships is refused (`i18n_key_missing`), and so is a namespace two owners ship (`i18n_namespace_clash`)                                                                                                                                                            |
| `.stackra/gen/queues.ts`                                                  | services with a job action                            | `Queues = queues([...])` of `@stackra/queue` over the queues the job actions name (the hosted packages' included) plus `default`, so a job writes `queue: Queues.Billing`; the source reader reads `Queues.<Name>` as the snake_case name before the file exists, and a queue no job names any more drops out, so its references fail to compile; a queue with a part starting with a digit (`v_2`) keeps its string (STA-1723)                                                                                                                                                                                                                                                                                                                              |
| `.stackra/gen/prefixes.ts`                                                | models with ids                                       | each public id prefix with the model that mints it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `.stackra/gen/{routes,blocks}/<runtime>.ts`                               | app                                                   | `registerRoutes(routeTable)` (and `registerPanelPages()`, `registerResources(...)` over the declared manifests' `ui.resources` and `resourceLabelKeys` on the browser with the panel), `registerBlocks`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `.stackra/entry/*.ts`                                                     | every member                                          | a package's entry barrels; a service's `server` (which hands `createApp` its `boot`), an app's `browser` and `native` entries; and, for a service with a boot and seeders (its own or a hosted package's), `seed`, which registers every factory pair (`registerModelPartners`) and runs the hosted packages' seeders, imported from each package's `./testing` entry, before its own, in module-dependency order                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `.stackra/{tsdown,vitest}.config.ts`, `vitest.setup.ts`                   | package, service                                      | the build, the unit tier on the coverage gate, and the setup with registrations, wiring, factory partners, `@stackra/database/testing` and `@stackra/clients/testing` (when declared) and `await loadMemberSchemas()` (the working directory, the member root vitest runs in)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `vitest.config.ts` (member root)                                          | package, service                                      | the gitignored shim re-exporting `.stackra/vitest.config.ts`, since `vitest run` reads only the root; written only when none exists. An authored one that imports `./.stackra/vitest.config` (`mergeConfig(generated, ...)`) is kept; any other is refused (`shim_authored`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `.stackra/gen/blueprint.ts` | service with own `database/macros/*.macro.ts` | the merged `Blueprint` augmentation: one member per own macro, typed from its `apply` parameters, so `t.<macro>(...)` type-checks in a migration (a package's macros carry their own) |
| `.stackra/migrations/<seq>_<module>_<NNNN>_<stem>[_<step>].{up,down}.sql` | service                                               | every compiled migration step, the service's own and its declared packages', in apply order: number order per module, a module after the modules it depends on and the owners of the macros its migrations call (ai after tenancy), `Migration({ after })` ids first, packages first on a tie; `-- stackra:transactional=false` opens an online step; `.down.sql` only when the step has an inverse. **Committed** (STA-2788), with the Encore copy in `stackra-encore/<member>/migrations` (what Encore applies; an online step in its plain form): `--check` fails on a changed, missing or leftover file, a write run removes leftovers, and runway's Encore deploy ships the committed files and refuses a working tree whose SQL differs. Refusals: `migration_after_unknown`, `migration_cycle`, `module_key_collision` (an own module with migrations whose key a declared package's migrations need, so the need would resolve to it; rename the own module), `migration_id_duplicate`, `migration_load_failed`, `migration_compile_failed`, `migration_database_missing`, `migration_import_forbidden` (a migration imports only `@stackra/database` and `#stackra/migrations`, checked before it loads), `append_only_not_revoked` (an own `AppendOnly` model whose table no `t.appendOnly()` revokes `UPDATE` on), `migration_package_drift` (a declared package installed from a registry ships compiled SQL other than what its migrations compile to here), `migration_banned` (a statement ADR 0159 bans: a data write, an index built on an existing table without `CONCURRENTLY`, a lock or a table rewrite; the released migrations of `RELEASED_BANNED_MIGRATIONS` and the ones the committed migration lock names are frozen and stay classed `banned`). A 0.33 app's first 0.34 run (STA-2877): 0.33 wrote no lock, so `stackra gen --adopt-existing-migrations`, run once while `stackra.manifest.json` has no `migrations` section, takes the service's own migrations on disk as applied: they compile frozen, their statements are released, the lock names all of them, and an entry that holds a banned statement or meets a newer authoring rule only frozen carries `grandfathered: true` (warned as `migration_banned_adopted` or `migration_rule_frozen`); an own migration git holds as uncommitted (new, or edited since `HEAD`) cannot be what a 0.33 database applied, so it refuses the adoption (`migration_adopt_uncommitted`); once a lock exists the option changes nothing, a later migration meets every check, and an edited grandfathered one is `migration_locked_changed`. An adopted history (STA-2936): the applied raw-SQL files of one service module's `src/modules/<key>/database/applied/` (`<version>_<name>.up.sql`, `.down.sql` beside it) head the stream byte for byte under their own names, never compiled (no column-comment or schema rule; their tables may stay in `public`), and the compiled steps number from the highest adopted version plus one; each is locked as `<key>.applied_<name>` by its bytes, its statements released, and its Encore copy is the file itself. Refusals: `migration_adopted_late`, `migration_adopted_twice`, `migration_adopted_layout`, `migration_adopted_name`, `migration_adopted_version_twice`, `migration_adopted_down_orphan`, `migration_adopted_encoding`                                                                                                                             |
| `.stackra/migration-safety.json` | service | `stackra.migration-safety/v1`: each compiled migration in apply order with its ADR 0159 class (`additive`, `online`, `contract`, `banned`: the highest of its statements, each top-level statement of a raw string classed alone, `classifyMigrationStatement`), `destructive` (contract or banned), the step files it became and every statement above additive with its reason; `runway evidence` reads it to fill the deploy evidence's `destructive`. Written for every service, with no rows when it has no migration, so a missing file means gen has not run |
| `src/node/database/compiled-migrations/<module>_<NNNN>_<stem>[_<step>].{up,down}.sql` | package with migrations of its own | the compiled SQL of the package's own migrations, each step byte for byte as a host service's stream holds it (no sequence number). **Committed and shipped** (STA-2788): Squawk lints it, `--check` fails on a changed, missing or leftover file, and a host's gen refuses a registry-installed package whose shipped SQL differs from its compile (`migration_package_drift`). The package's own check stream (`.stackra/tests/migrations`, its migrations and what they build on) stays gitignored |
| `.stackra/graph.json`                                                     | every member                                          | the member's part of the system graph: modules, called services, events out and in, tables, packages, ports and driver candidates (ADR 0452)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

## Generated service clients

A service reaches another service only through its generated client (ADR 0260): type a constructor parameter with it
and gen does the rest.

```ts
import type { CatalogueClient } from "#stackra/clients/catalogue";

export class StorefrontService extends Service {
  constructor(private readonly catalogue: CatalogueClient) {
    super();
  }

  async product(productId: string) {
    return this.catalogue.product.get.call({ productId });
  }
}
```

- **Token.** A parameter typed with a class imported from `#stackra/clients/<service>` is a class token by its import,
  even before the file exists, so it never raises `token_not_a_class`. The wiring binds it with one dependency, the
  `ClientTransport` the topology picks (`@stackra/clients/contracts`).
- **Source.** Discovery reads the producer's committed `stackra.manifest.json` from the folder beside the member
  (`services/catalogue` next to `services/channels`), or, for a producer in another repository, from a dependency whose
  `package.json` has `"stackra": { "kind": "contract" }` and whose manifest `member` is the service (published as
  `@figentra/<service>-contract`: manifest, OpenAPI and lang, no source; STA-1820). A service is never matched to an
  ordinary dependency by member name. A listener of an event of a contract-package service is
  registered like a sibling's and delivered through the generated inbox (see "Cross-app events" below). Never the producer's source. An app (`apps/<app>`) also reads the repo's `services/<service>`. A consumed service without a manifest is
  `client_service_unknown`, and a client imported under another name than `<Service>Client` is `client_name_mismatch`.
- **Consumers.** A service is consumed by an injected client, a listener of one of its events, or any own file
  (tests included) importing from `#stackra/clients/<service>`, so an app's route that reads a query gets the client.
- **Modules and permissions.** The client file also exports one client module per producer module
  (`class ReviewsModule extends moduleRef("channels", "reviews") {}`, for an app's `Module({ imports })`) and one
  permission set per Permissions class (`class ReviewPermissions extends permissionsRef("reviews.review", [...]) {}`,
  so `ReviewPermissions.moderate` is `"reviews.review.moderate"`). `./contracts` is types-only (ADR 0117), so these
  runtime values ship here. The manifest records each permission's `class`; an older manifest derives the name from
  the key.
- **Service keys.** `#stackra/clients/compliance-privacy` finds the producer whose manifest member is
  `compliance_privacy`: the key matches in snake or kebab case, and the file is written under the imported specifier.
- **Dependencies.** A generated file that imports a `@stackra/*` package the member does not declare in package.json
  is refused with the package to add (`client_dependency_missing`, `schema_dependency_missing`, and
  `generated_dependency_missing` for the wiring, the tool configs, the test setup and the entries), so gen never
  writes a file that fails to resolve at runtime. A schemas file also needs `zod` declared (`schema_dependency_missing`
  with subject `zod`); a member with no shape to register (only enums, configs, or shapes that ship their own `X$`)
  gets no schemas file, so it needs no zod.
- **Cycles.** Services may consume each other's clients in a cycle (catalogue and stock, sales and fulfilment): gen
  runs in two passes. Pass 1 (`stackra gen --manifests`, and the first pass of every `stackra gen`) writes each
  member's manifest without its clients; a consumed service with a folder beside the member is not a refusal there.
  Pass 2 writes the clients and everything else against those manifests, in rounds until one writes nothing. A
  refused member still writes its clients (so a shape typed with a client's enum resolves next time) and its manifest
  when only workspace services stand in the way; every other output is written only when the member is clean.
  Committed manifests are the steady state from then on.
- **Shape.** Each descriptor is named after the producer's class (`GetProductQuery`, `PlaceOrderAction`); the client
  groups them by model (`client.<model>.<verb>.call(input)`, and `.queue(input)` for an action). Shapes are
  `remoteShape` classes, enums `Enum.of`, refusals `remoteRefusal`, integration events `remoteEvent`. Entries a
  hosted package brought into the producer are left out for now.
- **Forms over remote shapes (STA-1363).** `remoteShape` is a schema kind base. `PickType(CreateOrderInput, ["lines"])`
  (also `OmitType`, `PartialType`) and `class CreateOrderForm extends RequestedLine` compile to
  `RemoteCreateOrderInput.schema.pick({ lines: true }).extend({ ...own fields })` in `#stackra/schemas`: the remote
  fields come from the client class's `schema` static, never re-read. A class extending `Settings.pick([...])` of
  `#stackra/settings` is a schema kind (no `kind_unregistered_base`).
- **Gen agrees with the `base-matches-suffix` lint (STA-1365).** No `kind_unregistered_base` for what the lint accepts:
  a class extending `Error` (any `…Error`) in an `.error.ts` file, a base-less class in a `src/testing/` `.service.ts`
  file (a harness such as `TestingApp`), and a class under
  `// oxlint-disable-next-line stackra/base-matches-suffix -- reason: …` (`Container`, `ActionPipeline`). A driver of
  `@stackra/contracts` (below the container) extends its port: no `kind_suffix_mismatch` and no constructor tokens. An
  abstract class is a kind base: never `event_base_abstract`, and its constructor (often protected) is never read; a
  class without a constructor takes the nearest one its chain declares, a package base's tokens mapped to that
  package's entries. A member off `@stackra/container` (`@stackra/testing`, rule 6c) gets no wiring, no member module
  and a setup without `@stackra/container/testing`.
- **Settings keys (stackra-209).** `emitSettings` writes `#stackra/settings`: `Settings = settingKeys({...})` with one
  key per setting field of each settings class (a section's fields flattened under the section), grouped by the key
  `settingsKeyOf` derives from the class name as the runtime does (`OrdersSettings` is `orders`, `LoyaltyKitSettings`
  `loyalty_kit`, `AccountSettings` `account`), carrying its type (`boolean`, `integer` for an `@Int` number, `number`,
  `string` for a string or brand, `choice` with its `options` for an enum or `DriverName<Port>`, `list` for an array of
  strings or brands, with `options` for an array of an enum, `connection` for a `PublicId<"conn">`), default, the class's scopes or the field's `@Setting({ scopes })`, `@Int`/`@Num` bounds,
  nullability, the other `@Setting` flags, section, earlier name (`@Renamed`) and the label key
  `<module>::settings.<section.>name.label` (`<module>::settings.<group>.<section.>name.label` when the group is not
  the module's). A field of any other type is `settings_unsupported_type`, never dropped. `settingsOf` also refuses
  `settings_too_deep` (a section's field that is a schema), `settings_scope_widened` (a `@Setting({ scopes })` outside
  its enclosing scopes), `settings_group_key_empty` and `settings_group_conflict` (two classes, or a class and a
  dependency's group, with one key; a host override is exempt), and the manifest's `settings` section records each
  group's class, file and keys, locked by `identity_changed` unless `@Renamed(old)` names the old key. `class OrderPolicyForm extends
Settings.pick([Settings.orders.customersMayCancel])` compiles to an ordinary `OrderPolicyForm$` whose fields are the
  picked keys' fields, read from the member's own settings classes; a key written otherwise, or of a module whose
  settings class is not the member's own, is `settings_key_unresolved`.
- **Lang (STA-1363).** The `assets/lang` of every consumed service (found like its manifest) is merged into `I18n`
  beside the member's and its packages', so an app's `I18n.orders.*` resolves to the commerce service's namespace;
  its loaders import the service's files relative to the member. A clash with the member's or a package's namespace is
  still `i18n_namespace_clash`.
- **Events.** A listener subscribes to another service's integration event by importing its class from the client
  file and typing `handle` with it; the wire name (`<module>.<name>.v<n>`, ADR 0141) comes from the producer's
  manifest. There is no wire-name subscription: an event the producer does not publish is `client_event_unknown`, and a
  `handle` parameter that is no event class is `listener_handle_signature`. A service consumed only by a listener still
  gets its client file. The registrations then name the event's wire name (so the inbox rebuilds it) and the pair; both
  calls come from `@stackra/events` (STA-1387: below `@stackra/actions`, so no member needs the outbox to register):

  ```ts
  import type { AppApproved } from "#stackra/clients/developer";

  export class ListOnAppApprovedListener extends Listener({ queue: Queues.Default }) {
    async handle(event: AppApproved, ctx: ListenerContext): Promise<void> { ... }
  }
  // .stackra/gen/registrations.ts (generated)
  registerEventNames([{ type: AppApproved, name: "developer.app.approved.v1" }]);
  registerListeners([[AppApproved, ListOnAppApprovedListener]]);
  ```

  A relay (the webhooks relay) types `handle` with `EventEnvelope` from `@stackra/outbox/contracts` and is written as
  `registerRelays([...])`: the inbox hands it every claimed envelope, typed payload or not.

- **Import map.** The member's `#stackra/*` import (`./.stackra/gen/*`) already resolves `#stackra/clients/<service>`;
  nothing else is needed.
- **Tests.** Replace the client with `fakeClient()` from `@stackra/clients/testing` through
  `createTestingModule(...).override(CatalogueClient, fake)`.

## The contract test

```ts
import { expectBackwardCompatible, loadManifest, previousRelease } from "@stackra/gen/testing";

it("only adds to the last release", async () => {
  expectBackwardCompatible(
    await previousRelease("@acme/loyalty-kit"),
    await loadManifest("./stackra.manifest.json"),
  );
});
```

## Class components

`class Counter extends Component<CounterProps>` (with `Component` from `#stackra/ui`) compiles to
`function Counter(props: CounterProps)`: fields become state, `use*` fields hooks, methods functions, `mount()` and
`unmount()` one effect, `render()` the body. The generated Vite config puts `classComponents()` first; the generated
Metro config sets `babelTransformerPath` to `@stackra/gen/metro-transformer`.

## Encore jobs and queues

### The engine tree, outside the source tree (ADR 0091, amendment of 2026-12-09)

A service's full run produces its engine tree (`isEngineOutput`): `encore.app`, `{ "id": "", "lang": "typescript" }`,
the generated services in `stackra-encore/<member>/` with the engine's copy of the compiled migrations, and the wiring
suite with its config (`.stackra/tests/encore-wiring.test.ts`, `.stackra/vitest.wiring.config.ts`). Gen never writes
it into the member, and `--check` never compares it:

| Run                                                         | Engine tree                                                      |
| ----------------------------------------------------------- | ---------------------------------------------------------------- |
| `stackra gen`, `stackra gen --check`, `generate(root)`      | not written anywhere                                             |
| `stackra gen --engine`, `generate(root, { engine })`        | written into the engine root (`writeEngineTree`)                 |
| `stackra dev` of a service on the engine, `--tier wiring`   | written into the engine root, and the engine starts there        |
| a member of an existing Encore app (below)                  | written into the member and committed, as before                 |

The engine root is `engineRootOf(member)` of `@stackra/runway/node`: `<cache>/apps/<workspace hash>/<member path>`
in the per-user engine cache (`$STACKRA_ENGINE_CACHE`, else `$XDG_CACHE_HOME/stackra/engine`, else
`~/.cache/stackra/engine`). `writeEngineTree` makes each folder that holds an engine file real and links every other
member entry beside it (`src`, `node_modules`, `.stackra/entry`, `package.json`, `tsconfig.json`, …), so the engine
resolves the member's `#` imports, packages and relative imports as if it ran in the member. It writes only changed
files, deletes an engine file a later run no longer produces and a link whose member entry is gone, and keeps the
engine's own `.encore/` and `encore.gen/`. The app id is always empty: the runtime runs locally with no hosted link
and keeps its own random local identity in the engine root's `.encore/` (plan items V13 and V2). Gen reads nothing
from the root runway for it.

What an older version wrote into the member (gen's files in `stackra-encore/`, its `encore.app`, the wiring suite
and config) is deleted by a write run and refused by `--check` (`engine_output_in_member`); a file there gen did not
write is kept and named in the warning `generated_folder_authored_file`. The repository check
`engine-output-committed` reports the same paths when they are tracked or untracked-but-unignored.

**Removed in 0.34.0 (BREAKING):** the engine block in the runway file is removed; delete `providers.encore` when
upgrading. A root runway (the `runway.yaml` beside `pnpm-workspace.yaml`) that still carries the block, empty or
filled, is refused with one error and one text, `runway_engine_block_removed`, by gen (for every service; `stackra
gen` at the root refuses it once), by `stackra validate --repository` (through the runway parser) and by the `stackra
dev` pre-flight. `service_app_missing` (`encore_app_missing`
before 0.34.0) is gone with the block.

Any run refuses an `encore.app` at the repository root (`service_app_stray`, ADR 0029): gen writes the only one
(STA-1322). The code was `encore_app_stray` before 0.34.0 (deprecated name: match both for one release); its text no
longer names the runtime's vendor (plan item A48).

### A member of an existing Encore app

A service whose folder sits inside an existing Encore app, an `encore.app` in a folder between the member and the
repository root (for example `services/encore.app` with members under `services/`), is a service of that app (ADR 0091,
amendment of 2026-11-30; STA-2932). Its full run then:

- writes no `encore.app` of its own: the app's own file is the only one. A member-root
  `encore.app` an earlier run wrote is deleted (`--check` reports it); an authored one is refused as
  `service_app_nested`.
- writes the app's `tsconfig.json` block of `compilerOptions.paths` between two `// stackra gen:` comment lines: every
  Stackra service member's package.json `imports`, the targets relative to the app. Encore's parser resolves `#`
  imports only through the app's root tsconfig `paths`. The rest of the file, comments included, stays the host's. An
  app without a tsconfig.json, without `compilerOptions`, or with a `baseUrl` other than `.` is refused as
  `host_app_tsconfig`. Where two members have a file at the same `#` path, the parser reads the first member's; at
  run time each member's own `imports` apply.
- refuses the member as `host_app_dependency_missing` while the app's package.json does not declare one of its
  runtime `dependencies`: Encore bundles the app from its folder and leaves installed packages external, so Node
  resolves them from the app folder at start. The fix names each package with the member's specifier.
- names every CronJob after the member, for every service: a cron action's derived id is
  `<member>-<cronJobId(key)>` (`memberCronJobId`), the stored schedules' tick `<member>-scheduler-schedules`
  (`schedulesCronJobId`); a locked or adopted id (`encore.crons`) still wins. A CronJob id is unique across the app,
  and two members that host one package (`@stackra/data-maintenance`, say) run the same cron keys. HTTP paths are app-wide too: two members that host a package exposing routes declare the same path, which Encore refuses when it parses the app; gen checks routes per member only, so host such a package in one member. The Encore copy of each migration also lets a role another database of the
  app created at the same moment pass (`unique_violation`), since Encore migrates the app's databases at once.
- treats `stackra-encore/`, `.stackra/entry/` and `.stackra/gen/` as committed output, written into the member (the
  one exception to the engine root, amendment of 2026-12-09), since Encore Cloud builds the
  app from git and runs no gen. `stackra gen --check` fails on a missing file there as on a changed one, on a
  leftover file in `stackra-encore/`, and on a drifted tsconfig block; a write run deletes the leftover. When git
  ignores any of these files, gen warns `runtime_output_ignored`. The app's hand-written services are never touched.

### Encore names are locked, and an existing app's names can be adopted

Every Encore resource a service's generated app declares is recorded in its manifest under `encore.resources`, one row
per resource with its kind, subject, name and declaring class: the service (the member key), the database (the
snake_case member key), each integration event topic (`<member>-event-<wire name>`) and queue topic
(`<member>-queue-<queue>`), each subscription (`<member>-<wire name>`, `<member>-relay`, `<member>-queue-<queue>`), each
CronJob (`<member>-<cronJobId of the action key>` and `<member>-scheduler-schedules`, STA-2932), each bucket (`<member>-<module>-<name>`), and,
for a service on the Encore cache driver and secret store, the cache cluster (`<member>-cache`), its keyspaces
(`<member>/cache-entries/:key`, `<member>/cache-sets/:key`) and each secret (its `@Secret` name). Each
name is locked like any identity: `stackra gen --check` fails with `identity_changed` when one changes, since Encore
would provision a renamed database empty and a renamed topic or subscription without its messages. A resource whose
subject changed too (a renamed event, action or member) is matched by its class. Keep the old name by adopting it
(below), or accept a new, empty resource with `@Renamed(<the locked name>)` on the class; a new event version is a new
topic and passes.

A service converted from an existing Encore app keeps that app's names and routes:

```ts
export default defineService({
  area: ApiArea.App,
  encore: {
    service: "reports",
    database: "reports",
    paths: { prefix: "/reports" }, // derived routes start here instead of /app
    topics: { "reports.digest.requested.v1": "report-digest-requested" },
    subscriptions: { "people.attendance.submitted.v1": "reports-attendance" },
    crons: { "reports.digest.send@1": "reports-digests" },
    cluster: { name: "acme", evictionPolicy: "allkeys-lru" }, // the CacheCluster, with the policy it runs with
    keyspaces: { "cache.entries": "reports/entries/:key" }, // exactly one :key segment
    buckets: { "reports.exports": "account-exports" },
    secrets: { REPORTS_API_KEY: "ReportsApiKey" }, // the Encore secret that holds the @Secret value
  },
});
```

Each map is keyed by the subject the manifest records (a wire name, `relay <wire name>`, `queue.<name>`, a locked action
key, `scheduler-schedules`, a bucket key, `cache.entries` / `cache.sets`, a `@Secret` name). A key that names no
resource of the service is refused
(`runtime_name_unknown`), a name Encore would refuse or a malformed path root is refused (`runtime_name_invalid`), and two
resources of one kind on one name are refused (`runtime_name_collision`). Write `encore` inline: gen reads
`stackra.config.ts` without running it, so `encore: NAMES` (a shared or imported constant) is refused
(`runtime_name_invalid`) instead of silently falling back to derived names. The same holds for the whole call: a
`defineService` argument gen cannot read as static data (a shorthand `{ encore }`, a spread such as
`{ ...BASE, database: "shop" }`, a call, `defineService(CONFIG)`, a call with a type argument) or an adopted name
written as a reference (`database: shopDb`, which would read back as its own text) is refused on the `defineService`
subject (`runtime_name_invalid`), never read as `{}`. Adopted rows carry `"adopted": true`. The
`adopted-encore-names` golden fixture converts a hand-written app and checks every name and route is unchanged.

An adopted cache cluster states the eviction policy the existing cluster runs with, because gen declares the cluster
with it: re-declaring an existing `noeviction` cluster (counters, rate limits, one-time codes) as a cache would let
Redis evict those keys. `cluster: { name: "acme" }` with no policy, or a bare `cluster: "acme"`, is refused
(`runtime_name_invalid`). The policy is locked on the manifest's cluster row next to the name, so a changed policy fails
`stackra gen --check` with `identity_changed`. Several services of one Encore app share one cluster by declaring it
once: one service adopts it with its policy (or the app's own code declares it, as `services/lib/cache-cluster.ts`
does), and every other adopts it as `cluster: { name: "acme", declared: "elsewhere" }`, which references it with
`CacheCluster.named("acme")`. Encore refuses a second `new CacheCluster` of one name ("cache cluster with this
name already defined"); the `encore-shared-cluster` golden fixture generates two services on one cluster.

A converted app often keeps keyspaces that are not caches (`IntKeyspace` counters, idempotency keys, one-time codes):
the `Cache` port has no counter, so they stay in the app's own code. List each beside the generated cache, keyed by any
subject but `cache.entries` / `cache.sets`, with its key pattern and the cluster it lives on:

```ts
encore: {
  cluster: { name: "acme", declared: "elsewhere" }, // the generated cache shares the app's evicting cluster
  keyspaces: {
    signup: { name: "tenancy/signup/:bucket/:key/:window", cluster: "acme", declared: "elsewhere" },
    codes: { name: "files/upload/:token", cluster: "acme-strict", declared: "elsewhere" }, // noeviction
  },
},
```

Gen writes no Encore code for them (the app's `new IntKeyspace(...)` stays where it is, on its own cluster), never
renames them and never refuses them as unknown, with or without the `encore` cache driver. Each is a manifest row with
`"declared": "elsewhere"` and its `cluster`; its key pattern is locked like any name (a change fails
`stackra gen --check` with `identity_changed`), while its cluster is recorded, not locked, so a keyspace can move to a
`noeviction` cluster, starting empty there. One on a generated subject, not `declared: "elsewhere"`, or with a key
pattern or cluster name Encore refuses is `runtime_name_invalid`; two keyspaces with one key pattern on one cluster are
`runtime_name_collision`. A string value still names only the generated keyspaces.

### Encore cache, secrets and buckets

A service's generated Encore app also declares the resources its runtime drivers run on, each only when it is used
(STA-2935):

| File                               | Written when                                              | Declares                                                                                              | Handed to (driver)                                                   |
| ---------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `stackra-encore/<member>/cache.ts` | runway sets `config.cache.driver: encore` in an environment | a `CacheCluster` (`allkeys-lru`, or an adopted cluster's own policy; `CacheCluster.named` when declared elsewhere), a `StringKeyspace` for entries and a `StringSetKeyspace` for sets | `provideEncoreCache` (`@stackra/cache/node`, the `encore` `Cache` driver) |
| `stackra-encore/<member>/secrets.ts` | runway sets `config.secrets.store: encore` in an environment | one top-level `secret("<name>")` per `@Secret` name of the manifest's `env` section            | `provideEncoreSecrets` (`@stackra/config`, the `encore` `SecretStore` driver) |
| `stackra-encore/<member>/buckets.ts` | the service has a `.bucket.ts` class                     | one `Bucket` per class, public for `BucketVisibility.Public`, never versioned                         | `provideEncoreBuckets` (`@stackra/filesystem/node`, the `provided` `EncoreBucket` driver behind the `encore_bucket` disk; `filesystem.encore.bucket` picks the bucket) |

```yaml
# services/reports/runway.yaml
environments:
  production:
    config:
      cache: { driver: encore }
      config.secrets: { store: encore }
      filesystem: { disk: encore_bucket, encore: { bucket: reports.exports } }
```

Secrets are declared only for the `encore` store because Encore refuses to deploy while a declared secret is unset: set
each value with `encore secret set` (or let runway sync it) before the first deploy. Every Encore call in these files is
a method call on the resource itself, the only usage Encore's parser accepts. The `encore-resources` golden fixture
covers all three, with adopted names.

A service's full run also refuses `queue_unprovisioned` when an environment under `environments` in its `runway.yaml`
has no `queues.<name>` entry for a queue its job actions run on (`default` aside, the shared pool), so a job never runs
on a queue without its visibility timeout and dead-letter queue. A member with no runway file or no environment is not
deployed, so nothing is refused (STA-1727).

A run that writes the Encore service files (`stackra-encore/<member>/`) refuses `service_side_effects_dropped` when the
member's package.json declares `"sideEffects": false`: those files import `./database` for its side effects, and the
flag lets Encore's bundler drop that import, so the service would boot with "no database url was provided". Delete the
field; a service is bundled as an app (STA-2794).

For a service, gen writes the first parts of the Encore app (ADR 0148): `.stackra/encore/<member>/cron.ts` holds one
`CronJob` per action whose `job` has a `cron` (its endpoint calls `SchedulerService.fire(<locked key>)` through
`app.handlers.run(call, { shed: false })`, so load shedding never drops a run Encore would not retry; ids by
`memberCronJobId`, which `encoreCronJobs(member)` also calls) and the stored schedules' minute tick; `.stackra/encore/<member>/queues.ts`
holds one Pub/Sub `Topic` and `Subscription` per queue its job actions name, registered as `queue.<name>` for a
broker-delivered queue driver, each delivery run through `QueueWorkerService.process`. Both reach the member through the
server app's `handlers`.

A queue's runway settings reach its subscription (STA-2050): the `ackDeadline` is the largest
`environments.<env>.queues.<name>.visibilityTimeoutSeconds` the service's `runway.yaml` gives the queue (at least one
second), because Encore reads a subscription's settings when it builds the app, so one value serves every
environment; with none set, Encore's default of 30 seconds applies. The target cloud may clamp the value to its own
range (Google Cloud Pub/Sub allows at most 10 minutes). Encore gives every subscription a dead-letter
queue once its retries run out, so `dlq: true` holds as it is, and `dlq: false` on a job queue is the warning
`queue_dlq_unsupported` (gen still writes). The jobs' own dead letters stay in `queue.jobs` either way.

A service on `@stackra/outbox` publishes its integration events through `outbox.publisher` (`broker` by default), which
hands them to `queue.broker.driver`. When an environment leaves that on `memory` (its default), the relay would give
each event to an in-process broker no inbox hears and delete the row, so a full run refuses the pair in `preview`,
`staging` and `production` and warns of it in `dev` (`outbox_broker_in_memory`, `checkEventBroker`, STA-3846). The
template's environments set `topic`, which the local service runtime serves in dev too.

`.stackra/encore/<member>/events.ts` holds one Pub/Sub `Topic` per integration event the manifest publishes, registered
under its `<module>.<name>.v<n>` wire name for the outbox's `broker` publisher. A service with a relay listener (the
webhooks relay, ADR 0260 decision 4) also gets `.stackra/encore/<member>/relay.ts`: one `Subscription` per integration
topic of the product, its own and every publishing service's beside it (`readPublisherManifests` fills
`MemberIR.publishers`), each delivery handed to `InboxService#receive`. No producer is edited to add the relay; a new
publishing service is heard on the relay service's next gen run. A service whose listeners take a
`#stackra/clients/<service>` event gets `.stackra/encore/<member>/subscriptions.ts`: one `Subscription` per consumed
event (named `<member>-<wire name>`) on the producer's generated topic, imported from its `events.ts` like the relay's,
each delivery handed to `InboxService#receive`, which runs the typed listeners; a wire name the service's relay already
hears gets none. A local listener of the service's own integration event gets one too, on its own topic from
`./events` (STA-1302), so a deploy on the broker driver still runs it once, after commit. The cross-service topic imports of `relay.ts` and `subscriptions.ts` are not yet checked by an Encore
build (STA-597). The manifest also locks each Integration's egress entry from its `baseUrl`: a fixed https
origin, or a `{field}` host kept as data with the credential-set fields it is filled from (`egress_invalid` otherwise),
and refuses a sequence outside `database/sequences/` (`sequence_misplaced`), a `@DocumentNumber` field whose sequence
is declared neither in the member nor in a dependency (`document_number_unsequenced`), and two cron actions with one
CronJob id (`cron_job_collision`). Effect tags are snake_case (`external_communication`). Each declared rule outcome
kind (`class X extends RuleOutcome({ key, label, params })`, `@stackra/rules`) is listed in `outcomes` as
`<module>.<key>` with its label and parameters, locked by class like a sequence. The boot connects the bound `HoldRegistry` and `SequenceTimeZone` and registers the legal-hold
subscriber; the wiring binds `SequenceService`, and `SettingsReader` with the market floor source, where injected.
A service that injects `RuleSetService` (`@stackra/rules/node`) gets the rules node without wiring it by hand: the
wiring binds it over `repositoryOf(Revision)` (content's revisions table) and the registrations write
`registerModelPartners([[RuleSetService, RuleSet]])`; the `RuleSet` and `Revision` entities come from the hosted
packages' entity lists. `MediaLibrary` is bound the same way over the `FileSystem` disk and `MediaConfig` (ADR 0465).

The wiring's driver tables hold the member's own drivers and, for every port its bindings reach (directly, through a
platform binding or through another driver's constructor), the declared package's table from that package's
manifest: each candidate (`memory`, `postgres`, `valkey`, ...) as a lazy import of its public entry, its constructor
tokens, the field that selects one, and a config row for each injected class the package's manifest lists in its
`config` section (STA-1297, STA-1308; never guessed from a `Config` suffix). So
`createTestingModule(X).useDrivers("memory")` finds the packages' memory drivers, and production finds the postgres
and valkey ones through the same rows. A package's `DriverRegistry` names stay its own augmentation. A
`Projection<Row>({ key })` class (`@stackra/database`) is a binding like a service: its
listeners and queries inject it.

## Encore database (stackra-250)

A service with a database (it declares `@stackra/database`, or a model is its own or a declared package's) gets
`stackra-encore/<member>/database.ts`: one `SQLDatabase` named after the member in snake case, whose `migrations` are
`./migrations` beside it, the committed Encore copy of the compiled `.stackra/migrations` (STA-2788), so Encore provisions the service's own logical database and role and applies
its migrations (ADR 0238 decisions 1 to 3, ADR 0159). `#stackra/boot` connects with `database.connectionString`, the read
replicas of `DATABASE_REPLICA_URLS` (comma-separated, set by runway where `readReplica` is on; none when unset), the
bound `DatabaseConfig`'s session `timeouts` and `pool` (with `DATABASE_POOL_MAX`, the instance's share of the runway
`poolBudget`, over its `max`, ADR 0473), and the hold, `StampSubscriber`, `AppendOnlySubscriber`, encrypted-fields and outbox writer
subscribers.
A model with a subscriber trait, own or a declared package's, adds its subscriber after `AppendOnlySubscriber`
(`traitSubscribers`): `TreeSubscriber` for `HasTree` (STA-1419), then
`ValidateOnFlushSubscriber` for `ValidateOnFlush` (STA-1410), so a row is checked in clear before it is sealed.

## Encore environment (STA-2844)

A service that runs `@stackra/app` from the generated server entry gets `stackra-encore/<member>/environment.ts`, which
hands Encore's `appMeta().environment` (name, type, cloud) to `providePlatformEnvironment` of `@stackra/app/server`.
That reads the running environment through the one reader (`readEnvironment` of `@stackra/config`) and settles
`STACKRA_ENVIRONMENT` before the app boots. Every generated Encore file imports `./environment` first, then
`./database` (`encoreSetupImports`). A v2 service with an authored `src/main.ts`, a package and an app get none.

Two full-pass refusals keep a service from booting a deployment as `dev` (`checkServerEnvironment`, STA-1571):

- `authored_main_environment`: a v2 service that runs `@stackra/app` from an authored `src/main.ts`. It would get no
  `environment.ts`, so nothing hands its platform to the reader and an unset `STACKRA_ENVIRONMENT` would read as `dev`
  there (an unbound audit trail, memory stores and dev sign-in allowed). Delete `src/main.ts` so gen writes the server
  entry (STA-344), or drop `@stackra/app`.
- `app_version_floor`: the installed `@stackra/app` is older than `APP_ENVIRONMENT_FLOOR` (`0.34.0`, the first release
  whose `./server` exports `providePlatformEnvironment`), so it cannot load the `environment.ts` gen writes. The floor
  is never above gen's own version (`generatorVersion`), since the `@stackra/*` packages are released together.

## Cross-app events (ADR 0511 decisions 11 to 19, STA-1910)

- **Consumer.** A listener of an event of a service read from a contract package is registered like a sibling's
  (`registerEventNames`, `registerListeners`) but gets no Encore subscription: the producer's relay posts each event to
  the service's generated inbox. Such a service gets `#stackra/inbox` (`InboundEventsController` on `/events/inbox`,
  which hands the method, headers and raw body to `RelayInboxService.receive` and answers its status with no body, a
  thrown error as 500) and `.stackra/encore/<member>/inbox.ts` (`api.raw`, exposed, `auth: false`, through
  `answerHttp`). `RelayInboxConfig` (`outbox.relay_inbox`) is bound with each pinned producer's manifest `relay.keys`
  (every environment) and its integration events' wire names; `environment` stays `STACKRA_ENVIRONMENT`. The boot
  connects `RelayInboxService`. A service without such a listener gets none of this.
- **Producer.** A service whose `runway.yaml` has an `events` block in an environment gets the manifest's `relay`
  section (per environment: the public keys, current first, and each subscriber's member and events, never its inbox
  origin), an `env` row for the signing key's secret name, `#stackra/events-relay` (`EventsRelayConfig` with every
  environment's block, the running one picked by `STACKRA_ENVIRONMENT`, `dev` when unset), the wiring of
  `CrossAppFanOut`, `CrossAppRelayService` and the Postgres `DeliveryDriver`, and the cross-app relay's `work` loop in
  the boot beside the outbox relay's (both skipped by `relay: false`).
- **Warning.** `client_event_unsubscribed`: the pinned contract of a listener's producer lists this service as a
  subscriber of that event in no environment (or has no `relay` section), so nothing reaches the listener. Gen still
  writes; the CLI prints it as `warning:`. Under `STACKRA_GEN_STRICT=1` it is a refusal instead, and the run writes
  nothing. An event the contract does not publish stays `client_event_unknown`.

## HTTP adapter, guards and health (STA-1385)

A service that declares `@stackra/app` gets `.stackra/encore/<member>/http.ts`: `answerHttp(request, handle)`, which
every generated raw endpoint answers through inside `app.handlers.run`. An `OPTIONS` preflight gets 204 and
`corsHeaders(request, CorsConfig)`; every other answer gets the same headers (`Vary` appended), and
`Cache-Control: private, no-store` when `apiCacheControl` forces it (ADR 0325 rule 22: a signed-in request or an
answer that sets a cookie). Whatever `handle` throws, and a run refused because the app is draining, is answered by
`answerFailure` (`@stackra/app/server`, STA-2048): a refusal with its kind's status and ADR 0140 envelope (a
`RateLimitedError` as 429 with `rateLimitHeaders`: `Retry-After`, `RateLimit-Limit`, `RateLimit-Remaining`,
`RateLimit-Reset`; ADR 0217, STA-1477), anything else reported once to `app.reporter` and answered
`500 { code: "internal", category: "internal", retryable: false, correlationId }`. The request's one `correlationId`
(`correlationIdOf`, over Encore's trace id) is on every error answer and on the report; no error reaches Encore's own
500. The wiring of such a
service binds `OriginGuard` and `CsrfGuard` with the `app.cors` and `app.csrf` config rows, and one binding per
`HealthIndicator` driver of a declared package (`@stackra/database/node`, `@stackra/cache`, `@stackra/queue`,
`@stackra/realtime`, `@stackra/filesystem`, `@stackra/search`) with its package config row, so `/readyz` checks them
with no hand wiring (`SERVER_CONTRIBUTIONS`). A service's own `Driver(HealthIndicator)` classes are bound the same
way, one binding each (`MULTI_BOUND_PORTS`), never a driver table config narrows to one driver, so `/readyz` runs
them beside the packages' indicators; that is how a service adds a readiness check, since gen owns the probe routes
(`probe_path_taken`, STA-2877). A package manifest's own config row, or a host override, wins over these
rows. The search indicator refuses an empty `search.health.table` when it is built, so a service with
`@stackra/search` names one. `AgentRuntime` is bound with `AiMeter` (over the outbox) and `DiscoveryService`.

On an app's browser with the panel, gen writes `registerResources({ "<module>.<model>": tree })` from the
`ui.resources` sections of the declared manifests (the first manifest that records a key wins) and
`resourceLabelKeys`, the `<module>::resources.<model>.<part>.<path>` keys the resource pages derive (title, columns,
filters, entries, sections, fields, steps; not relations or actions), for the catalogues.

### The probe routes (STA-3274)

Every app answers `GET /healthz` and `GET /readyz`: the owning service gets two more raw endpoints in its
`stackra-encore/<member>/api.ts`, `probeHealthz` and `probeReadyz` (`expose: true`, `auth: false`, in raw and typed
mode alike), which write the answer of the server app's own probe (`app.probe`, `answerProbe` of `@stackra/app`) as JSON
with `Cache-Control: no-store`:

| Route          | 200                   | 503                                                   |
| -------------- | --------------------- | ----------------------------------------------------- |
| `GET /healthz` | `{"status":"up"}`     | `{"status":"draining"}`, once a drain starts          |
| `GET /readyz`  | `{"status":"ready"}`  | `{"status":"not_ready"}`, a check is down or draining |

The readiness body names no dependency: the runtime runs the health checks single-flight, reuses a round for a
couple of seconds and reports the down checks' names to the error reporter only, once each time the set of down
checks changes. A probe runs outside `answerCall`,
`handlers.run` and the request guards, so a draining app still answers its liveness probe and no guard refuses the
platform's checker. `/readyz` is the exact path runway's verify polls after a deploy (`<origin>/readyz`, status code
only).

Paths are unique within one runtime app, so the owner is chosen per app (`probeOwnerOf`, read by `probeOwnership`):

1. a standalone service (its own app, `encore.app` at its root) always serves its own probes, however many services
   the repository has;
2. the members of one host app (an `encore.app` above them, see "A member of an existing Encore app") share one path
   space, so only the first member by path serves them;
3. the root runway's `probes.service` hands a host app's routes to another of its members, by member key (snake case,
   as gen derives it from the folder):

```yaml
# runway.yaml (root)
probes:
  service: billing
```

The key applies to the host app that holds that member (a host app inside a package folder included); any other host
app keeps its first member. A key that is no host-app member (a standalone service's included) is refused as
`probe_service_unknown` (in a repository with no host app the fix is to delete the key), and a key members of two host
apps share as `probe_service_ambiguous`, on every service's run, with nothing written. A package, an app, a worker or
a v2 service (authored `src/main.ts`) never serves them.

A route that already sits on `/healthz` or `/readyz` (a trailing slash included) in the owner's app is refused as
`probe_path_taken`, naming the file: the owner's own actions, queries and controllers (adopted routes included,
`checkProbePaths`), and in a host app the other members' endpoints (their manifests and committed endpoints files,
controllers included) and the hand-written services' own source (each folder with an `encore.service.ts`; `.ts`,
`.tsx`, `.mts`, tests left out; `probePathsInHost`). Move it to another path. Files outside those (a client, a test, a
script) are never read. The hand-written match is textual: a path held in a constant (`path: HEALTH`) is not seen by
gen and meets the runtime's own duplicate-path refusal at build time instead.

## Call options from a request (design, ADR 0472)

A service gets `.stackra/encore/<member>/encore.service.ts` (`export default new Service("<member>")`, so the folder
is one Encore service) and, when it has an own action or query with an endpoint, a controller or a webhook
Integration, or owns its app's probe routes (see "The probe routes" above), `.stackra/encore/<member>/api.ts`:
one `api.raw()` per such manifest entry (and one per own `Controller`, method `*`, its `path`), named by its
camel-cased key and version (`shop.order.cancel@1` is `shopOrderCancelV1`), with the entry's derived `method` and
`path`, `expose: true` and `auth: false` to Encore (STA-2577). Every adapter is raw and calls the one helper,
`answerCall` of the generated `http.ts`, so the edge signature covers the exact body bytes, which a typed `api()` never
sees. `answerCall` hands the request to `serveGuardedCall` of `@stackra/app/server`, in a fixed order: the body is read
once under `HttpConfig.maxBodyBytes` (1 MiB by default; larger is 413 before any guard); every `RequestGuard` runs over a
request with those bytes (`app.handlers.guard`); the caller is authenticated, where an `Authorization` header is verified
by `CallAuthenticator` (built per call over the call's container; a bad one is 401, never anonymous) and no header is the
anonymous actor `{ kind: ActorKind.Anonymous, id: mintPublicId("anon") }` only for an entry whose `actors` list
`ActorKind.Anonymous` (manifest `anonymous: true`, STA-2025), else 401; the input is parsed (the JSON body, or the query
string for GET and DELETE, then the path parameters, which win); the call runs as `new ActionPipeline(container)
.execute(<class>, input, { actor })`, which validates the input. A guard or authentication failure is one generic 401 or
403 (`request_refused`) naming no check; a refusal of the call is its kind's status with its envelope and correlation
id; a rate limit is 429 with its back-off headers; any other error is reported and answered 500 `internal` through
`answerHttp`. A controller skips input parsing, runs `container.get(<class>).handle(request)` and is
reachable without a credential (it is raw: its own login or callback logic), behind the same guards. A service that
receives provider webhooks (an own or hosted Integration with `webhooks`) gets two adapters per Integration around the
generated `InboundWebhooksController` (`#stackra/webhooks`): `/webhooks/<module>/<name>` (the platform account) and
`/webhooks/<module>/<name>/:connectionId`, method `*`, named `webhooks<Module><Name>` and
`webhooks<Module><Name>ByConnection`; each states `credentials: "ignore"`, so a provider's own `Authorization` header
(Tamara's JWT) reaches the receiver unverified by `CallAuthenticator` and the call runs anonymous (STA-1955). There is no
`/webhooks/*rest` route per service, which two services of one app would both claim. No adapter is
written for an entry with no endpoint or a hosted package's entry (its manifest does not name the files of its schemas,
the limit `registerActions` has). The manifest build refuses a route whose path parameter is no field of the input
(`endpoint_param_unbound`), such as `x.get` with no `xId`. No `auth.ts` or `Gateway` is written: no endpoint uses
Encore's auth handler. A service that declares `@stackra/app` binds `JsonWebKeys` to `oidc` with `BearerConfig` by
default; one that also declares `@stackra/identity` binds `ServicePrincipals` to identity's `config` driver, which
reads the callers it accepts from `identity.service_principals` (runway renders the list per receiving service), and
with an empty list, or no `ServicePrincipals` driver bound, every service token is refused and user tokens still pass. A service
bearer with the user's own token in `Stackra-On-Behalf-Of` is that service acting for the user (`onBehalfOf`), in the
user's tenant; a forward beside a user bearer, of a service token, or for another tenant than the service's is refused
(all inside `CallAuthenticator`, ADR 0209 amendment of 2026-11-07). An issuer outage stays its own error. Still waiting:
the rest of `CallOptions`.

**Typed mode (STA-2934, ADR 0237 note).** A service hosted in an Encore app that brings its own auth handler opts in
with `defineService({ encore: { endpoints: { mode: EncoreEndpointMode.Typed, actor: { from, name } } } })`. Each
action and query is then `api<Input, Output>({ method, path, expose: true, auth })`, `auth: true` unless its actors list
`ActorKind.Anonymous`, typed by wire types gen writes into the same `api.ts` from the manifest's JSON Schemas (an object
schema is an interface named by its class; an enum a union alias; a date or public id a `string`; a field optional
unless required; two schemas of one class name are named with their module first). Neither the wire types nor the
endpoints carry a comment before them, since Encore prints one in `encore gen client`. Each endpoint calls `answerTyped`
of `http.ts`: the request Encore received (`currentRequest()`, no body) runs through every `RequestGuard`, the actor is
the app's verified auth data (`getAuthData()` of `~encore/auth`; the service's `tsconfig.json` maps `"~encore/*": ["./encore.gen/*"]`, as Encore's bundler needs, and gen refuses a typed service without it, `typed_endpoint_tsconfig_path`) through the named `actor` function (or the auth data's
own `actor` field when none is named), its tenant included, the path parameters win over the parsed input, and
`serveTypedCall` of `@stackra/app/server` runs the pipeline. A guard refusal or a call with no actor is the generic
`request_refused` (401 or 403); an anonymous call is a new visitor only where the entry lists the anonymous actor; an
actor whose tenant differs from the edge-signed one is 403; a refusal of the call is thrown as Encore's `APIError` with
the code from `ENCORE_ERROR_CODES` and the envelope as its details. Each endpoint answers `<Output>Answer`
(`NoContentAnswer` for no output): its output plus `cacheControl: Header<"Cache-Control">`, which `answerTyped` sets,
so Encore sends `private, no-store` on every authenticated answer (ADR 0325 rule 22) and `no-store` on an anonymous one.
No user token is held for forwarding, and an
edge-signed body is refused (Encore parsed it). Controllers stay raw. Gen refuses what a typed endpoint cannot carry:
`typed_endpoint_stream`, `typed_endpoint_shape` (a schema no manifest holds, or a non-object input or output),
`typed_endpoint_query_shape` (a GET or DELETE field that is an object or a list of objects),
`typed_endpoint_reserved_field` (an output field named `cacheControl`), `service_endpoints_invalid`
and `endpoint_actor_unresolved` (`checkEncoreEndpoints`). The `typed-endpoints` golden is the reference output.

A typed call fails closed on an API key: `answerTyped` hands the auth data to `serveTypedCall`, which refuses with the
generic 403 an `api_client` actor or auth data holding `call`, `credential`, `scopes` or `sandbox`
(`TYPED_KEY_FIELDS`), or a field the service lists in `encore.endpoints.actor.keyFields` (`["apiKeyId"]`), since a
typed endpoint cannot carry a key's scopes or sandbox flag. The `~encore/*` path is read from `tsconfig.json` as JSONC
(`parseJsonc`), so a commented-out entry does not count.

Typed-service checklist:

- Name the actor function, and in `keyFields` every auth-data field the host's auth handler marks an API key with.
- Keep `OriginGuard` and `CsrfGuard` wired when callers sign in with a cookie: Encore parses a `text/plain` body as
  JSON, so a cross-site form post reaches a typed endpoint, and only those guards refuse it.
- Map `"~encore/*": ["./encore.gen/*"]` in the service's `tsconfig.json`.
- Expect no `Cache-Control` on a refusal (an `APIError`); every successful answer carries one.

The full `CallOptions` of an endpoint come in two parts and nothing else: the verified facts from the credential
(`actor`, then `scope`, `device`, `origin`, `sandbox`, `assurance`; ADR 0098, never a header or the body) and the
header-borne values the pipeline checks itself, lifted by `requestCallOptions(request)` of `@stackra/actions`:
`Idempotency-Key` onto `idempotencyKey` (the idempotency step, ADR 0138) and `Stackra-Consent` onto `consentSnapshot`
(verified by `ctx.consent()`, ADR 0472). The header names are `CALL_HEADERS` of `@stackra/actions/contracts`. The raw
adapters now hold the `Request` (`serveGuardedCall` passes it to the call), so lifting these headers is the next step.

The `scope` comes from the scope step of `serveGuardedCall` and `serveTypedCall` (`@stackra/app/server`), which every
generated endpoint (raw and typed) hands its `container`, for a signed-in user, agent or service before the call
(STA-3274): @stackra/scope's chain, run in a session over
the caller's grants, answers the verified token's scope, the caller's one granted scope, or the `X-Scope-Path` the
client chose inside a grant, and refuses `scope_unresolved` (403) otherwise. The wiring binds that chain and IAM's
`GrantedScopes` in a service that declares `@stackra/iam` and `@stackra/scope` (ADR 0327, amendment of 2026-12-05).

```ts
await pipeline.execute(X, input, { actor, ...requestCallOptions(request), ...call }); // call: the served options
```

The emitter calls the function instead of writing header reads into each endpoint, so a new header-borne option is one
change in `@stackra/actions` and no gen change; adding it adds no pipeline step (ADR 0138).

## Client tools (ADR 0490, STA-1631)

For an app, `emitClientTools` writes `.stackra/gen/client-tools.ts` (`#stackra/client-tools`): the app key, a hash and one
L0 row per tool the agent may call to change the viewer's screen, grouped by declaring module. Rows come from the
routes (`navigate.<route>`, input the `:param` segments), the panel resources of the dependency manifests' `ui.resources`
(`<resource>.list.open`, `.list.filter`, `.list.sort`, `.list.select`, `.view.apply`, `.record.open`), every placed action
that is a tool (`<resource>.<verb>.prefill`), `ui.theme|mode|density.preview` for an app declaring `@stackra/theming`,
`tour.start|next|stop` once the app declares a `tour`, and `ui.point` at the `anchor="..."` keys. `ai: false` on a route,
a resource tree or a placement opts out; `defineApp({ ai: false })` opts the app out. Refusals: `client_tool_collision`,
`prefill_tool_off`, `anchor_undeclared` and `context_record_not_public_id`. Anchors are read by `readAnchors` (a text scan).

## Public SDKs

An action or query marked `public: true` (OS ADR 0039 d2; Stackra ADR 0217, 2026-10-26 note) is written to the
manifest as `public`; one with no endpoint is refused (`public_without_endpoint`). `emitSdks` writes, for a service or
app with a public entry, `.stackra/sdks/typescript/index.ts` (typed from the reachable schemas),
`.stackra/sdks/python/<member>_client.py` (standard library) and `.stackra/sdks/php/<Member>Client.php` (no
dependency): one method per public entry, with the bearer token, `Stackra-Version` and `Idempotency-Key` headers and
the ADR 0140 envelope as `ApiError`. Each client requests the base URL without its trailing slashes plus the endpoint
path, so a path prefix (`https://example.com/api`) is kept. Every write sends `Idempotency-Key`: the caller's, else a
UUID v4 the client generates once per call before the request (ADR 0136 decision 3); a `GET` sends none. Only public
entries are ever written; packaging and publishing are the release pipeline's.

## Golden snapshots (STA-1320)

`__golden__/` holds one fixture workspace per member kind (service, package with drivers, app with clients, docs
app, consumer of another service's manifest, package lang) and one per whole-run refusal, each with its committed
expected output. `src/node/__tests__/golden.test.ts` runs gen over them and diffs. Refresh deliberately, on ci-box:
`UPDATE_GOLDEN=1 pnpm --filter @stackra/gen exec vitest run src/node/__tests__/golden.test.ts`. Layout and fixtures:
`__golden__/README.md`.

## The Expo config (ADR 0295 decisions 2 to 5)

An app whose `defineApp` lists `Target.Ios` or `Target.Android` gets `.stackra/app.config.ts` and a gitignored root
`app.config.ts` that re-exports it, since the Expo CLI reads only the member root. `readAppDefinition` reads the
`defineApp` argument as static data (`staticLiteral`, never by running it) and the brand kit's alternate icon sets,
one PascalCase folder each under `assets/app-icons/<Name>/` holding `app-icon-ios-1024.png` and
`app-icon-android-foreground-1024.png`.

The smallest design of the sections, until `AppDefinition` types them (STA-339):

```ts
export default defineApp({
  targets: [Target.Ios, Target.Android],
  area: ApiArea.App,
  name: "Acme",
  scheme: "acme",
  ios: { bundleId: "com.acme.app", supportsTablet: true },
  android: { package: "com.acme.app" },
  // The Expo config minus the owned keys: passed through as written.
  expo: {
    orientation: "default",
    ios: { config: { usesNonExemptEncryption: false } },
    plugins: ["react-native-bottom-tabs"],
  },
});
```

| Gen writes                                                                      | From                                                                                                       |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `name`, `slug` (the scheme), `scheme`, `version`                                | `defineApp` and the package version                                                                        |
| `ios.bundleIdentifier`, `ios.supportsTablet`, `android.package`                 | `ios.bundleId`, `ios.supportsTablet`, `android.package`                                                    |
| expo-localization `supportsRTL`, `supportedLocales`                             | `I18nConfig.locales` and `rtl` (the host override, else the base defaults)                                 |
| `ios.associatedDomains: ["webcredentials:<host>"]`                              | an https `IdentityConfig.issuer`, when the app declares `@stackra/identity`                                |
| expo-widgets `groupIdentifier: "group.<bundleId>"`, `NSSupportsLiveActivities`  | the app declaring `expo-widgets`                                                                           |
| expo-alternate-app-icons, one entry per icon set                                | `assets/app-icons/`; the background is the section's `android.adaptiveIcon` colour                         |
| `@stackra/native-share`, `@stackra/native-spotlight`                            | the app declaring the package                                                                              |
| expo-location (when in use only), expo-media-library, expo-local-authentication | their text from the base locale's `permissions` namespace (`location`, `photos`, `save_photos`, `face_id`) |

Owned plugins follow the section's own, in that order, and each is written only when the app declares its package.
Refusals: `expo_owned_key` (the `expo` section sets an owned key or lists an owned plugin), `expo_identity_missing`,
`expo_permission_text_missing`, `app_icon_drift` (the host's `AppIconConfig.icons` differ from the icon sets: gen
checks the override rather than writing into `src/`), `app_definition_not_static`, and `shim_authored` for an authored
`app.json` or `app.config.ts` at the root. Not yet: applying `expo.extend.ts`, a per-environment issuer from runway
(the passkey domain comes from the override's literal), and the permission text of the other locales.

## On Cloudflare Workers (ADR 0542)

When an environment of a service's `runway.yaml` sends the services kind to `cloudflare-workers`, discovery sets
`MemberIR.workers` (`readWorkerTarget`) and `generateMember` adds the Workers target beside the engine output
(`emitWorkerFiles`); a service no environment sends to Workers gets exactly the files it got before.

| File                                  | Emitter                    | What it holds                                                                      |
| ------------------------------------- | -------------------------- | ---------------------------------------------------------------------------------- |
| `.stackra/gen/wiring.worker.ts`       | `emitWiring(ir, "worker")` | the wiring with the candidates `isWorkerLoadable` keeps                            |
| `.stackra/gen/boot.worker.ts`         | `emitWorkerBoot`           | the engine boot's connects, with `HyperdriveDatabaseDriver.connect` and no loops   |
| `.stackra/worker/routes.ts`           | `emitWorkerRoutes`         | one `WorkerRoute` per row of `encoreAdapterTargets`, the engine's `execute` bodies |
| `.stackra/worker/stackra-worker.json` | `emitWorkerFacts`          | the `WorkerBuildFacts` Runway renders the wrangler bindings from                   |
| `.stackra/entry/worker.ts`            | `emitWorkerEntry`          | `export default createWorkerService(wiring, { ... })` and the Durable Objects      |

Which Workers driver a service selects is read from its Runway values in its Workers environments
(`workerConfigValues`), against two tables: `WORKER_DURABLE_OBJECT_CLASSES` and `WORKER_RESOURCE_BINDINGS`. Adding a
Workers driver is a row there. A `./node` driver stays a Workers candidate only when it declares
`Driver(Port, { runtimes: ["node", "worker"] })`, which the manifest records on its class (`runtimes`). The other way
round, a package's `./worker` driver is a candidate of the Workers wiring only: the engine wiring of a service, which
Node runs, leaves it out, because a Workers entry imports `cloudflare:workers` (STA-2877).

A production driver a Worker cannot load refuses the run instead of being dropped quietly: the refusal
`worker_driver_not_loadable` names the port and the driver when the engine's default (a follow-the-system or forced
driver) or only driver for a port is not worker-loadable, when Runway's config of a Workers environment selects such a
driver, when the filter narrows a choice the engine leaves open to one driver (a `memory` store in production), or when
the engine binds a port the Worker cannot. Gen then writes nothing.

Some ports name why in the refusal (`WORKER_PORT_GAPS`). `KmsClient` is not available on Workers in this release (its
`aws_sdk` driver signs with the runtime's cloud role). `KeyProvider` runs on Workers on its `secret` driver only (ADR
0188, amendment of 2026-12-08: a Secrets Store root key wraps the tenant data keys with Web Crypto). For such a port,
gen also refuses a Workers environment that does not select that driver (`worker_driver_not_loadable`, reason
`unset`, or `other` for a driver the Worker loads but must not take: `TenantDataKeyStore` takes `postgres` only, never a
per-isolate `memory`), and one whose Secrets Store refs do not list the secret the driver reads (`worker_secret_not_in_store`,
`STACKRA_TENANT_ROOT_KEYS` by default); the facts list that secret, so Runway binds it from the Secrets Store.

## Not here

Per-target outputs land with the target that owns them: an app's browser clients, navigation trees and the `keys` `toRoot` takes,
panels, resources and widgets, flags, settings pages, the typed `#stackra/migrations` ids, the rest of the Encore app (the server entry
hands `boot` to `createApp`, whose `EventBus` and `InboxService` connects make the relays and typed subscribers receive), the Vite, Metro, Wrangler and electron-builder configs, and the worker and desktop main
entries. The per-kind registrations of actions, permissions, roles, policies, listeners, extensions, workflows,
buckets and segment subjects come with those targets too.
