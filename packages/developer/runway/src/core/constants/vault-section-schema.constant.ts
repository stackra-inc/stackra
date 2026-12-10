/**
 * Stackra file contract:
 * Purpose: `VAULT_SECTION_SCHEMA`, the `vault` section of the root `runway.yaml` (STA-3858): what one Runway run
 *          provisions in the self-hosted vault for the product, so nobody creates projects, folders or keys by hand
 *          (owner ruling of 2026-12-09). It names:
 *          - `project` and `slug`: the vault project (default: the product key, else the runway project) and the slug a
 *            create uses (the vault refuses one under five characters);
 *          - `environments`: the vault environment per runway environment (`VAULT_DEFAULTS.environments` otherwise);
 *          - `folders`: folders beyond the defaults (`/runtime`, `/runtime/data`, `/runtime/deploy`, each Worker member's
 *            `/runtime/<member>`, each Figentra Data database's migrator folder, each secret's folder);
 *          - `identities`: the machine identities (deploying box or job) that get a built-in role on the project;
 *          - `secrets`: each name's source: `generate` (a `SecretFormat`, made once when absent, never overwritten) or
 *            `from` (copied from the owning product's vault). `scope: platform` marks a name this product owns for
 *            others, copied into each of its `consumers`. An entry may also name the vault `name` it writes (when its
 *            key differs, so two folders can each hold a `TURBO_TOKEN`), another `project` it is made in (a CI project
 *            this runway provisions, such as `ci-production`), a `public-id`'s `prefix`, and `digest: sha256` to
 *            print the value's hash (STA-4008);
 *          - `runtimeFolders: false`: the project is not a product's runtime project (a CI project), so the default
 *            folders (`/runtime`, `/runtime/data`, `/runtime/deploy`, each Worker member's) are not made;
 *          - `deploy: false`: `stackra deploy` does not run this section; only `runway vault ensure` and
 *            `runway secrets ensure` do (a CI project the deploy job has no access to).
 *          A name a Stackra package reads (`FRAMEWORK_SECRETS`) may only be declared in the format that package reads:
 *          another format, a literal outside its allowed values, or a `generate` for a name another command issues
 *          (`ZITADEL_CLAIMS_SIGNING_KEY`, issued by `runway identity apply`) is refused.
 * Boundary: names, formats and sizes only: a runway never holds a value (ADR 0173), and a `literal` is configuration,
 *           not a secret. Strict, so a misspelt key fails. Each entry holds exactly one of `generate` and `from`; the
 *           options a format does not read are refused rather than ignored.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendments of 2026-12-09: Runway provisions the vault; framework secret formats);
 *                     ADR 0173; STA-3858; STA-4008.
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { FRAMEWORK_SECRETS } from "#core/constants/framework-secrets.constant";
import { SecretFormat } from "#core/enums/secret-format.enum";
import { RunwayEnvironment } from "#core/enums/runway-environment.enum";

/** A runway environment name. */
const ENVIRONMENT = z.enum(
  Enum.values(RunwayEnvironment) as [RunwayEnvironment, ...RunwayEnvironment[]],
);

/** A lower-case project or product name. */
const NAME = z.string().regex(/^[a-z][a-z0-9-]*$/, "Expected a lower-case name");

/** An absolute vault folder path: `/`, or segments of lower-case letters, digits, `_` and `-`, no trailing slash. */
const VAULT_PATH = z
  .string()
  .regex(
    /^\/(?:[a-z0-9_-]+(?:\/[a-z0-9_-]+)*)?$/,
    "Expected an absolute vault path such as /runtime/platform",
  );

/** A vault environment slug (`prod`). */
const VAULT_ENVIRONMENT = z
  .string()
  .regex(/^[a-z][a-z0-9-]*$/, "Expected a vault environment slug");

/** Another product's folder: its project and path (`/runtime` by default). */
const OTHER_FOLDER = z.strictObject({ project: NAME, path: VAULT_PATH.optional() });

/** The formats that make random bytes and so read `bytes`. */
const BYTE_FORMATS: readonly string[] = [
  SecretFormat.Random32,
  SecretFormat.HmacKey,
  SecretFormat.RotationSlot,
  SecretFormat.KeySet,
];

/** A SCREAMING_SNAKE secret name. */
const SECRET_NAME = z.string().regex(/^[A-Z][A-Z0-9_]*$/, "Expected a SCREAMING_SNAKE secret name");

/** One declared secret. */
const SECRET_SCHEMA = z
  .strictObject({
    name: SECRET_NAME.optional(),
    project: NAME.optional(),
    generate: z.enum(Enum.values(SecretFormat) as [SecretFormat, ...SecretFormat[]]).optional(),
    prefix: z
      .string()
      .regex(/^[a-z]{2,6}$/, "Expected 2 to 6 lower-case letters")
      .optional(),
    digest: z.literal("sha256").optional(),
    bytes: z.int().min(16).max(128).optional(),
    length: z.int().min(16).max(128).optional(),
    count: z.int().min(1).max(8).optional(),
    value: z.string().min(1).max(2000).optional(),
    comment: z.string().max(200).optional(),
    path: VAULT_PATH.optional(),
    scope: z.enum(["product", "platform"]).default("product"),
    consumers: z.array(OTHER_FOLDER).optional(),
    from: OTHER_FOLDER.optional(),
    environments: z.array(ENVIRONMENT).min(1).optional(),
  })
  .superRefine((entry, context) => {
    const issue = (path: string, message: string): void =>
      context.addIssue({ code: "custom", path: [path], message });
    if ((entry.generate === undefined) === (entry.from === undefined))
      issue(
        "generate",
        "Name exactly one source: generate (this product makes it) or from (another product owns it)",
      );
    const format = entry.generate;
    if (entry.bytes !== undefined && (format === undefined || !BYTE_FORMATS.includes(format)))
      issue("bytes", `bytes is read by ${BYTE_FORMATS.join(", ")} only`);
    if (entry.length !== undefined && format !== SecretFormat.Password)
      issue("length", "length is read by password only");
    if (entry.count !== undefined && format !== SecretFormat.KeySet)
      issue("count", "count is read by key-set only");
    if (format === SecretFormat.Literal && entry.value === undefined)
      issue("value", "A literal needs its value (a template over {environment} and {project})");
    if (entry.value !== undefined && format !== SecretFormat.Literal)
      issue("value", "value is read by literal only; a runway never holds a secret value");
    if (entry.consumers !== undefined && entry.scope !== "platform")
      issue("consumers", "Only a scope: platform secret is copied into consumers");
    if (entry.from !== undefined && entry.scope === "platform")
      issue("scope", "A secret copied from another product is not this product's to share");
    if (format === SecretFormat.PublicId && entry.prefix === undefined)
      issue("prefix", "A public-id needs its prefix (scp)");
    if (entry.prefix !== undefined && format !== SecretFormat.PublicId)
      issue("prefix", "prefix is read by public-id only");
    if (entry.digest !== undefined && format === SecretFormat.Ed25519KeyPair)
      issue("digest", "A key pair prints its public half, never a digest of the private key");
    if (entry.project !== undefined && (entry.from !== undefined || entry.scope === "platform"))
      issue("project", "Only a secret this runway makes may name another project");
  });

/**
 * Refuses a declaration that contradicts the framework row of its vault name: another format, a literal outside the
 * allowed values, or a `generate` for a name another command issues.
 */
function checkFrameworkSecrets(
  secrets: Readonly<Record<string, z.infer<typeof SECRET_SCHEMA>>>,
  context: z.RefinementCtx,
): void {
  for (const [key, entry] of Object.entries(secrets)) {
    const name = entry.name ?? key;
    const row = FRAMEWORK_SECRETS[name];
    if (row === undefined || entry.generate === undefined) continue;
    const issue = (message: string): void =>
      context.addIssue({ code: "custom", path: [key, "generate"], message });
    if (row.issuedBy !== undefined)
      issue(`${name} is issued by ${row.issuedBy} (${row.expects}); do not declare a generator`);
    else if (row.format !== entry.generate)
      issue(`${name} is read by ${row.reader} as ${row.expects}: declare generate: ${row.format}`);
    else if (row.allowed !== undefined && !row.allowed.includes(entry.value ?? ""))
      issue(`${name} takes one of ${row.allowed.join(", ")} (${row.reader})`);
  }
}

/** Refuses two entries that write one vault name into one project and folder. */
function checkUniqueTargets(
  secrets: Readonly<Record<string, z.infer<typeof SECRET_SCHEMA>>>,
  context: z.RefinementCtx,
): void {
  const seen = new Map<string, string>();
  for (const [key, entry] of Object.entries(secrets)) {
    const target = `${entry.project ?? ""}:${entry.path ?? ""}/${entry.name ?? key}`;
    const held = seen.get(target);
    if (held !== undefined)
      context.addIssue({
        code: "custom",
        path: [key, "name"],
        message: `${key} writes the same vault name and folder as ${held}`,
      });
    seen.set(target, key);
  }
}

/** The root runway's `vault` section. */
export const VAULT_SECTION_SCHEMA = z.strictObject({
  project: NAME.optional(),
  slug: z
    .string()
    .regex(
      /^[a-z0-9][a-z0-9-]{4,35}$/,
      "Expected a slug of 5 to 36 lower-case letters, digits and dashes",
    )
    .optional(),
  environments: z.partialRecord(ENVIRONMENT, VAULT_ENVIRONMENT).optional(),
  folders: z.array(VAULT_PATH).optional(),
  identities: z
    .array(
      z.strictObject({
        name: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.-]*$/, "Expected a machine identity name"),
        role: z.enum(["member", "viewer", "admin"]).optional(),
      }),
    )
    .optional(),
  runtimeFolders: z.boolean().optional(),
  deploy: z.boolean().optional(),
  secrets: z
    .record(SECRET_NAME, SECRET_SCHEMA)
    .superRefine((secrets, context) => {
      checkFrameworkSecrets(secrets, context);
      checkUniqueTargets(secrets, context);
    })
    .optional(),
});
