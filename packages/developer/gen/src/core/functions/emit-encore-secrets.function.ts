/**
 * Stackra file contract:
 * Purpose: `emitEncoreSecrets`, the Encore secrets of a service (`stackra-encore/<member>/secrets.ts`): one top-level
 *          `secret("<name>")` per `@Secret` name it reads (`encoreSecretNames`), handed to `provideEncoreSecrets` of
 *          `@stackra/config` under that `@Secret` name, so the `encore` `SecretStore` driver answers each config's secret
 *          from Encore.
 * Boundary: pure; written only for a service that reads its secrets from Encore (runway `config.secrets.store:
 *           encore`) and has at least one. The Encore name is the manifest's (`encoreNameOf`,
 *           kind `secret`): the `@Secret` name itself, or the one adopted from an existing app in
 *           `defineService({ encore: { secrets } })`. Names only: no value is read, written or logged here (ADR 0173).
 *           Encore declares each secret at the top level, the only place its parser accepts `secret()`.
 * Runtime: isomorphic
 * Governing contract: ADR 0173 (nobody reads a value; secrets by name); ADR 0091 and 0124 (Encore is generated);
 *                     ADR 0294 (decision 20); STA-2933; STA-2935.
 */
import type { StackraManifest } from "@stackra/contracts";
import { camelCase } from "@stackra/support";

import { encoreNameOf } from "#core/functions/encore-name-of.function";
import { encoreSecretNames } from "#core/functions/encore-secret-names.function";
import { encoreServiceFolder } from "#core/functions/encore-service-folder.function";
import { generatedHeader } from "#core/functions/generated-header.function";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * The Encore secrets file of a service, or undefined when it reads no secret.
 *
 * @example
 * emitEncoreSecrets(ir, manifest)?.path; // "stackra-encore/shop/secrets.ts"
 */
export function emitEncoreSecrets(
  ir: MemberIR,
  manifest: StackraManifest,
): GeneratedFile | undefined {
  const names = encoreSecretNames(ir);
  if (names.length === 0) return undefined;
  const header = generatedHeader({
    from: "the @Secret fields of the service's and its hosted packages' configuration (the manifest's env section)",
    purpose: `the Encore secrets of ${ir.package}: one per @Secret name, read by the \`encore\` secret store.`,
    boundary:
      "declares each secret by name and hands its reader to `provideEncoreSecrets`; values are set with " +
      "`encore secret set` or synced by runway, never written here.",
    runtime: "node",
  });
  const rows = names.map((name) => ({
    name,
    // `secret` first, so no constant shadows an import (`SECRET` would otherwise be `secret`).
    constant: camelCase(`secret_${name.toLowerCase()}`),
    encore: encoreNameOf(manifest, "secret", name),
  }));
  return {
    path: `${encoreServiceFolder(ir.member)}/secrets.ts`,
    content: [
      header,
      'import { provideEncoreSecrets } from "@stackra/config";',
      'import { secret } from "encore.dev/config";',
      "",
      ...rows.flatMap((row) => [
        `/** The Encore secret behind \`@Secret(${JSON.stringify(row.name)})\`. */`,
        `const ${row.constant} = secret(${JSON.stringify(row.encore)});`,
        "",
      ]),
      "// The `encore` secret store of @stackra/config reads these; every generated Encore file imports this one first.",
      "provideEncoreSecrets({",
      ...rows.map((row) => `  ${row.name}: ${row.constant},`),
      "});",
      "",
    ].join("\n"),
  };
}
