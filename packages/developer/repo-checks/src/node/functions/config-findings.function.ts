/**
 * Stackra file contract:
 * Purpose: `configFindings(context)`, the `config` phase of `stackra check`: JSON versus JSONC versus YAML, YAML flow
 *          mappings (each file must also parse), `.stackra/` in `.gitignore`, golden files git would ignore (STA-1807), the ADR number register (STA-1732), the ADR index and the ADR links of customer pages (STA-2851), mise npm pins that match the catalogs (STA-1865), gen tasks that carry STACKRA_GEN_STRICT, a current `.agents/constitution.md`, the skill and agent source rules (STA-2098 H6), an upgrade note for every breaking `@stackra/*` release (STA-2835) and one version per changesets fixed group (STA-3930).
 * Boundary: reads the listed files; returns findings and never prints.
 * Runtime: node
 * Governing contract: the YAML standard (STA-299); ADR 0295 (decision 5); STA-1732; ADR 0013 (decision 5); STA-2851.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { ADR_INDEX_PATH } from "#node/constants/adr-index-path.constant";
import { ADR_PAGE_PATH } from "#node/constants/adr-page-path.constant";
import { agentSourceFindings } from "#node/functions/agent-source-findings.function";
import { checkAdrIndex } from "#node/functions/check-adr-index.function";
import { checkAdrNumbers } from "#node/functions/check-adr-numbers.function";
import { checkCustomerAdrLinks } from "#node/functions/check-customer-adr-links.function";
import { checkGenStrictEnv } from "#node/functions/check-gen-strict-env.function";
import { checkGitignore } from "#node/functions/check-gitignore.function";
import { checkJsonConfigs } from "#node/functions/check-json-configs.function";
import { checkLockstepVersions } from "#node/functions/check-lockstep-versions.function";
import { checkToolPins } from "#node/functions/check-tool-pins.function";
import { checkVitestPair } from "#node/functions/check-vitest-pair.function";
import { checkYamlFlowMaps } from "#node/functions/check-yaml-flow-maps.function";
import { constitutionFindings } from "#node/functions/constitution-findings.function";
import { fillTemplateTokens } from "#node/functions/fill-template-tokens.function";
import { ignoredGoldenFindings } from "#node/functions/ignored-golden-findings.function";
import { isRepoOwnedYaml } from "#node/functions/is-repo-owned-yaml.function";
import { releaseNoteFindings } from "#node/functions/release-note-findings.function";
import type { RawFinding } from "#node/types/raw-finding.type";
import type { RepoContext } from "#node/types/repo-context.type";
import type { TextFile } from "#node/types/text-file.type";
import type { ReleaseMember } from "#node/types/release-member.type";

/** A customer page, whose ADR links `checkCustomerAdrLinks` reads. */
const CUSTOMER_PAGE = /^apps\/docs\/src\/docs\/customers\/.+\.mdx$/;

/** A workspace member's package.json, in the layout pnpm-workspace.yaml lists (STA-3930). */
const MEMBER_MANIFEST =
  /^(?:(?:apps|services|templates|workers)\/[^/]+|packages\/[^/]+\/[^/]+)\/package\.json$/;

/** A file's text, or undefined when it is missing. */
const readIf = (path: string): string | undefined =>
  existsSync(path) ? readFileSync(path, "utf8") : undefined;

/** Repository-level raw findings of one rule. */
const of = (rule: string, texts: readonly string[]): RawFinding[] =>
  texts.map((text) => ({ rule, dir: "", text }));

/**
 * The config findings of the repository.
 *
 * @param context - the root and its file list.
 * @example
 * configFindings(readRepoContext(root));
 */
export function configFindings(context: RepoContext): RawFinding[] {
  const { root, files } = context;
  const gitignore = join(root, ".gitignore");
  const numbers = join(root, "apps/docs/adr/numbers.yaml");
  const docs: TextFile[] = files
    .filter((path) => ADR_PAGE_PATH.test(path) || CUSTOMER_PAGE.test(path))
    .map((path) => ({ path, text: readFileSync(join(root, path), "utf8") }));
  return [
    ...of("json-configs", checkJsonConfigs(files)),
    ...files
      .filter(isRepoOwnedYaml)
      .flatMap((p) =>
        of(
          "yaml-flow-maps",
          checkYamlFlowMaps(p, fillTemplateTokens(p, readFileSync(join(root, p), "utf8"))),
        ),
      ),
    ...of(
      "gitignore-stackra",
      checkGitignore(
        existsSync(gitignore) ? readFileSync(gitignore, "utf8") : undefined,
        context.files.some((file) => /^services\/[^/]+\/package\.json$/.test(file)),
      ),
    ),
    ...ignoredGoldenFindings(context),
    ...constitutionFindings(context),
    ...agentSourceFindings(context),
    ...of(
      "adr-numbers",
      checkAdrNumbers(files, existsSync(numbers) ? readFileSync(numbers, "utf8") : undefined),
    ),
    ...of("adr-index", checkAdrIndex(docs, readIf(join(root, ADR_INDEX_PATH)), readIf(numbers))),
    ...of("customer-adr-links", checkCustomerAdrLinks(docs)),
    ...of(
      "tool-pins",
      checkToolPins(readIf(join(root, "mise.toml")), readIf(join(root, "pnpm-workspace.yaml"))),
    ),
    ...of("vitest-pair", checkVitestPair(readIf(join(root, "pnpm-workspace.yaml")))),
    ...of("gen-strict-env", checkGenStrictEnv(readIf(join(root, "turbo.jsonc")))),
    ...releaseNoteFindings(context),
    ...of(
      "lockstep-versions",
      checkLockstepVersions(
        readIf(join(root, ".changeset/config.json")),
        files
          .filter((path) => MEMBER_MANIFEST.test(path))
          .map((path): ReleaseMember => {
            const json = JSON.parse(readFileSync(join(root, path), "utf8")) as Record<
              string,
              unknown
            >;
            return {
              path,
              name: String(json["name"] ?? ""),
              version: String(json["version"] ?? ""),
              private: json["private"] === true,
            };
          }),
      ),
    ),
  ];
}
