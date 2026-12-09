/**
 * Stackra file contract:
 * Purpose: `ALLOWED`, the intended copies the duplicate-export check exempts: the same exported name in more than one
 *          package on purpose, each with its reason; a new entry needs the same (moved from
 *          `tools/scripts/duplicate-exports.mjs`).
 * Boundary: data only; permanent entries. `stackra duplicate-exports` notes an entry that no longer matches a duplicate.
 * Runtime: node
 * Governing contract: ADR 0305 (one declaration per file, one home per concept); stackra-224 (STA-1382).
 */

/** Intended copies: name to the reason it is declared in more than one package. */
export const ALLOWED: Readonly<Record<string, string>> = Object.freeze({
  kebabCase:
    "coding-standard has no workspace dependency by design (oxlint loads it alone) and splits acronym runs for file names; everyone else imports @stackra/support",
  pascalCase:
    "coding-standard has no workspace dependency by design (oxlint loads it alone); everyone else imports @stackra/support",
  KIND_BASES:
    "coding-standard has no workspace dependency by design, so it keeps its own kind table beside gen's",
  LibraryPresetOptions:
    "tooling presets (tsdown, vitest) are tier:config with no workspace dependency (ADR 0300); each preset owns its options",
  libraryPreset:
    "tooling presets (tsdown, vitest) are tier:config with no workspace dependency (ADR 0300); each preset owns its factory",
  CalendarSystem:
    "@stackra/i18n's enum is the one source; @stackra/ui's contracts entry derives its frozen list from it (`Enum.values`), so a calendar picker iterates the same calendars",
  LocaleSwitcher:
    "@stackra/ui's drawn switcher vs @stackra/i18n's headless kit block (ADR 0504) that binds its props to the I18nProvider; i18n sits below ui and cannot import it, so the kit hands ui's switcher its props",
  LocaleSwitcherProps:
    "the props of the two LocaleSwitchers above: ui's drawn component vs i18n's headless kit block with its render function",
  // The Requirements Center (STA-3735): the domain package owns the codes and the checklist shape; the design system
  // sits below it and cannot import it, so the parts declare the same codes and row shape as their prop contract.
  RequirementCheckKind:
    "@stackra/requirements' check kinds (automatic, attested) vs @stackra/ui's Requirements Center prop contract, which mirrors the codes because ui sits below the domain package and cannot import it",
  RequirementItem:
    "@stackra/requirements' checklist row (the list query's output) vs @stackra/ui's RequirementsChecklist prop shape, the same row drawn by a design system that cannot import the domain package",
  RequirementStatus:
    "@stackra/requirements' statuses (not_started, in_progress, waiting_on_store, done) vs @stackra/ui's status chip codes, mirrored because ui cannot import the domain package",
  RequirementStep:
    "@stackra/requirements' catalogue step vs @stackra/ui's steps drawer prop shape, mirrored because ui cannot import the domain package",
  RequirementStore:
    "@stackra/requirements' store codes (app_store, google_play, as runway's MobileStoreAccount) vs @stackra/ui's store switcher codes, mirrored because ui cannot import the domain package",
  // Two concepts that share a name.
  DATABASE_SETUP_SETTINGS:
    "@stackra/infra-aws-runtime's Fargate task that creates a Postgres resource's planned extensions vs @stackra/infra-gcp's Cloud Run job for the same step; each provider's own facts (image path, size, timeout), no shared fields to move",
  PushPermission:
    "@stackra/notifications' answer of a push registration (granted, denied, prompt) vs @stackra/platform's usePushPermission() result (the status with its request and open-settings calls)",
  PushRegistration:
    "@stackra/notifications' client port that registers this device with the notifications service vs @stackra/platform's push address a transport returns (provider and token)",
  FooterLink:
    "@stackra/experience's authored footer link (a LocalizedText label, content) vs @stackra/ui's Footer render prop (a resolved string label); the content layer resolves one into the other",
  RawBody:
    "@stackra/actions' raw response body of a query (an iCalendar feed, a CSV) vs @stackra/integrations' raw request body of a managed client call (a SOAP envelope); opposite directions",
  Surface:
    "@stackra/ui's Surface component vs @stackra/experience's landing surface type; different things",
  SurfaceKind:
    "@stackra/ai's kind of surface that opened an AI turn (screen, mcp_host, messaging, background) vs @stackra/experience's frame a landing surface is drawn in (web, desktop, phone)",
  settingsKeyOf:
    "the same derivation twice by design: gen keys a settings class from its source shape and never loads @stackra/settings, whose internal copy keys it from the runtime class; the two tests share their cases",
  AddressField:
    "@stackra/ui's native address field component vs @stackra/validation's address field type; different things",
  CATEGORIES:
    "repo-checks' member categories vs the showcase's component categories; different lists",
  CommentThread:
    "@stackra/collaboration's comment thread model vs @stackra/ui's native comment thread component",
  ContextMenu:
    "@stackra/navigation's native long-press menu on a navigation item vs @stackra/ui's web context menu component",
  ContextMenuProps: "the props of the two ContextMenu components above",
  FilterKind:
    "@stackra/panel's SDUI filter controls (nine codes, the spec's `control`) vs @stackra/ui's six FilterBar editors; the panel's list renderer maps one onto the other",
  Flag: "@stackra/feature-flags' Flag kind (a declared feature flag) vs @stackra/ui's web country flag component",
  CreateCommand:
    "@stackra/console's `stackra-console create` command class vs @stackra/cli's `stackra create`, which goes when stackra moves onto the console (STA-1966)",
  Meter: "@stackra/model's usage-meter decorator vs @stackra/ui's native meter component",
  Platform: "@stackra/platform's device platform port vs the showcase's web/native platform enum",
  RenderContext:
    "@stackra/console's per-run terminal driver context (mode, theme, streams) vs @stackra/experience's document render context (locale, block handlers)",
  Renderer:
    "@stackra/console's terminal output port vs @stackra/experience's L2-document-to-elements port (web and native); neither package may import the other",
  STACKRA_THEME:
    "@stackra/console's terminal theme (an ASCII logo, a gradient, an accent, a glyph) vs @stackra/tokens' design-system theme",
  Spinner:
    "@stackra/console's running-spinner handle (update, stop) vs @stackra/ui's native spinner component",
  TableColumn:
    "@stackra/console's terminal table column contract (row key, kind, alignment) vs @stackra/ui's Table component column (sort, width, pin)",
  shapeArabic:
    "@stackra/console depends on no domain package (ADR 0506 decision 5), so it shapes terminal text itself; @stackra/documents shapes PDF text",
  // One shape, kept by the design system so it depends on no domain package.
  HourCycle:
    "@stackra/ui sits below the domain packages and imports none of them (ADR 0302), so it declares the shape its component takes; @stackra/i18n's enum has the same values",
  RuleBuilder:
    "@stackra/ui sits below the domain packages and imports none of them (ADR 0302), so it declares the shape its component takes; @stackra/rules' web RuleBuilder is the domain one; ui's is the native renderer",
  RuleBuilderProps: "the props of the two RuleBuilder components above",
  RuleField:
    "@stackra/ui sits below the domain packages and imports none of them (ADR 0302), so it declares the shape its component takes; @stackra/rules maps its field onto it",
  SocialProvider:
    "@stackra/ui sits below the domain packages and imports none of them (ADR 0302), so it declares the shape its component takes; @stackra/identity's enum names the same providers",
  WidgetSize:
    "@stackra/ui sits below the domain packages and imports none of them (ADR 0302), so it declares the shape its component takes; @stackra/panel's enum has the same sizes",
  BarcodeFormat:
    "@stackra/ui sits below the domain packages and imports none of them (ADR 0302), so it declares the formats its Barcode draws; @stackra/platform's type names what a device scanner reads",
  CODE128_PATTERNS:
    "@stackra/ui depends on no helper package (ADR 0302 keeps it to config, contracts, i18n, icons, tokens and validation), so its Barcode keeps the Code 128 table beside @stackra/support's",
  RecurrenceRule:
    "@stackra/ui sits below the domain packages and imports none of them (ADR 0302), so it declares the rule its recurrence editor takes; @stackra/calendar's is the domain one",
  parseRrule:
    "@stackra/ui sits below the domain packages and imports none of them (ADR 0302), so its recurrence editor reads RRULE text itself; @stackra/calendar's parser is the domain one",
  changeOf:
    "@stackra/ui sits below the domain packages and imports none of them (ADR 0302), so its Stat computes its own change; @stackra/panel's is the panel widget's",
  periodOf:
    "@stackra/ui sits below the domain packages and imports none of them (ADR 0302), so its period picker resolves its own period; @stackra/actions' is the action input's",
  // A port's shape and the store that persists it, or a stand-in where the owner cannot be a dependency.
  ApprovalBinding:
    "@stackra/actions' contract type of a parked call vs @stackra/tenancy's model that stores it for the approval-binding store; the model's name derives its locked key and table (ADR 0509)",
  StepUpRequiredError:
    "@stackra/actions' testing stand-in for its memory ActorStatusCheck, since actions cannot depend on @stackra/identity, whose refusal of the same code is the real one",
  DbMigrateCommand:
    "@stackra/cli's `stackra db:migrate` (the release step, any environment) loads the member's own @stackra/database/node at run time, so the CLI never depends on MikroORM; @stackra/database's is the command that member's console runs",
  DbRollbackCommand:
    "@stackra/cli's `stackra db:rollback` refuses staging and production before it loads the member's @stackra/database/node, so the CLI never depends on MikroORM; @stackra/database's is the command that member's console runs",
  DatabaseRunner:
    "@stackra/cli declares the runner shape it needs and loads @stackra/database/node from the member at run time, so the CLI never depends on MikroORM; the database package's service is the real runner",
  // The Cloudflare Workers target (ADR 0542): each `./worker` entry is self-contained.
  DurableObjectNamespaceLike:
    "the structural Durable Object namespace each of @stackra/cache, @stackra/locking and @stackra/realtime binds; each ./worker entry types only the methods it calls, so no Workers package depends on another's worker entry for a type",
  DurableObjectStateLike:
    "the structural Durable Object state @stackra/locking's LockObject and @stackra/realtime's room object read; each types only the storage calls its own object makes, with no dependency between the two worker entries",
  shardName:
    "the object name of a shard in @stackra/cache's and in @stackra/locking's own Durable Object namespace (two namespaces, so the same text names different objects), kept in each worker entry so neither depends on the other",
  shardOf:
    "the key-to-shard hash of @stackra/cache and of @stackra/locking, each over its own shard count setting and namespace, kept in each worker entry so neither depends on the other",
  workerBinding:
    "the one-line read of a Worker binding from `cloudflare:workers` in each package with a ./worker driver; each package keeps its own so its tests mock that file alone and no worker entry imports another package's worker entry",
  WorkerBuildFacts:
    "@stackra/gen writes worker-facts.json and @stackra/runway parses it with its own zod schema; neither package depends on the other, and a shared test parses gen's fixture with runway's schema so the shapes stay equal",
  WorkerVersionProof:
    "@stackra/app's interface of the version binding, header and route a Worker answers with vs @stackra/runway's enum of the proofs a deploy checks (header, route); different things",
  // The dev token signer (STA-3917): the CLI keeps its own copy of @stackra/app's, so `pnpm dlx @stackra/cli` does not
  // install the app runtime.
  createDevIssuerKey:
    "the CLI signs dev tokens without installing the @stackra/app runtime (STA-3917, slim CLI); the app keeps the verifier, and the CLI's dev-issuer.constant.test.ts holds the copy equal to the app's",
  DEV_ISSUER:
    "the CLI signs dev tokens without installing the @stackra/app runtime (STA-3917, slim CLI); the app keeps the verifier, and the CLI's dev-issuer.constant.test.ts holds the copy equal to the app's",
  DevIssuerKey:
    "the CLI signs dev tokens without installing the @stackra/app runtime (STA-3917, slim CLI); the app keeps the verifier, and the CLI's dev-issuer.constant.test.ts holds the copy equal to the app's",
  DevTokenClaims:
    "the CLI signs dev tokens without installing the @stackra/app runtime (STA-3917, slim CLI); the app keeps the verifier, and the CLI's dev-issuer.constant.test.ts holds the copy equal to the app's",
  mintDevToken:
    "the CLI signs dev tokens without installing the @stackra/app runtime (STA-3917, slim CLI); the app keeps the verifier, and the CLI's dev-issuer.constant.test.ts holds the copy equal to the app's",
});
