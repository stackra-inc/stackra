/**
 * Stackra file contract:
 * Purpose: `moduleReadme(module)`, the `README.md` the module generator writes at the root of a new module folder: its
 *          title, its contract comment, the one-sentence purpose, the key gen derives from the folder and the
 *          identities that key prefixes, where each kind of file goes, and the generators that add them.
 * Boundary: pure; documentation only. Paragraphs are filled to 100 columns as the formatter fills them. Gen defines a module by its folder (a module file that states nothing is
 *           refused as `empty_module`), so the README is the module's one file until its first model or action, and
 *           it is the file the repository's module layout allows at the module root.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 13: a module is its folder; decision 20: derived keys); ADR 0007; STA-3294
 *                     question 7.
 */
import { pascalCase, snakeCase } from "@stackra/support";

import { fillProse } from "#node/functions/fill-prose.function";
import { sentence } from "#node/functions/sentence.function";

/**
 * The README text.
 *
 * @param module - the member and module folder names and the module's purpose.
 * @example
 * moduleReadme({ member: "example", folder: "price-lists", description: "Price lists per market." });
 */
export function moduleReadme(module: {
  readonly member: string;
  readonly folder: string;
  readonly description: string;
}): string {
  const key = snakeCase(module.folder);
  const title = pascalCase(module.folder).replaceAll(/([a-z0-9])([A-Z])/g, "$1 $2");
  return [
    `# ${title} module`,
    "",
    "<!--",
    "Stackra file contract:",
    `Purpose: the README of the \`${key}\` module of the \`${module.member}\` service: what it is for, where its`,
    "files go and how to add to it.",
    "Boundary: documentation only; gen derives the module from its folder, so it needs no module file until it",
    "exports a service another module injects.",
    "Runtime: none",
    "Governing contract: ADR 0294 (decision 13: a module is its folder; decision 20: derived keys).",
    "-->",
    "",
    ...fillProse(sentence(module.description)),
    "",
    ...fillProse(
      `Key: \`${key}\`, the folder name in snake_case. Gen derives every identity here from it: a model ` +
        `\`Note\` is \`${key}.note\`, an action or query \`note.create\` is \`${key}.note.create@1\`, and its ` +
        `permission is \`${key}.note.create\`. The manifest locks these keys once \`stackra gen\` has run.`,
    ),
    "",
    "## Where files go",
    "",
    "- `models/`: the persisted models, `<name>.model.ts`.",
    "- `database/migrations/`: `NNNN-<name>.migration.ts`, numbered per module.",
    "- `actions/`: the writes, `<verb>-<resource>.action.ts`.",
    "- `queries/`: the reads, `<verb>-<resource>.query.ts`.",
    "- `schemas/`: the input and output shapes of the actions and queries.",
    "- `access/`: the permissions, `<resource>.permissions.ts`.",
    "",
    "## Add to it",
    "",
    ...fillProse(
      "Each of these refuses to overwrite a file, writes only inside this service and then runs `stackra gen`. " +
        "The `generate_model`, `generate_action` and `generate_query` tools of `stackra mcp` do the same.",
    ),
    "",
    "```bash",
    `stackra make model <Name> --member ${module.member} --module ${module.folder} --prefix <abc> --field title:string:120`,
    `stackra make action <resource>.<verb> --member ${module.member} --module ${module.folder}`,
    `stackra make query <resource>.<verb> --member ${module.member} --module ${module.folder}`,
    "```",
    "",
  ].join("\n");
}
