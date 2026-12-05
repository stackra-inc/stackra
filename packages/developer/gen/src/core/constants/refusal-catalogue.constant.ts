/**
 * Stackra file contract:
 * Purpose: `REFUSAL_CATALOGUE`, the one source of truth for every code `stackra gen` can refuse or warn with: for each
 *          code a one-line summary, the cause, the fix in plain words a developer or an agent can act on, its phase and
 *          its severity. `GenError.code` is typed as a key of this map, so a code cannot be emitted without an entry;
 *          `refusalDocument()` publishes it as `@stackra/gen/refusals.json`, the docs page `/build/refusals` and the
 *          `refusal_explain` tool of `stackra mcp` (STA-3294 question 8).
 * Boundary: data only, sorted by code. An emit site still prints its own message and fix, which name the subject;
 *           an entry is the general explanation behind the code. Adding a code means adding its entry here, then
 *           running `stackra refusals` (which rewrites the JSON and the page) in the same change; removing a code
 *           removes its entry. The refusal-catalogue test keeps the text safe to render (no MDX syntax) and the
 *           runtime vendor's name out of the prose: it may appear only inside a backticked literal the user types
 *           (a config key such as `encore.endpoints`, a command such as `stackra encore:prepare`), so a fix carries
 *           exactly what the terminal prints. The test also holds `staged` equal to `STAGED_REFUSAL_CODES` and
 *           `warning` equal to the codes emitted as warnings, and reads gen's source (its syntax tree, comments
 *           left out) for an emitted code with no entry and for an entry no source emits.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 22: every refusal has a code, a position and a fix); ADR 0231 (snake_case
 *                     machine codes); STA-340 (warnings and the staged refusals); plan item A48 (refusal prose never
 *                     names the service runtime's vendor; literal keys and commands the user types are kept); STA-3294 question 8 (the published refusal catalogue).
 */
import type { RefusalEntry } from "#core/types/refusal-entry.type";

/** Every gen refusal and warning code, with what it means, why it fires and how to fix it. */
export const REFUSAL_CATALOGUE = {
  action_cache: {
    summary: "An action declares `cache`, but an action's answer is never cached.",
    cause:
      "A class of kind action sets the `cache` option in its declaration. Only queries can be cached.",
    fix: "Remove `cache` from the action, or move the read into a query.",
    phase: "check",
    severity: "refusal",
  },
  action_handle_signature: {
    summary: "An action or query has a missing or unreadable `handle` signature.",
    cause:
      "The class has no `handle` method, or its first parameter is not a schema class of this member, or its return type is not `Promise` of a schema class of this member (a replica page or a stream return type is also accepted).",
    fix: "Declare `async handle(input, ctx)` with the input and output typed as Schema classes from the member's `schemas/` folder and a return type of `Promise` of the output class.",
    phase: "discover",
    severity: "refusal",
  },
  action_risk_below_write: {
    summary: "An action uses a permission rated below L2, but an action writes.",
    cause:
      "The permission an action resolves to (its written `permission` option, or the static named after its key) is declared at L0 or L1 in the Permissions class. Every write must be at least L2, so no agent runs one unapproved.",
    fix: "Raise the static to `Permission.L2` (L3 for money, L4 for access, deletion or customer sends). A query that shares the permission and must stay a read takes its own read permission.",
    phase: "check",
    severity: "staged",
  },
  action_without_workflow: {
    summary: "An action reaches past its own module but starts no workflow.",
    cause:
      "An action depends on a client of another service, the outbound port, or a service in another module, and none of its declared workflows is started. This is reported as a warning, not a refusal.",
    fix: "Move the cross-boundary work into a workflow and start it with `ctx.run` from the action, so a later failure can compensate.",
    phase: "check",
    severity: "warning",
  },
  addition_base_source: {
    summary: "A model addition imports its base model from source instead of a released package.",
    cause:
      "The base class named in `ModelAddition` is imported through a relative path or a `#` alias, so it lives in this member's own source rather than in another product's released package.",
    fix: "Import the base model from the base product's released client package.",
    phase: "check",
    severity: "refusal",
  },
  addition_key_collision: {
    summary: "Two model additions nest their fields on the same base model under one wire key.",
    cause:
      "An addition in this member and another addition (in this member or in a hosted dependency's manifest) extend the same base model from modules with the same key, so both would nest under the same wire name.",
    fix: "Declare one addition per base model in a module, or move one of them to a module with another key.",
    phase: "check",
    severity: "refusal",
  },
  addition_target_missing: {
    summary: "A model addition names no base model, or its base is not in any released manifest.",
    cause:
      "The addition class has no base written in `ModelAddition`, or the base it names is not declared by the manifests of the package it is imported from or of the member's dependencies.",
    fix: "Write `extends ModelAddition(Base)` with the base product's released model. Build against a base version that has the model, or remove the addition.",
    phase: "check",
    severity: "refusal",
  },
  anchor_undeclared: {
    summary: "A page refers to an anchor that no component declares.",
    cause:
      "Something in the member points at a UI anchor by key, but no component carries a matching `anchor` attribute, so the `ui.point` tool has no such target.",
    fix: "Put `anchor` with that key on the component it should point at, or change the reference to an anchor a component already declares.",
    phase: "emit",
    severity: "refusal",
  },
  app_definition_not_static: {
    summary: "The `defineApp` argument in `stackra.config.ts` is not static data.",
    cause:
      "gen reads the argument of `defineApp` without running the file, and it found something it cannot evaluate, such as a spread, a call, a shorthand property or a computed key.",
    fix: "Pass one object made only of literals and enum cases to `defineApp`, with no spread, call, shorthand or computed key.",
    phase: "discover",
    severity: "refusal",
  },
  app_icon_drift: {
    summary: "The icon list in `AppIconConfig` differs from the icon sets in `assets/app-icons`.",
    cause:
      "The `icons` default of the host's `AppIconConfig` (compared without regard to order) does not list the same icon sets as the ones found under `assets/app-icons`.",
    fix: "Override `icons` in the host's `AppIconConfig` (`src/config/app-icon.config.ts`) with the names gen prints, or add or remove the icon set so both agree.",
    phase: "emit",
    severity: "refusal",
  },
  append_only_not_revoked: {
    summary: "An `AppendOnly` model has no migration that revokes UPDATE on its table.",
    cause:
      "The model carries the `AppendOnly` trait and its module has migrations, but none of the compiled migration steps revokes UPDATE on the model's table, so a native or raw write could still change rows.",
    fix: "Call `t.appendOnly()` on the model's table in a new migration, inside its `schema.table` block.",
    phase: "manifest",
    severity: "refusal",
  },
  approval_actor_not_allowed: {
    summary: "An action declares approval for an actor kind that approval may not gate.",
    cause:
      "An action with `approval` lists in `actors` a kind other than user, agent and external agent, or lists actors gen cannot read as constants.",
    fix: "Limit `actors` to `ActorKind.User`, `ActorKind.Agent` and `ActorKind.ExternalAgent`, or remove `approval`.",
    phase: "check",
    severity: "refusal",
  },
  approval_condition_dependency: {
    summary: "An approval condition takes a constructor dependency, which it may not.",
    cause:
      "A class of kind approval condition declares constructor dependencies. A condition receives everything it needs as arguments.",
    fix: "Remove the constructor. The `needed` method receives the limited settings reader as its third argument.",
    phase: "check",
    severity: "refusal",
  },
  approval_condition_reads_unmarked: {
    summary: "An approval condition reads a setting that is not marked for approval.",
    cause:
      "The keys listed in the `reads` static of an approval condition include a setting that is not declared with the `approval` option set to true in `@Setting`, so a threshold could be lowered without a second person.",
    fix: "Set the `approval` option to true in `@Setting` on each key read, or read a different key.",
    phase: "check",
    severity: "refusal",
  },
  approval_credential_input: {
    summary: "An action with approval takes an input that holds a credential field.",
    cause:
      "An action declares `approval` and its `handle` input shape, or a schema nested in it, has a field classified as credential. A parked request would keep the secret until someone decides.",
    fix: "Take the credential out of the input and pass a connection id instead, or remove `approval`.",
    phase: "check",
    severity: "refusal",
  },
  approval_not_constant: {
    summary: "An approval option is written in a form gen cannot read as a constant.",
    cause:
      "The `approval` option of a declaration uses an expression gen cannot evaluate statically, so the approval checks could not run.",
    fix: "Write `approval` as `true` or as an object of constants and class references.",
    phase: "check",
    severity: "refusal",
  },
  approval_on_query: {
    summary: "A query declares approval, but a query changes nothing to approve.",
    cause:
      "A class of kind query sets the `approval` option. Approval gates a change, and a query only reads.",
    fix: "Remove `approval` from the query, or make it an action.",
    phase: "check",
    severity: "refusal",
  },
  approval_window_too_long: {
    summary: "An approval window is longer than the 30 day maximum.",
    cause: "The `expiresAfter` duration in the `approval` option of an action is above 720 hours.",
    fix: "Write an `expiresAfter` of at most `720h`.",
    phase: "check",
    severity: "refusal",
  },
  builder_impure: {
    summary: "A resource builder member throws when gen runs it on a fresh builder.",
    cause:
      "To record a resource's tree, gen runs its `table`, `views`, `form`, `infolist`, `relations` and `actions` members on a fresh builder, and one of them threw, usually because it reads `this` or a dependency.",
    fix: "Make these members read only their argument, never `this` or a dependency, so they run on a fresh builder.",
    phase: "discover",
    severity: "refusal",
  },
  call_isolation_missing: {
    summary: "A service owns tenant rows but has no driver that isolates its calls per tenant.",
    cause:
      "The service owns tenant-scoped rows, but it declares no own `CallIsolation` driver and none of its declared packages ships one. Its calls would run outside the tenant transaction, and the row-level policy would refuse every write. While the check is staged it is a warning, and it becomes a refusal when gen runs strict.",
    fix: "Add `@stackra/tenancy`, with `@stackra/database` and `@stackra/scope`, to the service's dependencies in `package.json`, so gen binds its call isolation driver.",
    phase: "check",
    severity: "staged",
  },
  client_dependency_missing: {
    summary: "A generated service client imports a package the member does not declare.",
    cause:
      "A file under the generated clients folder imports a `@stackra/*` package that is missing from the member's `package.json` dependencies, so the client could not resolve it.",
    fix: "Add the named package to the dependencies in `package.json` (with `catalog:stackra` or `workspace:*`), install, and run `stackra gen` again.",
    phase: "emit",
    severity: "refusal",
  },
  client_event_unknown: {
    summary: "A listener subscribes to an integration event the other service does not publish.",
    cause:
      "A listener's `handle` method takes an event imported from a consumed service's client, and that service's manifest lists no integration event with that class name.",
    fix: "Import an integration event that the service declares, or run `stackra gen` in that service first so its manifest lists the event.",
    phase: "emit",
    severity: "refusal",
  },
  client_event_unsubscribed: {
    summary:
      "A listener handles an event whose producer does not list the service as a subscriber.",
    cause:
      "A listener handles an event of another service's contract, but the pinned contract of that service lists this service as a subscriber of the event in no environment. This is reported as a warning, so gen still writes.",
    fix: "Add the service and the event under `events.subscribers` in the producer's `runway.yaml`, release its contract, and bump the contract version in this service.",
    phase: "check",
    severity: "warning",
  },
  client_name_mismatch: {
    summary: "A constructor parameter has the wrong class for a service client import.",
    cause:
      "A class injects a dependency imported from the clients entry of a service, but the injected class is not the client gen derives for that service.",
    fix: "Type the constructor parameter with the client class name gen prints for that service.",
    phase: "emit",
    severity: "refusal",
  },
  client_service_unknown: {
    summary: "A client import names a service whose manifest gen cannot find.",
    cause:
      "A class injects a client, or a file imports from the clients entry, of a service, and no committed `stackra.manifest.json` of that service is visible to this member.",
    fix: "Run `stackra gen` in that service beside this member, or add its contract package as a dev dependency through the catalog; also check the service name in the import.",
    phase: "emit",
    severity: "refusal",
  },
  client_tool_collision: {
    summary: "Two client tools get the same model-facing name.",
    cause:
      "Two derived client tools (from routes, resources or panels) map to one tool name once the key is converted to the name the model sees.",
    fix: "Rename one of the routes or resources, or opt one out of the tool list with `ai: false`.",
    phase: "emit",
    severity: "refusal",
  },
  command_collision: {
    summary: "Two commands or aliases use the same name.",
    cause:
      "A command name or alias is declared by two command classes, whether both are in this member or one comes from a hosted package's manifest.",
    fix: "Rename one command or alias, or stop hosting the package that declares it.",
    phase: "check",
    severity: "refusal",
  },
  connection_partner_ambiguous: {
    summary: "A subclassed connection matches more than one integration.",
    cause:
      "A connection that extends another connection is paired with the integration named after it (the connection name with `Connection` replaced by `Integration`), and gen found more than one integration with that name in the member.",
    fix: "Keep one integration with that name in the member, or rename the connection after the integration it serves.",
    phase: "discover",
    severity: "refusal",
  },
  context_record_not_public_id: {
    summary: "A route's page context record is not a path parameter typed as a public id.",
    cause:
      "A route sets `context.record`, but its `param` is missing, is not a parameter of the route path, or the matching field in the route's `params` shape is not typed `PublicId`.",
    fix: "Name a path parameter in `context.record.param`, and type that field `PublicId` with its prefix in the route's `params` shape.",
    phase: "emit",
    severity: "refusal",
  },
  credential_field_not_encrypted: {
    summary: "A field classified as credential is not encrypted.",
    cause:
      "A model field carries the credential classification, but its name is not among the fields given to `HasEncryptedFields` on that model, so a provider secret would rest in clear.",
    fix: "Add the field name to the `HasEncryptedFields` fields of the model.",
    phase: "check",
    severity: "refusal",
  },
  credentials_ignore_not_anonymous: {
    summary: "An action sets `credentials` in a way only an anonymous-only action may.",
    cause:
      "An action declares the `credentials` option with a value other than `ignore`, or with `ignore` while its `actors` are not exactly `ActorKind.Anonymous`.",
    fix: 'Set `actors: [ActorKind.Anonymous]` with `credentials: "ignore"`, or remove `credentials` so a signed-in caller is refused.',
    phase: "check",
    severity: "refusal",
  },
  cron_input_invalid: {
    summary: "The input of a job's cron schedule does not match the action's input schema.",
    cause:
      "The `job.cron.input` of an action is not an object, gives values to an action that takes no input, names a field the input schema lacks, gives a field the wrong JSON type, or omits a required field.",
    fix: "Write `job.cron.input` as an object that matches the input schema of `handle`: remove unknown fields, correct the types, and add the required fields.",
    phase: "check",
    severity: "refusal",
  },
  cron_job_collision: {
    summary: "Two cron actions would run as the same scheduled job.",
    cause:
      "An action with a `job` cron schedule derives a scheduled job id from the member name and its written key, and that id is already taken by another cron action or by the stored schedules' tick.",
    fix: "Give one of the two actions another written key.",
    phase: "check",
    severity: "refusal",
  },
  data_class_unknown: {
    summary: "The `dataClass` option names a data class gen cannot read.",
    cause:
      "An action or query sets `dataClass` to a value that is not a plain data class key string, such as an identifier gen cannot resolve.",
    fix: "Use a `DataClassification` value or a `DataClass` class with a written `key` from an `access/` group.",
    phase: "check",
    severity: "refusal",
  },
  docs_asset_missing: {
    summary: "The docs config names a logo or favicon file that is not in the assets folder.",
    cause:
      "The `logo.light`, `logo.dark` or `favicon` field of the docs config names a file that gen did not find under the docs `assets` folder.",
    fix: "Add the file to the `assets` folder of the docs member, or change the field to name an asset that exists.",
    phase: "docs",
    severity: "refusal",
  },
  docs_asset_unreferenced: {
    summary: "A media file in the assets folder is used by no page, snippet or config field.",
    cause:
      "A media file under the docs `assets` folder is not mentioned as `assets/` plus its name in any page, snippet, logo, favicon, navbar, footer or `raw` field.",
    fix: "Reference the file from a page or config field as `/assets/` plus its name, or delete the file.",
    phase: "docs",
    severity: "refusal",
  },
  docs_component_unknown: {
    summary:
      "A docs page uses a component that the site cannot resolve, or passes props to a snippet.",
    cause:
      "On a Fumadocs site, a page either uses a capitalised MDX component that is neither in the site's component map nor imported by the page, or passes props to an imported snippet, which an include does not accept.",
    fix: "Import the component in the page, use a mapped component, or write it as inline code. For a snippet with props, inline the snippet text in the page or drop the props.",
    phase: "docs",
    severity: "refusal",
  },
  docs_config_invalid: {
    summary: "The docs configuration file is missing, unreadable or has the wrong shape.",
    cause:
      "For a docs app, `docs.config.ts` does not export exactly one class or the class has no `name` or `navigation`. For a docs member, `docs.yaml` is missing, is not valid YAML, is not a mapping, or has an unknown setting or a value of the wrong type.",
    fix: "In a docs app, export one class that extends `DocsConfig` and set `name`, `colors` and `navigation`. In a docs member, fix `docs.yaml` as the message says, starting with `name` and `colors.primary`.",
    phase: "docs",
    severity: "refusal",
  },
  docs_locale_page_orphan: {
    summary: "A translated docs page has no page in the default locale.",
    cause:
      "A file written as a translation (the page name, a locale code and `.mdx`) matches a non-default locale, but the default-locale page it translates does not exist.",
    fix: "Add the page in the default locale under the docs `docs` folder, or delete the translation.",
    phase: "docs",
    severity: "refusal",
  },
  docs_locale_page_untranslated: {
    summary: "A listed docs page has no translation for a configured locale.",
    cause:
      "A page in the navigation has no file for a non-default locale, so the site for that locale links to the default-language page. This is reported as a warning, not a refusal.",
    fix: "Add the translation as the page name, the locale code and `.mdx` beside the default page when it is ready, or leave the warning in place.",
    phase: "docs",
    severity: "warning",
  },
  docs_locale_path_taken: {
    summary: "A default docs page sits in the folder of a non-default locale.",
    cause:
      "A page of the default locale lives in a top-level folder named after a non-default locale code, where that locale's translated pages are served.",
    fix: "Move the page to another folder, or write it as a translation (the page name, the locale code and `.mdx`) beside its default page.",
    phase: "docs",
    severity: "refusal",
  },
  docs_locales_invalid: {
    summary: "The docs `locales` list has a bad code or the wrong number of defaults.",
    cause:
      "A locale code is malformed or appears twice, or the number of locales marked `default: true` is not exactly one.",
    fix: "Write each code once, in lower case with an optional upper-case region such as `ar` or `ar-SA`, and set `default: true` on the one locale whose pages are the source pages.",
    phase: "docs",
    severity: "refusal",
  },
  docs_locales_unsupported: {
    summary: "The docs config sets `locales` on a site that cannot serve several languages.",
    cause:
      "`locales` is set in the docs config, but the docs app does not depend on `fumadocs-ui`, and only a Fumadocs site serves more than one language.",
    fix: "Add `fumadocs-ui` to the dependencies of the docs app, or remove `locales`.",
    phase: "docs",
    severity: "refusal",
  },
  docs_meta_entry_invalid: {
    summary: "A `meta.json` pages list has an entry that gen cannot resolve.",
    cause:
      "An entry in the `pages` list of a `meta.json` uses a form gen does not support (a `!` exclusion, a `z...a` or `a...z` sort, or a link), or names no page or subfolder directly in that folder.",
    fix: "Name a page by its file name without `.mdx`, a subfolder, a `---Label---` separator or `...`. Put links in `navbar.links` or `footer.links` of `docs.yaml`.",
    phase: "docs",
    severity: "refusal",
  },
  docs_meta_invalid: {
    summary: "A `meta.json` file in the docs content is not valid for gen.",
    cause:
      "A `meta.json` is not valid JSON, is not a JSON object, sets a key gen does not read, gives a key a value of the wrong type, or sets `root` in the top-level `content/` file.",
    fix: "Write strict JSON as an object using only `title`, `icon`, `pages`, `root` and `defaultOpen`, each of the right type. Set `root` only in the folders directly under `content/` that are tabs.",
    phase: "docs",
    severity: "refusal",
  },
  docs_meta_root_nested: {
    summary: "A nested `meta.json` sets `root`, but only top-level folders can be tabs.",
    cause: "A `meta.json` in a folder below the first level of `content/` sets `root: true`.",
    fix: "Remove `root` from that `meta.json`, or move the folder directly under `content/`.",
    phase: "docs",
    severity: "refusal",
  },
  docs_owned_key: {
    summary: "The `raw` field sets a key that gen writes itself from the typed fields.",
    cause:
      "The `raw` object of the docs config contains a key that gen generates from other fields. On a Fumadocs site these are the logo, navbar and navigation fields.",
    fix: "Remove the key from `raw` and set it through the typed field of the docs config that gen reads it from.",
    phase: "docs",
    severity: "refusal",
  },
  docs_page_missing: {
    summary: "The docs navigation lists a page or folder that does not exist.",
    cause:
      "An entry in the navigation names a page with no matching file under the docs `docs` folder, or names a folder that holds no page.",
    fix: "Create the page file, or add a page to the folder, or remove the entry from the navigation.",
    phase: "docs",
    severity: "refusal",
  },
  docs_page_outside: {
    summary: "A docs page file sits outside the docs folder.",
    cause:
      "An `.mdx` or `.md` file is under the docs source root but not inside the `docs` folder.",
    fix: "Move the page under the `docs` folder. A reusable fragment goes in the `snippets` folder.",
    phase: "docs",
    severity: "refusal",
  },
  docs_page_unlisted: {
    summary: "A docs page is in no navigation group, so no reader can reach it.",
    cause:
      "A page file under the docs `docs` folder is not named in any group of the navigation, directly or through its folder.",
    fix: "List the page, or its folder, in a group of the navigation, or delete the page.",
    phase: "docs",
    severity: "refusal",
  },
  docs_redirect_shadows_page: {
    summary: "A docs redirect starts at a path that is also a page.",
    cause:
      "A `redirects` entry has a `from` path that is the URL of a page in the navigation, so the page could never be reached.",
    fix: "Remove the redirect, or move the page and redirect its old path.",
    phase: "docs",
    severity: "refusal",
  },
  docs_redirect_target_missing: {
    summary: "A docs redirect points at something that is neither a page nor a full URL.",
    cause:
      "A `redirects` entry has a `to` value that is not an `http` or `https` URL and does not match the path of any page, ignoring any query or fragment.",
    fix: "Point the redirect at a page path such as `/quickstart` or at an `https://` URL.",
    phase: "docs",
    severity: "refusal",
  },
  docs_service_unknown: {
    summary: "The docs `apiReference` names a service that has no committed manifest.",
    cause:
      "A key in `apiReference` matches no service under `services/` that has a committed `stackra.manifest.json`.",
    fix: "Run `stackra gen` in that service and commit its manifest, or remove the key from `apiReference`.",
    phase: "docs",
    severity: "refusal",
  },
  docs_source_misplaced: {
    summary: "A file in the docs source is in a place where it would be wrong or ignored.",
    cause:
      "Under the docs source root there is a `docs.json`, a `README.md`, a file in the `docs` folder that is not an `.mdx` or `.md` page, or a file outside the `docs`, `assets`, `snippets` and `config` folders.",
    fix: "Move the settings of `docs.json` into the docs config and delete it, move `README.md` to the member root beside `package.json`, put non-page files in `assets` and reference them as `/assets/` plus the name, or move other files out of the docs source.",
    phase: "docs",
    severity: "refusal",
  },
  document_number_unsequenced: {
    summary: "A document number field names no declared sequence.",
    cause:
      "A model field marked `@DocumentNumber` has no `sequence` option, or the sequence it names is not declared by this member or by a hosted dependency.",
    fix: "Declare the sequence with `Sequence` in `database/sequences/`, or name an existing one in `@DocumentNumber` through its `sequence` option.",
    phase: "check",
    severity: "refusal",
  },
  effect_unknown: {
    summary: "An action or query lists an effect tag that is not in the closed set.",
    cause:
      "The `effects` option of an action or query contains a value that is not one of the known effect tags.",
    fix: "Use one of the effect tags gen lists in the message. A new tag needs an amendment of ADR 0099.",
    phase: "check",
    severity: "refusal",
  },
  egress_invalid: {
    summary: "An integration `baseUrl` is not an https origin the managed client can call.",
    cause:
      "The `baseUrl` option of an `Integration` is not a string that parses as an https origin, with at most camelCase placeholders for credential fields in the host.",
    fix: "Write an https URL. A per-region host is a camelCase placeholder for a field of the credential set, or the whole URL is one such placeholder.",
    phase: "check",
    severity: "refusal",
  },
  empty_module: {
    summary: "A module file states nothing that gen cannot derive from the folder.",
    cause:
      "A module declaration has no options, no dependencies, no methods, no decorators and no static members, so the module is already defined by its folder.",
    fix: "Delete the module file.",
    phase: "check",
    severity: "refusal",
  },
  encrypted_field_unclassified: {
    summary: "An encrypted field carries no data classification.",
    cause:
      "A field named in `HasEncryptedFields` has no `@Classified` decorator, so export, erasure and the logs would not treat it as personal or regulated data.",
    fix: "Add `@Classified(DataClassification.Personal)` or another class (Financial, Health, Pseudonymous, Regulated or Credential) to the field.",
    phase: "check",
    severity: "refusal",
  },
  encrypted_field_unknown: {
    summary: "`HasEncryptedFields` names a field the model does not declare.",
    cause: "A name passed to `HasEncryptedFields` on a model matches no field of that model.",
    fix: "Declare the field on the model, or remove the name from `HasEncryptedFields`.",
    phase: "check",
    severity: "refusal",
  },
  encrypted_lookup_not_indexed: {
    summary: "An encrypted lookup field has no index that leads with its blind index column.",
    cause:
      "A field is listed under `lookup` in `HasEncryptedFields`, but no class-level `@Index` of the model starts with the field's blind index property (the field name plus `Bidx`), so `whereEncrypted` would scan the table.",
    fix: "Add an `@Index` that leads with the blind index property to the model, and add the index to its migration.",
    phase: "check",
    severity: "refusal",
  },
  encrypted_lookup_subject: {
    summary: "A model combines encrypted `lookup` with `subject`.",
    cause:
      "The options of `HasEncryptedFields` set both `lookup` and `subject`. A blind index under the scope's key would still match the value of an erased subject.",
    fix: "Drop `lookup`, or seal the model under the scope instead of a subject.",
    phase: "check",
    severity: "refusal",
  },
  encrypted_lookup_undeclared: {
    summary: "A model looks up an encrypted field but does not declare its blind index property.",
    cause:
      "A field is listed under `lookup` in `HasEncryptedFields`, but the model has no nullable string property named after the field plus `Bidx`, so the subscriber would refuse each write.",
    fix: "Declare the blind index property as a nullable string with a null default on the model, and add its snake case column to the migration.",
    phase: "check",
    severity: "refusal",
  },
  encrypted_lookup_unknown: {
    summary: "`HasEncryptedFields` looks up a field that it does not encrypt.",
    cause:
      "A name listed under `lookup` in `HasEncryptedFields` is not among the encrypted field names given to the same trait.",
    fix: "Add the field to the encrypted fields of `HasEncryptedFields`, or remove it from `lookup`.",
    phase: "check",
    severity: "refusal",
  },
  encrypted_native_write: {
    summary: "A write bypasses the unit of work on a model with encrypted fields.",
    cause:
      "Code writes with raw SQL to the table of a model that uses `HasEncryptedFields`, or uses another native write method on its class. Such a write skips the unit of work, so the fields would be stored in clear.",
    fix: "Write through the repository or `CrudService` (persist and flush), where the `EncryptedFieldsSubscriber` seals the fields.",
    phase: "check",
    severity: "refusal",
  },
  endpoint_actor_unresolved: {
    summary: "The `encore.endpoints.actor` function is not exported by the service.",
    cause:
      "`encore.endpoints.actor` in `stackra.config.ts` points at an internal import path (starting with `#`), but no file of the service at that path exports a function with the given name.",
    fix: "Export a function with that name, taking the auth data and returning an actor, from the file `actor` names, or correct `encore.endpoints.actor` in `stackra.config.ts`.",
    phase: "check",
    severity: "refusal",
  },
  endpoint_area_mismatch: {
    summary: "A route path lies outside the area the call belongs to.",
    cause:
      "A call has a route whose path does not equal the area root or start with it, and it is neither a public well-known path nor under the adopted path prefix of the service.",
    fix: "Start the path with the area name, for example `/app/`, or set the `area` the route belongs to.",
    phase: "check",
    severity: "refusal",
  },
  endpoint_collision: {
    summary: "Two routes answer the same method and path.",
    cause:
      "Two calls resolve to the same HTTP method and path once parameter names are ignored, or a raw controller serves a path that a call or another controller also serves, on any method.",
    fix: "Give one of them its own route: another key, or an `endpoint` option with a new method and path. For a raw controller, give it a path of its own or move the call off it.",
    phase: "check",
    severity: "refusal",
  },
  endpoint_method_mismatch: {
    summary: "A route uses an HTTP method that does not fit the kind of call.",
    cause:
      "A query is routed with a method other than GET, an action is routed with GET, or an action whose input carries the id is overridden to a method other than PUT.",
    fix: "Write `method: HttpMethod.Get` for a query, or make it an action if it changes state. Use POST, PUT, PATCH or DELETE for an action, and `HttpMethod.Put` for a transition.",
    phase: "check",
    severity: "refusal",
  },
  endpoint_param_unbound: {
    summary: "A route path binds a parameter that the input shape does not declare.",
    cause:
      "The derived or written route of an action or query has a path parameter, such as an id, and the input shape has no field of that name.",
    fix: "Add the field to the input, use a verb whose route takes no id, or write `endpoint` with an explicit method and path.",
    phase: "check",
    severity: "refusal",
  },
  endpoint_versioned: {
    summary: "A route path contains a version segment.",
    cause:
      "The path of a call includes a segment that looks like a version, such as `v1`. Paths stay unversioned.",
    fix: "Drop the version segment from the path. API versions are dates sent in the `Stackra-Version` header.",
    phase: "check",
    severity: "refusal",
  },
  entitlement_counts_unknown: {
    summary:
      "An entitlement counts a model that is not declared by this member or a hosted package.",
    cause:
      "The `counts` option of an `Entitlement` names a model class that gen cannot resolve to a model of this member or of a hosted package.",
    fix: "Count a model this member declares or a hosted package ships.",
    phase: "check",
    severity: "refusal",
  },
  entitlement_unknown: {
    summary: "An `entitlement` option names an entitlement that gen cannot find.",
    cause:
      "The `entitlement` option of an action or query names a value that is not an `Entitlement` class of this member or of a hosted package. It also fires when a hosted action names an entitlement that no member or hosted package of this member declares.",
    fix: "Import an `Entitlement` class this member declares or a hosted package ships. For a hosted action, add the package that declares the entitlement to this member's dependencies.",
    phase: "check",
    severity: "refusal",
  },
  event_base_abstract: {
    summary: "A class extends the abstract `Event` base directly.",
    cause:
      "A non-abstract event class extends `Event`, which is only the abstract base of the four event kinds.",
    fix: "Extend `DomainEvent`, `IntegrationEvent`, `WebhookEvent` or `AnalyticsEvent` instead of `Event`.",
    phase: "discover",
    severity: "refusal",
  },
  event_name_prefixed: {
    summary: "An event name starts with the module or member key that gen already adds.",
    cause:
      "The written `name` of a domain or integration event begins with the module key or the member key followed by a dot, so the wire name would repeat that key.",
    fix: "Write `name` without the prefix. The wire name is always the module key, the name and, for integration events, the version, and consumers switch to it.",
    phase: "check",
    severity: "refusal",
  },
  event_name_shape: {
    summary: "An integration event name does not have the aggregate and verb shape.",
    cause:
      "An integration event writes a `name` that is not an aggregate and a verb in snake case separated by a dot, or writes no `name` at all, so its wire name cannot be built.",
    fix: "Write the `name` option of `IntegrationEvent` as the aggregate and the verb, such as `order.paid`. A renamed event keeps its old wire name with `@Renamed`.",
    phase: "check",
    severity: "refusal",
  },
  expo_identity_missing: {
    summary: "The app targets a mobile platform but defineApp lacks its store identity.",
    cause:
      "The app lists the `ios` target without `ios.bundleId`, or the `android` target without `android.package`, in `defineApp`.",
    fix: "Add `ios` with a `bundleId`, or `android` with a `package`, holding the app's reverse-domain identifier, to `defineApp`.",
    phase: "emit",
    severity: "refusal",
  },
  expo_owned_key: {
    summary: "The `expo` section of defineApp sets a key or plugin that gen writes.",
    cause:
      "The `expo` section of `defineApp` sets a key from gen's owned list, or lists a plugin that gen adds itself when the app declares its package.",
    fix: "Remove the key or plugin entry from the `expo` section: gen derives it from `name`, `scheme`, `ios`, `android`, the package version and the config classes.",
    phase: "emit",
    severity: "refusal",
  },
  expo_permission_text_missing: {
    summary: "A mobile plugin needs a permission text that the base locale does not have.",
    cause:
      "A plugin gen configures needs a permission text, and the `permissions.json` of the base locale (`en` when present, otherwise the first locale) has no entry for its key, or the entry is empty.",
    fix: "Add the key gen names, with its text, to `assets/lang/en/permissions.json` (or the base locale's `permissions.json`).",
    phase: "emit",
    severity: "refusal",
  },
  filter_not_indexed: {
    summary: "A resource table filters on a path that no index of the model leads with.",
    cause:
      "A filter declared on a recorded resource table names a model path that is not the id or public id, not the leading property of an `@Index`, and not a `@Searchable` filter, so the list would scan the table.",
    fix: "Add an `@Index` for the path to the model, or name it in the filters of `@Searchable`, or drop the filter from the table.",
    phase: "check",
    severity: "refusal",
  },
  generated_dependency_missing: {
    summary: "A generated file imports a package the member does not declare.",
    cause:
      "A generated file other than a client or schemas file imports a `@stackra/*` package missing from `package.json`; gen also lists every package those undeclared ones bring in, with the lines to paste.",
    fix: "Add every named package to the dependencies in `package.json` in one go (gen prints the lines), install, and run `stackra gen` again.",
    phase: "emit",
    severity: "refusal",
  },
  generated_folder_authored_file: {
    summary: "A file sits in a folder gen writes, but gen did not write it.",
    cause:
      "This is a warning: a file, link or other non-regular entry in the service runtime folder that gen owns was not produced by this run and does not carry gen's header, so gen keeps it.",
    fix: "Move the file out of gen's service runtime folder, or delete it if it is a leftover.",
    phase: "emit",
    severity: "warning",
  },
  host_app_dependency_missing: {
    summary: "The host app's package.json lacks runtime dependencies of this service.",
    cause:
      "The service's `dependencies` name packages that the `package.json` of the enclosing host app does not list, and the service runtime runs the app from that folder.",
    fix: "Add the listed packages, with the versions gen prints, to `dependencies` in the host app's `package.json`, then install.",
    phase: "host",
    severity: "refusal",
  },
  host_app_tsconfig: {
    summary: "The host app's tsconfig.json cannot take the members' import paths.",
    cause:
      "The existing host app has no `tsconfig.json`, or its `baseUrl` is not the app folder, or the file has no `compilerOptions` object, so gen cannot write the `paths` block for the members' `#` imports.",
    fix: "Add or fix the host app's `tsconfig.json`: give it a `compilerOptions` object and remove `baseUrl` (or set it to a dot). Gen writes the `paths` block.",
    phase: "host",
    severity: "refusal",
  },
  i18n_key_missing: {
    summary:
      "A translation key used in code or derived from an enum is missing from the lang files.",
    cause:
      "An `I18n` key chain in the service's code names a namespace or key that no `assets/lang` catalogue of the service or of a declared package ships, or an enum case has no derived label in a base-language catalogue that ships its module's namespace.",
    fix: "Add the key to the base locale file under `assets/lang` and to every other locale, or use a key that exists. For a missing namespace, add the file or declare the `@stackra` package that ships it in `package.json`.",
    phase: "emit",
    severity: "refusal",
  },
  i18n_namespace_clash: {
    summary: "Two packages ship the same lang namespace.",
    cause:
      "The service and a declared package, or two declared packages, ship a lang file with the same namespace, and an `I18n` namespace can name only one owner.",
    fix: "Rename the namespace in the service's `assets/lang` files in every locale, and in its `I18n` uses. If the service is not an owner, declare only one of the packages or rename the namespace in one of them.",
    phase: "emit",
    severity: "refusal",
  },
  idempotency_missing: {
    summary: "A call a client can reach declares no `idempotency`.",
    cause:
      "An action has an endpoint or is exposed as a tool, so a client can call it, but it does not set the `idempotency` option.",
    fix: "Write `idempotency: Idempotency.Optional` (the default), `Idempotency.Required`, `Idempotency.Derived` or `Idempotency.Never`.",
    phase: "check",
    severity: "staged",
  },
  identity_changed: {
    summary: "A locked identity, name or setting changed without a recorded rename.",
    cause:
      "Compared with the committed manifest, an identity (such as an action key, event name or settings group), a service resource name, a cache cluster eviction policy or a setting key path changed, and no matching rename is recorded.",
    fix: "Add `@Renamed` with the old identity to the class, or restore the old identity. For a service resource, keep the old name with the matching resource option in `defineService`.",
    phase: "manifest",
    severity: "refusal",
  },
  identity_collision: {
    summary: "Two declarations derive the same identity.",
    cause:
      "Two classes in this member (or a connector package and this member) produce the same key, wire name, refusal code or report key, so gen cannot tell them apart.",
    fix: "Rename one class, or give one a different written key or name. For connector packages, declare only one of the two or rename one `Integration`.",
    phase: "manifest",
    severity: "refusal",
  },
  identity_invalid: {
    summary: "A refusal class name cannot be turned into a valid refusal code.",
    cause:
      "A refusal class has a name that gen cannot convert into a code, because it is not PascalCase ending in `Error`.",
    fix: "Name the class in PascalCase ending in `Error`.",
    phase: "manifest",
    severity: "refusal",
  },
  identity_missing: {
    summary: "A declaration that needs a written key or name has none.",
    cause:
      "An action, query, sequence, rule outcome, agent, pass or report has no written `key`, or a command has no written `name`, and gen does not derive one for these.",
    fix: "Write the key in the declaration's decorator or factory, for example `Action` or `Query` with a key in the form model.verb, or `Command` with a `name`.",
    phase: "manifest",
    severity: "refusal",
  },
  integration_key_invalid: {
    summary: "A written integration key is not two snake_case parts joined by a dot.",
    cause:
      "The `key` option of an `Integration` is not a string of the form group.name with both parts in snake_case.",
    fix: "Write the key as group.name in snake_case, such as `connectors.stripe`, or leave it out so gen derives it.",
    phase: "check",
    severity: "refusal",
  },
  integration_role_unknown: {
    summary: "An integration lists a role that is not an Integration role.",
    cause:
      "The `roles` option of an `Integration` contains a value outside the known set of integration roles.",
    fix: "Use one of the roles gen lists in the message.",
    phase: "check",
    severity: "refusal",
  },
  intent_phrases_missing: {
    summary: "A call marked as an intent has no intent phrases in its lang catalogue.",
    cause:
      "An action or query sets `intent: true`, but the module's catalogue in a base locale has no non-empty `intents` list under `actions` for the call's key, or no base locale ships the module's namespace at all.",
    fix: "Add a non-empty `intents` list for the call under `actions` in the module's `assets/lang` file for each base locale, or drop `intent: true`.",
    phase: "check",
    severity: "refusal",
  },
  job_without_system_actor: {
    summary: "A declaration with a `job` does not allow a system or job caller.",
    cause:
      "An entry declares `job` but its `actors` list contains neither `ActorKind.System` nor `ActorKind.Job`, so no scheduler could call it.",
    fix: "Add `ActorKind.System` or `ActorKind.Job` to `actors`, or remove `job`.",
    phase: "check",
    severity: "refusal",
  },
  kind_base_name_reserved: {
    summary: "A model takes the name of a kind base.",
    cause:
      "A model class is named exactly like one of the kind bases, such as `Policy`, which would shadow the base in generated code.",
    fix: "Rename the model, for example with a `Record` suffix or the domain word it stands for, because kind base names are reserved.",
    phase: "discover",
    severity: "refusal",
  },
  kind_class_name: {
    summary: "A class name does not match the name derived from its kind file.",
    cause:
      "A class sits in a kind file (for example a `.service.ts` file) but its name differs from the file stem in PascalCase plus the kind suffix. Services may drop the suffix, and seeders may lead with the module name.",
    fix: "Rename the class to the expected name and update its imports, or rename the file after the class.",
    phase: "check",
    severity: "refusal",
  },
  kind_path: {
    summary: "A command file sits outside its kind's `commands/` folder.",
    cause:
      "A `Command` class is declared in a file whose path does not match the `commands/` location that gen expects for this kind of member.",
    fix: "Move the file to the `commands/` path named in the message.",
    phase: "check",
    severity: "refusal",
  },
  kind_suffix_mismatch: {
    summary: "A class sits in a file whose suffix belongs to another kind.",
    cause:
      "Gen read the class as one kind (for example a model) but its file suffix belongs to a different kind (for example `.service.ts`).",
    fix: "Move the class to a file with its own kind's suffix, in that kind's group, or extend the base class of the kind the file suffix names.",
    phase: "check",
    severity: "refusal",
  },
  kind_unregistered_base: {
    summary: "A class in a kind file extends no base class that gen knows.",
    cause:
      "A class is declared in a kind file such as `.service.ts` but does not extend the base of that kind or any class gen recognises as that kind.",
    fix: "Extend the kind's base class from its `@stackra` package (or a class of that kind), or move the class out of the kind file.",
    phase: "check",
    severity: "refusal",
  },
  listener_handle_signature: {
    summary: "A listener's `handle` first parameter is not typed with an event class.",
    cause:
      "The first parameter of a listener's `handle` method has no type, or its type is not a class gen can resolve to an event class.",
    fix: "Type the first parameter with the event class to react to, either one of your own or one from `#stackra/clients/` for a service, or with `EventEnvelope` from `@stackra/outbox/contracts` for a relay of every event.",
    phase: "discover",
    severity: "refusal",
  },
  manifest_unshipped: {
    summary: "The package's `files` list leaves out `stackra.manifest.json`.",
    cause:
      "In check mode, a package's `package.json` has a `files` array that does not include `stackra.manifest.json`, so a host would not receive the manifest when it installs the package.",
    fix: "Add `stackra.manifest.json` to `files` in `package.json`.",
    phase: "manifest",
    severity: "refusal",
  },
  menu_duplicate: {
    summary: "Two packages of an app ship the same menu, or a package ships one the app owns.",
    cause:
      "Two packages the app depends on both ship a menu with the same key, or a package ships a menu whose key is also one of the app's own menu files.",
    fix: "Depend on only one of the two packages, or rename the menu file in the package or the app that owns it.",
    phase: "host",
    severity: "refusal",
  },
  migration_adopted_down_orphan: {
    summary: "A down file in the applied history has no up file beside it.",
    cause:
      "A `.down.sql` file in `database/applied` has the same version and name as no `.up.sql` file in that folder.",
    fix: "Restore the matching `.up.sql` file next to it, or delete the orphaned `.down.sql` file.",
    phase: "migrations",
    severity: "refusal",
  },
  migration_adopted_encoding: {
    summary: "An adopted migration file is not valid UTF-8.",
    cause:
      "A `.up.sql` or `.down.sql` file in `database/applied` does not decode as UTF-8 and back to the same bytes, so gen could not write it back byte for byte.",
    fix: "Convert the file to UTF-8 only if the existing runner's checksum allows it; otherwise keep that history outside Stackra.",
    phase: "migrations",
    severity: "refusal",
  },
  migration_adopted_late: {
    summary: "A new file joins an adopted history that is already locked.",
    cause:
      "A file in `database/applied` is not yet locked in `stackra.manifest.json`, and either compiled migrations are already locked behind the adopted history or the file's version is at or below the highest locked adopted version.",
    fix: "Remove the file from `database/applied` and make the change in a new migration file. An adopted history is taken once, as it stands.",
    phase: "migrations",
    severity: "refusal",
  },
  migration_adopted_layout: {
    summary: "A module that is not a service has an applied migration history.",
    cause:
      "The member is not a service, but its `src/node/database/applied` folder exists, and only a service applies migrations.",
    fix: "Move the history to the service that owns the database, under `src/modules/` in that service, in the module's `database/applied` folder.",
    phase: "migrations",
    severity: "refusal",
  },
  migration_adopted_name: {
    summary: "A file in the applied history does not follow the applied naming pattern.",
    cause:
      "A file in a module's `database/applied` folder is not named as a version number, an underscore, a name and then `.up.sql` or `.down.sql`.",
    fix: "Keep the file names the existing runner applied, and move anything else out of `database/applied`.",
    phase: "migrations",
    severity: "refusal",
  },
  migration_adopted_twice: {
    summary: "More than one module adopts an applied migration history.",
    cause:
      "Two or more modules of a service each have files in their own `database/applied` folder, but a member has one database and one version sequence.",
    fix: "Keep the whole applied history in one module's `database/applied` folder, in the order its runner applied it.",
    phase: "migrations",
    severity: "refusal",
  },
  migration_adopted_version_twice: {
    summary: "Two applied migration files have the same version.",
    cause:
      "Two `.up.sql` files in `database/applied` start with the same version number, and a database records one file per version.",
    fix: "Keep the one file the existing database applied at that version and remove the other.",
    phase: "migrations",
    severity: "refusal",
  },
  migration_after_unknown: {
    summary: "A migration is ordered after an id that no loaded migration has.",
    cause:
      "The `after` option of a `Migration` names an id that matches no migration in the member or in its dependency packages.",
    fix: "Add the package that owns that id to the `dependencies` of `package.json`, or correct the id in the `after` option of `Migration`.",
    phase: "migrations",
    severity: "refusal",
  },
  migration_banned: {
    summary: "A migration contains a statement that no migration may run.",
    cause:
      "A statement in a migration step is classed as banned, such as a data write, an index built without `concurrently()` on an existing table, or a lock or table rewrite, and the migration is not on the released list.",
    fix: "Ship the schema change alone: move a backfill to a queue job, build an index on an existing table with `concurrently()` in its own step, and replace a lock or rewrite with expand and contract.",
    phase: "migrations",
    severity: "refusal",
  },
  migration_compile_failed: {
    summary: "A migration file does not compile to SQL.",
    cause:
      "A migration file exports a number of classes other than one, or the engine that compiles the `Migration` class throws an error for it (the message carries the reason).",
    fix: "Export the one `Migration` class and nothing else from the file, and fix the migration as the message says. An applied migration is frozen, so fix it in a new one.",
    phase: "migrations",
    severity: "refusal",
  },
  migration_cycle: {
    summary: "The migrations wait on each other in a loop.",
    cause:
      "The `after` options and the module order of the migrations form a cycle, so gen cannot find an order that runs each migration after the ones it needs.",
    fix: "Remove one `after` id from a `Migration` in the listed cycle so the migrations have one order.",
    phase: "migrations",
    severity: "refusal",
  },
  migration_database_missing: {
    summary: "The member has migrations but cannot resolve the database package.",
    cause:
      "The member has migrations, but `@stackra/database`, which compiles them, does not resolve from its root.",
    fix: "Add `@stackra/database` to the `dependencies` of `package.json` and install it.",
    phase: "migrations",
    severity: "refusal",
  },
  migration_id_duplicate: {
    summary: "Two loaded migrations have the same id.",
    cause:
      "Two migration files, from the member and its dependency packages or from two copies of one package, produce the same module and name id.",
    fix: "Keep one copy of the package, or renumber the member's own migration.",
    phase: "migrations",
    severity: "refusal",
  },
  migration_import_forbidden: {
    summary: "A migration imports something other than the two allowed modules.",
    cause:
      "A migration file imports a specifier other than `@stackra/database` and `#stackra/migrations`.",
    fix: "Remove the import and write the table and column names as literals, because a migration is a frozen snapshot.",
    phase: "migrations",
    severity: "refusal",
  },
  migration_load_failed: {
    summary: "A migration or macro file does not load.",
    cause:
      "Gen failed to import a migration file, a macro file of the member, or the `./node` entry of a dependency package that ships macros; the message carries the error.",
    fix: "Make the file import only `@stackra/database` and `#stackra/migrations` (or its own types for a macro), or build the dependency package so its `./node` entry exists, or remove it from `dependencies`.",
    phase: "migrations",
    severity: "refusal",
  },
  migration_lock_gap: {
    summary: "A locked migration runs after one that is not locked.",
    cause:
      "A migration locked in `stackra.manifest.json` has an earlier migration in its module chain or in its `after` list that has no lock entry.",
    fix: "Restore the earlier migration's entry in the `migrations` section of `stackra.manifest.json` from the last commit, or unlock both when no environment has applied either.",
    phase: "migrations",
    severity: "refusal",
  },
  migration_lock_malformed: {
    summary: "The migration lock in the manifest is malformed.",
    cause:
      "The `migrations` section of `stackra.manifest.json` is not a list, has an entry that is not an id with a 64-character lowercase hex sha256, or locks the same id twice.",
    fix: "Restore the `migrations` section from the last commit. Gen writes it, and a hand edit only ever drops the entry of a migration no environment has applied.",
    phase: "migrations",
    severity: "refusal",
  },
  migration_locked_changed: {
    summary: "A locked migration now compiles to different SQL.",
    cause:
      "The migration is locked in `stackra.manifest.json`, but the sha256 of the SQL it compiles to differs from the locked one.",
    fix: "Restore the migration as it was locked and make the change in a new migration. Only when no environment has applied it, remove its entry from `migrations` in `stackra.manifest.json` and run `stackra gen` again.",
    phase: "migrations",
    severity: "refusal",
  },
  migration_locked_missing: {
    summary: "A locked migration no longer exists.",
    cause:
      "`stackra.manifest.json` locks a migration id that no loaded migration has, because the file was deleted or renamed or its package was removed.",
    fix: "Restore the migration file, or the package that ships it, and undo what it did in a new migration. Only when no environment has applied it, remove its entry from `migrations` in `stackra.manifest.json` and run `stackra gen` again.",
    phase: "migrations",
    severity: "refusal",
  },
  migration_numbering: {
    summary: "A migration file is misnamed or its number is wrong for its position.",
    cause:
      "A file in a `database/migrations` folder is not named in the pattern of a four-digit number, a name and `.migration.ts`, or its number differs from its position when the files are sorted, which must run from 0001 without gaps or repeats.",
    fix: "Rename the file to the expected number and name. Do this only for a migration no environment has run yet, because a run migration is frozen and needs a new migration instead.",
    phase: "check",
    severity: "refusal",
  },
  migration_rule_frozen: {
    summary: "A locked migration breaks a migration rule that was added after it was locked.",
    cause:
      "A migration that is locked in `stackra.manifest.json` compiles as it was locked, but it breaks a migration rule added since; gen reports this as a warning, not an error.",
    fix: "Leave the locked migration as it is. When the schema should meet the rule, change it in a new migration.",
    phase: "migrations",
    severity: "warning",
  },
  model_tenancy_migration_missing: {
    summary: "An owned model has a table whose migrations never add the tenant column.",
    cause:
      "A model is owned (`BelongsToTenant` or `BelongsToTenantOrPlatform`) and has migrations for its table, but none of them calls `t.belongsToTenant()`, so the table has no tenant column or policy.",
    fix: "Add a migration whose `up()` calls `t.belongsToTenant()` on the table (with `nullable: true` for `BelongsToTenantOrPlatform`), and backfill `tenant_id`.",
    phase: "check",
    severity: "staged",
  },
  model_tenancy_missing: {
    summary: "A model is neither tenant-owned nor declared global.",
    cause:
      "In a package, or in a service that uses `@stackra/tenancy`, a model has no `BelongsToTenant` or `BelongsToTenantOrPlatform` trait and is not `Model.global`, so its table has no row-level security.",
    fix: "Add `BelongsToTenant` to `Model.with(...)` of the model and `t.belongsToTenant()` to its migration, or extend `Model.global(...)` when the table is global by design.",
    phase: "check",
    severity: "refusal",
  },
  module_cycle: {
    summary: "Modules depend on each other in a cycle.",
    cause:
      "The module dependency graph of the member contains a loop, so a module depends on itself through one or more others.",
    fix: "Move the shared part into one module, or into a third module both import, so the dependencies point one way.",
    phase: "check",
    severity: "refusal",
  },
  module_key_collision: {
    summary: "A member's own module has the same key as a module of a package it needs.",
    cause:
      "A hosted package's dependency has a module key that equals the key of one of the member's own modules under `src/modules`, so the need resolves to the member's module instead of the package's.",
    fix: "Rename the member module, both its folder under `src/modules` and its key, so it no longer equals the module key of a package.",
    phase: "migrations",
    severity: "refusal",
  },
  override_duplicate: {
    summary: "Two overrides in one member extend the same base from a package.",
    cause:
      "Two classes in this member are overrides of the same package base class, either configs over a package config or classes that keep the plain name of the package class they extend.",
    fix: "Keep one override of a base in a member and merge the other into it.",
    phase: "check",
    severity: "refusal",
  },
  override_legacy_name: {
    summary: "An override class does not keep the plain name of the class it overrides.",
    cause:
      "A class under `src/overrides/` extends a class from a package but has a different name from that base class.",
    fix: "Rename the class to the base class's name and import the base class under an alias with a `Base` prefix, for example `Name as BaseName`.",
    phase: "check",
    severity: "refusal",
  },
  package_entities_modules: {
    summary: "A package has models in more than one module.",
    cause:
      "The package's models belong to two or more modules, but a package commits a single entity list file, so a second module would overwrite the first.",
    fix: "Keep all of the package's models in its one module, the one keyed by the package folder.",
    phase: "emit",
    severity: "refusal",
  },
  partner_mismatch: {
    summary: "A class is typed against a partner that its kind or name does not allow.",
    cause:
      "gen found one of these: the type argument names a type alias, a policy, connection or other same-stem class is typed against a differently named partner, a `WebhookEvent` is typed against something that is not an integration, or an extension names no slot of its point.",
    fix: "Name the partner class itself, not an alias. Then rename the class after its partner, pass the explicit option the message names, or give an extension a slot as in `Extension` of the point's `slotName`.",
    phase: "discover",
    severity: "refusal",
  },
  partner_unresolved: {
    summary: "The type argument of a partnered class resolves to no class gen can import.",
    cause:
      "The type argument that names the partner (of a driver, extension, model addition or similar class) resolved to a symbol gen could not turn into a named, importable class.",
    fix: "Import the partner class by its own name from its package's public entry, for example `import type X from the package's /node entry`.",
    phase: "discover",
    severity: "refusal",
  },
  permission_unknown: {
    summary: "An action or query uses a permission that no Permissions class declares.",
    cause:
      "The permission an action or query resolves to, from its `permission` option or from its module, model and verb, is not declared as a static in any Permissions class of this member or of a hosted package.",
    fix: "Add a static for the permission to the module's Permissions class, using `Permission.L2` for an action or `Permission.L0` for a query.",
    phase: "check",
    severity: "refusal",
  },
  port_key_mismatch: {
    summary: "A hand-written `~key` brand does not match the port key gen derives.",
    cause:
      "An abstract class in a `.port.ts` file declares a `~key` property with a string literal type that differs from the key gen derives from the member and the class name.",
    fix: 'Write the `declare readonly "~key"` brand with the derived key the message prints, or delete the brand because gen derives the key.',
    phase: "discover",
    severity: "refusal",
  },
  port_unbound: {
    summary: "A class injects a port that no driver binds.",
    cause:
      "A class injects a port, and this package has no driver for it, no package declared in `package.json` that ships one, and the port is not one that gen or the container provides.",
    fix: "Write a driver for the port in this package with `Driver`, or declare in `package.json` the package that ships a driver for it (the package that only holds the port is not enough).",
    phase: "check",
    severity: "refusal",
  },
  prefill_tool_off: {
    summary: "A placement asks for an AI prefill of an action that is not a tool.",
    cause:
      "A placed action sets `ai: true`, but the action itself sets `tool: false`, so the agent may not run it and cannot prefill it.",
    fix: "Drop `ai: true` from the placement, or make the action a tool.",
    phase: "emit",
    severity: "refusal",
  },
  prefix_duplicate: {
    summary: "Two models use the same public id prefix.",
    cause:
      "The `HasPublicId` prefix of a model is also the prefix of another model in this member, or of a model in a hosted package that this member does not host.",
    fix: "Give one of the two models another prefix, or host only one of the two models.",
    phase: "manifest",
    severity: "refusal",
  },
  prefix_invalid: {
    summary: "A public id prefix is not 2 to 6 lowercase letters.",
    cause:
      "The prefix passed to `HasPublicId` on a model contains characters other than lowercase letters, or is shorter than 2 or longer than 6 characters.",
    fix: 'Write a prefix of 2 to 6 lowercase letters, such as `HasPublicId("ord")`.',
    phase: "manifest",
    severity: "refusal",
  },
  prefix_taken: {
    summary: "A public id prefix is already registered to another owner.",
    cause:
      "The `HasPublicId` prefix of a model is listed in the shared prefix registry of `@stackra/gen` against a different model, and this member is not the one the registry names as owner.",
    fix: "Pick a prefix the registry does not list, host the model from the member the registry names, or move the registry entry in a reviewed change.",
    phase: "manifest",
    severity: "refusal",
  },
  probe_path_taken: {
    summary: "A route sits on a path that gen reserves for the health probes.",
    cause:
      "A route, action, query or controller in the app that serves the probes (or in another member of its host app) uses `/healthz` or `/readyz`, which gen writes itself.",
    fix: "Move the route to another path, because `/healthz` and `/readyz` are the app's health probes.",
    phase: "host",
    severity: "refusal",
  },
  probe_service_ambiguous: {
    summary: "The probe owner named in the root runway is a member of more than one host app.",
    cause:
      "`probes.service` in the root `runway.yaml` names a member key that members of two or more host apps share, so gen cannot tell which app serves the health probes.",
    fix: "Rename one of the members so the key is unique, or delete `probes.service` so each host app picks its own probe owner.",
    phase: "host",
    severity: "refusal",
  },
  probe_service_unknown: {
    summary: "The `probes.service` key in the root runway names no host-app member.",
    cause:
      "The root `runway.yaml` sets `probes.service` to a member key that no member of a host app has, or the repository has no service in a host app at all, so the key has nothing to choose. A standalone service always serves its own probes.",
    fix: "Set `probes.service` to one of the host-app members gen lists, or delete it so each host app's first member serves `/healthz` and `/readyz`; with no host app, delete `probes.service`.",
    phase: "host",
    severity: "refusal",
  },
  public_without_endpoint: {
    summary: "An action or query is marked `public` but has no route to publish.",
    cause:
      "The declaration sets `public: true`, but its endpoint resolves to none, for example because it says `endpoint: false` or has no actors that give it a route.",
    fix: "Remove `endpoint: false`, or give it actors with a route, or drop `public: true`.",
    phase: "check",
    severity: "refusal",
  },
  query_above_l1: {
    summary: "A query has a permission above the read-only levels.",
    cause:
      "A query resolves to a permission with risk L2, L3 or L4, but a query may only read (L0 or L1), and it gives no `riskReason`.",
    fix: "Give the query an L0 or L1 permission, or make it an action if it changes state. For a deliberate floor, write `// reason:` with the justification on its `permission` or `key`.",
    phase: "check",
    severity: "staged",
  },
  query_precondition: {
    summary: "A query declares preconditions.",
    cause: "A query sets a non-empty `preconditions` option, which only an action runs.",
    fix: "Remove `preconditions` and refuse inside `handle`, or make the declaration an action.",
    phase: "check",
    severity: "refusal",
  },
  queue_unprovisioned: {
    summary: "A job action runs on a queue that `runway.yaml` does not provision.",
    cause:
      "A job action uses a named queue (other than the default one), and an environment in `runway.yaml` has no entry for that queue under its `queues`.",
    fix: "Add the queue under `queues` of each environment in `runway.yaml`, with its `visibilityTimeoutSeconds` and `dlq`.",
    phase: "host",
    severity: "refusal",
  },
  relation_decorator_missing: {
    summary: "A relation field has no decorator or link type naming its target model.",
    cause:
      "A field of this member is typed as a relation but has no `@ManyToOne`, `@OneToMany` or `@ManyToMany` decorator whose target gen can resolve to a class, and is not typed `Link` of a model.",
    fix: "Add `@ManyToOne` with a thunk returning the target, `@OneToMany` with the target and the back reference, or `@ManyToMany` with the target, or type a model of another module as `Link` of the target.",
    phase: "discover",
    severity: "refusal",
  },
  report_dimension_unknown: {
    summary: "A report dimension reads a path that is not a field or relation of its source model.",
    cause:
      "The `path` of a dimension in a `Report` has a segment that is neither a field nor a relation of the source model, or of the model reached through its relations.",
    fix: "Name a declared field of the source model, or one reached through a relation, or declare the missing field.",
    phase: "check",
    severity: "refusal",
  },
  report_measure_unknown: {
    summary: "A report measure reads a field that is not on its source model.",
    cause:
      "The `field` of a measure in a `Report` has a segment that is neither a field nor a relation of the source model, or of the model reached through its relations.",
    fix: "Name a declared field of the source model, or one reached through a relation, or declare the missing field.",
    phase: "check",
    severity: "refusal",
  },
  report_misplaced: {
    summary: "A report file sits outside its module's `reports/` folder.",
    cause:
      "A `Report` class is declared in a file whose path does not match the `reports/` group of a module, or of a package's node source.",
    fix: "Move the file to `src/modules/` followed by the module name, then `reports/` and the report file name ending in `.report.ts`. For a package, use `src/node/reports/`.",
    phase: "check",
    severity: "refusal",
  },
  report_vocabulary_invalid: {
    summary: "A report uses a grain, kind or metric outside the closed vocabulary.",
    cause:
      "A dimension's `grains` are not all known `TimeGrain` values or are not written as constants, or a measure's kind or metric is outside the known set or is not constant.",
    fix: "Write `TimeGrain` values for dimension grains, and a measure kind and report metric from the lists in the message.",
    phase: "check",
    severity: "refusal",
  },
  resource_duplicate: {
    summary: "Two classes declare the same resource.",
    cause:
      "Two resource classes, in this member or in packages it depends on, produce the same resource key but name different classes or modules.",
    fix: "Depend on only one of the two packages, or rename one resource's model in its owner so the keys differ.",
    phase: "host",
    severity: "refusal",
  },
  resource_loader_missing: {
    summary: "A resource is declared but this gen run has no module loader.",
    cause:
      "The member declares at least one resource, and recording its tree needs to import the resource files through a module loader, but the caller of gen did not pass one.",
    fix: "Run `stackra gen` or `stackra gen --check`, which loads resources through Vite, or pass `loader` when calling `generate` from code.",
    phase: "discover",
    severity: "refusal",
  },
  resource_operation_unknown: {
    summary: "A resource operation names a class that is not an action or query.",
    cause:
      "A resource's `operations` option gives an operation a class, but that class is no action or query of this member or of a member it depends on.",
    fix: "Name an action or query class this member declares or depends on, or use `true` for the standard read gen writes.",
    phase: "host",
    severity: "refusal",
  },
  resource_unloadable: {
    summary: "A resource file could not be imported to record its tree.",
    cause:
      "gen imported the resource file through the module loader and the import failed, or the loader returned nothing for that file.",
    fix: "Fix the import error in the resource file or in what it imports, and make sure the file loads without starting anything.",
    phase: "discover",
    severity: "refusal",
  },
  route_duplicate: {
    summary: "Two packages of an app ship the same route, or a package ships one the app owns.",
    cause:
      "Two packages the app depends on both ship a route with the same key, or a package ships a route whose key is also one of the app's own routes.",
    fix: "Depend on only one of the two packages, or rename the route file in the package or the app that owns it.",
    phase: "host",
    severity: "refusal",
  },
  runtime_name_collision: {
    summary: "Two service runtime resources get the same name.",
    cause:
      "Two resources of one kind (on the same topic for subscriptions, on the same cluster for keyspaces) resolve to one name, by default or through the names adopted in `defineService({ encore })`.",
    fix: "Adopt a distinct name for one of them in `defineService({ encore })`.",
    phase: "host",
    severity: "refusal",
  },
  runtime_name_invalid: {
    summary: "A name or setting adopted in `defineService({ encore })` is not valid.",
    cause:
      'The `encore` section of `defineService` breaks a rule: it is not static inline data, a map is not a map of subjects to names, a name or `encore.paths.prefix` fails its pattern, or `encore.cluster` is declared wrongly (no eviction policy, a `declared` value other than `"elsewhere"`, or a keyspace gen declares for the `encore` cache driver redeclared).',
    fix: "Write the adopted names inline in `defineService({ encore: { ... } })`, in the shape the existing app declares them, following the pattern and example gen prints.",
    phase: "host",
    severity: "refusal",
  },
  runtime_name_unknown: {
    summary: "A name adopted in `defineService({ encore })` matches nothing the service has.",
    cause:
      "An `encore.<map>` entry names a subject the service has no resource of, or `encore.cluster` names a cache cluster although runway never selects the `encore` cache driver for the service.",
    fix: "Key the adopted name by a subject the service has, or remove the row. For a cluster, set `config.cache.driver: encore` for an environment in `runway.yaml`, or remove `cluster`.",
    phase: "host",
    severity: "refusal",
  },
  runtime_output_ignored: {
    summary: "Git ignores generated files that the hosted build needs.",
    cause:
      "This is a warning: git ignores some of the committed output that gen writes for an app member, and the hosted build runs from git without running gen.",
    fix: "Stop ignoring the member's `.stackra` folder and the output folders gen names in the ignore file, then commit those files.",
    phase: "host",
    severity: "warning",
  },
  runway_engine_block_removed: {
    summary:
      "The root `runway.yaml` still carries the `providers.encore` block that 0.34.0 removed.",
    cause:
      "The root `runway.yaml` still has a `providers.encore` block. Stackra 0.34.0 removed it, because Stackra runs the engine itself and needs no app key.",
    fix: "Delete the `providers.encore` block from `runway.yaml`.",
    phase: "host",
    severity: "refusal",
  },
  schema_dependency_missing: {
    summary: "A generated schemas file imports a package the member does not declare.",
    cause:
      "A file under the generated schemas folder imports `zod` or a `@stackra/*` package that is missing from the member's `package.json` dependencies.",
    fix: "Add the named package (often `zod`) to the dependencies in `package.json`, install, and run `stackra gen` again.",
    phase: "emit",
    severity: "refusal",
  },
  searchable_columns_drift: {
    summary: "The `@Searchable` facet no longer matches the latest search columns migration.",
    cause:
      "A model's `@Searchable` text or filter fields differ from those in the latest `t.searchable` migration call for its table, so the search columns describe other fields than the documents hold.",
    fix: "Add a migration whose `up()` calls `t.searchable` with the new fields and a higher `version` (the expand step), run `stackra search:reindex` for the model until `stackra search:status` shows the new version valid, then add a migration that renames the new columns over the live ones. Or restore the facet to match the migration.",
    phase: "check",
    severity: "refusal",
  },
  searchable_semantic_ai_never: {
    summary: "Semantic search embeds a field whose data class forbids model providers.",
    cause:
      "A model is `@Searchable` with `semantic: true` and a path in its `text` ends at a field whose data class says `ai: never`.",
    fix: "Drop that path from the facet's `text`, or drop `semantic: true`, since lexical search never leaves the database.",
    phase: "check",
    severity: "refusal",
  },
  secret_name_missing: {
    summary: "A `@Secret` decorator does not name its secret with an upper-case literal.",
    cause:
      "`@Secret` has no argument, or its first argument is not a string literal in SCREAMING_SNAKE case.",
    fix: 'Write `@Secret("PROVIDER_PURPOSE")`, such as `@Secret("RESEND_API_KEY")`; the value comes from the secret store.',
    phase: "discover",
    severity: "refusal",
  },
  secret_output_kept: {
    summary: "An action returns a secret-like field that the idempotency store would keep.",
    cause:
      "An action that does not declare `idempotency: Idempotency.Never` returns an output field whose name reads as a credential (such as secret, password or token) and is not marked `@ShownOnce` or hidden. This is a warning, from a name heuristic.",
    fix: "Mark the field `@ShownOnce` so a replay omits it with `secretOmitted: true`, or declare `idempotency: Idempotency.Never` when a retry may safely run twice.",
    phase: "check",
    severity: "warning",
  },
  sequence_misplaced: {
    summary: "A sequence file sits outside its module's `database/sequences/` folder.",
    cause:
      "A `Sequence` class is declared in a file whose path is not `database/sequences/` followed by a lowercase, hyphenated name ending in `.sequence.ts`.",
    fix: "Move the file to `src/modules/` followed by the module name, then `database/sequences/` and the name ending in `.sequence.ts`. For a package, use `src/node/database/sequences/`.",
    phase: "check",
    severity: "refusal",
  },
  service_app_nested: {
    summary: "An authored `encore.app` sits inside a service that is already part of a host app.",
    cause:
      "A service inside an existing host app has its own authored `encore.app` at the member root, so the service runtime would see two apps.",
    fix: "Move its settings into the host app's own `encore.app` and delete the one at the member root.",
    phase: "host",
    severity: "refusal",
  },
  service_app_stray: {
    summary: "An `encore.app` sits outside the service member.",
    cause:
      "An `encore.app` exists at the repository root, above the service member, although gen writes the service runtime's only app file at the service member's root.",
    fix: "Delete the stray `encore.app` gen names; gen writes the service runtime's app file itself.",
    phase: "host",
    severity: "refusal",
  },
  service_endpoints_invalid: {
    summary: "The `encore.endpoints` section of `stackra.config.ts` is invalid.",
    cause:
      "`encore.endpoints` in `stackra.config.ts` is set on a member that is not a service, has a mode that is not a valid endpoint mode, sets `actor` in raw mode, or has an `actor` without a valid `from` and `name` or with malformed `keyFields`.",
    fix: "Follow the fix gen prints: remove `encore.endpoints` from a non-service, write a valid `mode` (typed, or raw as the default), and give `actor` as an exported function named by `from` and `name`.",
    phase: "check",
    severity: "refusal",
  },
  settings_group_conflict: {
    summary: "Two settings classes derive the same settings group.",
    cause:
      "Two settings classes in this member, or one here and one in a dependency, or two dependencies, derive one group key from their class names.",
    fix: "Rename one class so its stem differs, or override the other class in `src/overrides/`. For two dependencies, drop one or have one package rename its class.",
    phase: "emit",
    severity: "refusal",
  },
  settings_group_key_empty: {
    summary: "A settings class derives an empty group key.",
    cause:
      "A settings class has a name from which gen derives no group key, and the settings runtime refuses a class with none.",
    fix: "Name the class with a group stem and the `Settings` suffix, such as `OrdersSettings`.",
    phase: "emit",
    severity: "refusal",
  },
  settings_key_unresolved: {
    summary: "A picked setting key does not name a setting field of this member.",
    cause:
      "In a class that picks settings, an element of the picked list is not written as the settings base name, a group and a name, or no settings class of this member for that group declares that name.",
    fix: "Pick each key as the settings base name, then the group, then the name, inside an array literal, and declare the field in this member's settings class for that group.",
    phase: "discover",
    severity: "refusal",
  },
  settings_scope_widened: {
    summary: "A setting lists scopes that its enclosing class or section does not allow.",
    cause:
      "A setting field or section field lists scopes that are not within the scopes of the class or section that encloses it.",
    fix: "List only scopes that the enclosing class or section allows, or widen the scopes of the enclosing class.",
    phase: "emit",
    severity: "refusal",
  },
  settings_too_deep: {
    summary: "A settings section contains another schema.",
    cause:
      "A section class used as a settings field has a field that is itself a schema, but sections nest one level deep only.",
    fix: "Flatten the nested field into the section.",
    phase: "emit",
    severity: "refusal",
  },
  settings_unsupported_type: {
    summary: "A settings field has a type that no setting can hold.",
    cause:
      "A settings field has a type that gen cannot turn into a setting key, or a section field points to a schema class that gen cannot read in this member.",
    fix: "Type the field as boolean, number, string, a brand, an enum, a `PublicId` of a connection, or an array of strings or of an enum. For a section, declare it as a schema class of this member.",
    phase: "emit",
    severity: "refusal",
  },
  shape_decorator_type_mismatch: {
    summary: "A shape decorator is applied to a field type it does not fit.",
    cause:
      "A rule decorator such as `@Str` or `@Int` sits on a field whose type it does not apply to, or `each: true` is used on a field that is not an array or map of the matching element type.",
    fix: "Remove the decorator, or change the field type to one the decorator applies to; remove `each: true` if the field is not an array or map.",
    phase: "discover",
    severity: "refusal",
  },
  shape_default_member_unresolved: {
    summary: "A field default names an enum or constant member that does not exist.",
    cause:
      "The default is a property access whose owner resolves, such as an enum, but the owner has no member with that name, often because a case was renamed.",
    fix: "Use a member the owner has, or check the import of the owner.",
    phase: "discover",
    severity: "refusal",
  },
  shape_default_not_constant: {
    summary: "A field default is not a constant gen can read.",
    cause:
      "The default value of a shape field is an expression gen cannot evaluate statically, such as a call with non-constant arguments, an unknown call or a class value.",
    fix: "Use a literal, an enum case, a literal-typed constant, null, an empty array, an empty object, or `Duration` or `Money.of` values, and compute other values in the class's `create` method.",
    phase: "discover",
    severity: "refusal",
  },
  shape_hatch_local_binding: {
    summary: "A `@Field` zod hatch uses a value declared in the same file.",
    cause:
      "The zod expression passed to `@Field` refers to a binding declared locally in the file, which the generated schema cannot import.",
    fix: "Write the zod expression inline in the hatch, or move the value to an exported constant imported with a `#` path or a package import.",
    phase: "discover",
    severity: "refusal",
  },
  shape_hatch_reason_missing: {
    summary: "A `@Field` zod hatch has no reason comment.",
    cause:
      "`@Field` with a zod expression is not preceded by a `// reason:` comment line above the field.",
    fix: "Add a `// reason:` line above `@Field` that says why no shape type fits.",
    phase: "discover",
    severity: "refusal",
  },
  shape_number_kind: {
    summary: "A number field does not say whether it is whole or decimal.",
    cause:
      "A number field has neither `@Int` nor `@Num`, or has both, or a number inside an array or map lacks `@Int` or `@Num` with `each: true`.",
    fix: "Add `@Int` for whole numbers or `@Num` for decimals above the field, using `each: true` for numbers inside an array or map, and never both on one field.",
    phase: "discover",
    severity: "refusal",
  },
  shape_rule_not_constant: {
    summary: "The arguments of a shape decorator are not constants.",
    cause:
      "A rule decorator such as `@Min` or `@Str` has an argument gen cannot read statically, or its first argument is not an object of constants.",
    fix: "Use literals or literal-typed `const` values, for example `export const MAX = 100`.",
    phase: "discover",
    severity: "refusal",
  },
  shape_unknown_type: {
    summary: "A field type is not a shape type.",
    cause:
      "A field is typed with something gen cannot map to a shape type, such as `any`, `unknown`, an inline object type, a literal type or a class that is not a Schema class or enum.",
    fix: "Use a shape type: string, a number with `@Int` or `@Num`, boolean, `Date`, an enum made with `Enum.of`, or a Schema class; move inline object fields to a Schema class and use `Json` for free-form data.",
    phase: "discover",
    severity: "refusal",
  },
  shim_authored: {
    summary: "An authored root file sits where gen writes its own config.",
    cause:
      "A tool config such as `vitest.config.ts` or `tsdown.config.ts`, the declaration tsconfig, `app.json` or `app.config.ts` exists at the member root and either does not load the generated config or conflicts with the one gen writes.",
    fix: "Merge the generated config from the `.stackra` folder into the authored file, or delete the authored file so gen writes the shim. For the Expo files, move the settings into the `expo` section of `defineApp` and delete `app.json` or `app.config.ts`.",
    phase: "emit",
    severity: "refusal",
  },
  sibling_not_exported: {
    summary: "A service injects a sibling module's service that the module does not export.",
    cause:
      "A class injects a service that belongs to another module of the same member, and that module's `Module` declaration does not list the service in `exports`.",
    fix: "Add the service to `exports` in the `exports` option of the other module's `Module` declaration, or inject something that module does export.",
    phase: "check",
    severity: "refusal",
  },
  site_cache_reads_caller: {
    summary: "A query cached per site reads the caller.",
    cause:
      "A query uses `CacheScope.Site`, which keeps one entry for every caller of a site, but it reads the caller from the context or takes an input field such as `actorId`, `userId`, `principalId`, `customerId`, `scopeId` or `tenantId`.",
    fix: "Stop reading the caller in the site-cached query, or cache it per `CacheScope.Principal` (the default) or `CacheScope.Scope`.",
    phase: "check",
    severity: "refusal",
  },
  slot_fill_duplicate: {
    summary: "Two fills target a slot that takes one fill.",
    cause:
      "Two or more components in the member fill the same slot, and that slot has `cardinality` set to one.",
    fix: 'Keep one fill per member, or declare the slot with `cardinality: "many"`.',
    phase: "check",
    severity: "refusal",
  },
  slot_key_duplicate: {
    summary: "Two slots in the member declare the same key.",
    cause: "Two slot declarations use the same slot key, so a fill could not tell them apart.",
    fix: "Give each slot its own key.",
    phase: "check",
    severity: "refusal",
  },
  slot_options_not_constant: {
    summary: "The options of `defineSlot` or `fillSlot` cannot be read without running them.",
    cause:
      "In a `defineSlot` call the `key`, `surface` or `cardinality` is not a string literal, or in a `fillSlot` call the first argument does not resolve to an imported slot or the `surface` is not a string literal.",
    fix: "Write `defineSlot` with literal `key` and `surface` values, and write `fillSlot` with an imported slot, the component and a literal `surface`.",
    phase: "discover",
    severity: "refusal",
  },
  slot_props_mismatch: {
    summary: "A fill was built against different props than its slot declares.",
    cause:
      "The props recorded for a component that fills a slot differ from the props the slot declares in the shell's manifest, by name or by type.",
    fix: "Update the shell dependency to the version the registry holds, and fix the component to match the slot's props type.",
    phase: "check",
    severity: "refusal",
  },
  slot_surface_mismatch: {
    summary: "A fill names a different surface than the slot it fills.",
    cause:
      "A component fills a slot on one surface (for example web) while the slot is declared on another.",
    fix: "Write the fill with the slot's surface, or fill the matching slot of the shell for the surface you meant.",
    phase: "check",
    severity: "refusal",
  },
  slot_undeclared: {
    summary: "A fill targets a slot the shell does not declare.",
    cause:
      "A component fills a slot by name and source package, but the shell's manifest lists no slot with that name.",
    fix: "Fill a slot the shell declares (its committed `stackra.manifest.json` lists them under `slots`), or regenerate the shell's manifest.",
    phase: "check",
    severity: "refusal",
  },
  sort_not_indexed: {
    summary: "A resource table sorts by a path that no index leads with.",
    cause:
      "A resource table has a sortable column, a default sort or a tiebreak sort on a path that is not the primary key or public id, no `@Index` leads with it, and no `@Searchable` filter names it, so the list scans the table.",
    fix: "Add `@Index` for the path to the model, or name it in the filters of `@Searchable`, or drop the sort from the table.",
    phase: "check",
    severity: "refusal",
  },
  step_up_exemption_unlisted: {
    summary: "An action declares a step-up exemption it is not allowed.",
    cause:
      "An action sets `stepUp` to an exemption object, but only the first-factor enrolment actions listed in `FIRST_FACTOR_ENROLMENT_ACTIONS` may do so.",
    fix: "Declare `stepUp: AssuranceLevel.Aal2` instead. A new enrolment action is added to `FIRST_FACTOR_ENROLMENT_ACTIONS` through a reviewed gen change.",
    phase: "check",
    severity: "refusal",
  },
  step_up_missing: {
    summary: "A high-risk action that users can call declares no step-up.",
    cause:
      "An action has a permission of risk L3 or L4, lists the user actor, and writes no `stepUp`.",
    fix: "Add `stepUp: AssuranceLevel.Aal2` to the action; it applies to user callers only.",
    phase: "check",
    severity: "staged",
  },
  stream_output_mismatch: {
    summary: "An action's `stream` option and its `handle` return type disagree.",
    cause:
      "Either the action sets `stream: true` while `handle` does not answer a `ReadableStream`, or `handle` answers a `ReadableStream` while the action does not set `stream: true`.",
    fix: "Declare `stream: true` and answer a promise of a `ReadableStream`, or do neither.",
    phase: "check",
    severity: "refusal",
  },
  surface_targets_conflict: {
    summary: "The member depends on more than one shell version line for one surface.",
    cause:
      "Dependencies in `package.json` bring in shells for the same surface that target different version lines.",
    fix: "Depend on one shell version line for that surface, the one the OS serves.",
    phase: "check",
    severity: "refusal",
  },
  token_not_a_class: {
    summary: "A constructor parameter is not typed with a class gen can inject.",
    cause:
      "A constructor parameter has no type, or its type is not a type reference gen can resolve to a class, a port or a known per-model token.",
    fix: "Type each constructor parameter with the class or port to inject, or with `Named` of the port and a name.",
    phase: "discover",
    severity: "refusal",
  },
  tool_reason_missing: {
    summary: "A tool or hatch setting that needs a written reason has none.",
    cause:
      "An action or query a user can perform says `tool: false`, or a high-risk (L3 or L4) action says `tool: true`, without a reason comment. It also fires for a `*.extend.ts` file at the member root that is not a known hatch or does not open with a `Reason:` comment.",
    fix: "Add a `// reason:` line above `tool: false` or `tool: true` saying why. For a hatch, open the file with a `// Reason:` comment, or move the setting into `stackra.config.ts`.",
    phase: "check",
    severity: "refusal",
  },
  two_declarations_in_file: {
    summary: "A file exports more than one declaration.",
    cause:
      "gen found two or more exported declarations in a file that is not an index barrel; an enum's const and its same-named type count as one.",
    fix: "Move each declaration to its own file.",
    phase: "discover",
    severity: "refusal",
  },
  typed_endpoint_query_shape: {
    summary: "A typed endpoint reads a nested field from the query string.",
    cause:
      "A typed action whose method is GET, DELETE or HEAD has an input field that is an object or a list of objects, which cannot travel in a query string.",
    fix: "Flatten the field into scalar fields, or make the call an action on POST.",
    phase: "check",
    severity: "refusal",
  },
  typed_endpoint_reserved_field: {
    summary: "A typed endpoint output has a field named `cacheControl`.",
    cause:
      "The output schema of a typed action has a field named `cacheControl`, which a typed answer sends as its Cache-Control header.",
    fix: "Rename the output field, or keep this service in raw mode.",
    phase: "check",
    severity: "refusal",
  },
  typed_endpoint_shape: {
    summary: "A typed endpoint input or output has no usable wire type.",
    cause:
      "The input or output schema of a typed action is not in the manifest or a hosted package's manifest, or it is not an object, which the service runtime refuses as a request or response type.",
    fix: "Declare the input or output as a Schema class with fields, in the member or in the hosted package whose manifest lists it, and wrap a list in a field.",
    phase: "check",
    severity: "refusal",
  },
  typed_endpoint_stream: {
    summary: "A typed endpoint declares a streaming call.",
    cause:
      "An action in a typed service sets `stream: true`, which a typed endpoint cannot answer.",
    fix: "Keep this service in raw mode, or move the streaming call to a raw-mode service.",
    phase: "check",
    severity: "refusal",
  },
  typed_endpoint_tsconfig_path: {
    summary: "A typed service's `tsconfig.json` lacks the path alias its generated code imports.",
    cause:
      "The service is in typed endpoint mode and its generated `http.ts` imports `~encore/auth`, which the service runtime's bundler resolves only through a `compilerOptions.paths` entry that `tsconfig.json` does not have.",
    fix: 'Add `"~encore/*": ["./encore.gen/*"]` to `compilerOptions.paths` of `tsconfig.json`; `stackra encore:prepare` keeps it there.',
    phase: "check",
    severity: "refusal",
  },
  webhook_event_id_undeclared: {
    summary: "An integration receives webhooks but names no event id to deduplicate on.",
    cause:
      "The `webhooks` option of an `Integration` uses a scheme other than Standard Webhooks and sets neither `webhooks.eventId` nor `webhooks.signature.idHeader`, so the inbox would key every event the same.",
    fix: "Name `webhooks.eventId` (a payload `path`, or `parts` of paths and headers) or a `webhooks.signature.idHeader`, or use `SignatureScheme.StandardWebhooks`.",
    phase: "check",
    severity: "refusal",
  },
  webhook_event_unpaired: {
    summary: "A webhook event does not match the integration and connection its package ships.",
    cause:
      "A webhook event is typed against an integration that the package's manifest does not list, or pairs an integration with a connection different from the one the manifest records.",
    fix: "Declare the event in the package that ships the integration and its connection, and regenerate that package's manifest.",
    phase: "host",
    severity: "refusal",
  },
  webhook_route_duplicate: {
    summary: "Two classes handle the same webhook type of one integration.",
    cause:
      "Two webhook events in a package, or a service event that copies one its package now ships, handle the same type of the same integration.",
    fix: "Keep one class for that webhook type: delete the service's copy and type the listener with the package's event.",
    phase: "host",
    severity: "refusal",
  },
  workflow_without_action: {
    summary: "An adapter reaches a workflow directly instead of through an action.",
    cause:
      "A class of an adapter kind (such as a controller or a listener) injects a workflow runner or workflow, or starts a workflow itself.",
    fix: "Call an action that starts the workflow with `ctx.run(XWorkflow, input)`, or, for an event, set the workflow's `startOn`.",
    phase: "check",
    severity: "refusal",
  },
} as const satisfies Record<string, RefusalEntry>;
