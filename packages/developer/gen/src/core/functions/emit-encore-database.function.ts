/**
 * Stackra file contract:
 * Purpose: `emitEncoreDatabase`, a service's Encore database declaration (`stackra-encore/<member>/database.ts`):
 *          one `SQLDatabase` named after the member (snake case) or by the
 *          name its manifest locks or adopts (STA-2933), whose migrations are `./migrations` beside it, the
 *          compiled `.stackra/migrations` files gen copies there (Encore takes only a local relative path), so Encore
 *          provisions the service's own logical database and applies its migrations. It hands its `connectionString` to `provideDatabaseUrl`, which
 *          `#stackra/boot` reads through `databaseUrl()` without importing this file (STA-1652).
 * Boundary: pure; written only for a service with a database (`usesDatabase`). The connection string is Encore's at
 *           run time, never read or logged here. Replicas are not an Encore declaration: the boot reads them from the
 *           runtime (`DATABASE_REPLICA_URLS`).
 * Runtime: isomorphic
 * Governing contract: ADR 0238 (decisions 1 to 3: one logical database and role per service, enforced here); ADR 0159
 *                     (the compiled migration stream); ADR 0091 (decision 2: gen emits the whole Encore app); stackra-250.
 */
import type { StackraManifest } from "@stackra/contracts";
import { snakeCase } from "@stackra/support";

import { encoreNameOf } from "#core/functions/encore-name-of.function";
import { encoreServiceFolder } from "#core/functions/encore-service-folder.function";
import { generatedHeader } from "#core/functions/generated-header.function";
import { usesDatabase } from "#core/functions/uses-database.function";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * The Encore database file of a service, or undefined when it has no database.
 *
 * @example
 * emitEncoreDatabase(commerceIr)?.path; // "stackra-encore/commerce/database.ts"
 */
export function emitEncoreDatabase(
  ir: MemberIR,
  manifest?: StackraManifest,
): GeneratedFile | undefined {
  if (!usesDatabase(ir)) return undefined;
  // The engine bundles every member of a host app into each image, so a process that hosts another member must leave
  // this database alone (STA-3273); a member without @stackra/app always provides it.
  const guarded = (ir.packages ?? []).includes("@stackra/app");
  const header = generatedHeader({
    from: "package.json and the models under src/",
    purpose: `the logical database of ${ir.package}, provisioned by Encore with the compiled migrations.`,
    boundary:
      "the one database of this service (ADR 0238); it provides its connection string to `#stackra/boot`, and " +
      "no other service reads it.",
    runtime: "node",
  });
  return {
    path: `${encoreServiceFolder(ir.member)}/database.ts`,
    content: [
      header,
      ...(guarded ? ['import { isHostedService } from "@stackra/app/server";'] : []),
      'import { provideDatabaseUrl } from "@stackra/database/node";',
      'import { SQLDatabase } from "encore.dev/storage/sqldb";',
      "",
      "/** The service's own database; Encore applies the `.up.sql` files in order. */",
      `export const database = new SQLDatabase(${JSON.stringify(manifest === undefined ? snakeCase(ir.member) : encoreNameOf(manifest, "database", "database"))}, {`,
      // Encore takes only a local relative path, so the compiled files are copied beside this one.
      '  migrations: { path: "./migrations" },',
      "});",
      "",
      "// `#stackra/boot` reads it at connect; every generated Encore file imports this one first.",
      ...(guarded
        ? [
            "// A process that hosts another member of the image (STACKRA_HOSTED_SERVICES) leaves it alone.",
            `if (isHostedService(${JSON.stringify(ir.member)})) provideDatabaseUrl(database.connectionString);`,
          ]
        : ["provideDatabaseUrl(database.connectionString);"]),
      "",
    ].join("\n"),
  };
}
