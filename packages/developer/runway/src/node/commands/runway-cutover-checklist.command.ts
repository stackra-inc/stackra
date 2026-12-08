/**
 * Stackra file contract:
 * Purpose: `RunwayCutoverChecklistCommand`, `runway cutover checklist --from <old host> --to <new host> [--env <env>]
 *          [--summary <file>]` (`runway cutover:checklist`): the after-cutover checklist of a host or domain move
 *          (STA-3688), generated from the repository's declared sign-in providers, identity redirect URIs and inbound
 *          webhooks (`readCutoverSources`, `cutoverChecklist`), printed as Markdown and, with `--summary`, appended to
 *          that file too, so a job writes it to its run summary (`--summary "$GITHUB_STEP_SUMMARY"`) where it cannot
 *          be missed.
 * Boundary: reads the repository and writes only the summary file it is given; names and URLs only. It changes no
 *           provider setting: each line says where a person changes it.
 * Runtime: node
 * Governing contract: STA-3688.
 */
import { appendFileSync } from "node:fs";
import { resolve } from "node:path";

import { Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { cutoverChecklist } from "#core/functions/cutover-checklist.function";
import { renderCutoverChecklist } from "#core/functions/render-cutover-checklist.function";
import { readCutoverSources } from "#node/functions/read-cutover-sources.function";
import { repositoryRoot } from "#node/functions/repository-root.function";

/** Prints the after-cutover checklist of a host move. */
export class RunwayCutoverChecklistCommand extends Command({
  name: "cutover:checklist",
  bin: true,
  description:
    "Print the after-cutover checklist of a host move: every sign-in callback, redirect URI and webhook to change, from what the repository declares",
  examples: [
    "runway cutover checklist --from app.old.example --to app.example.com",
    'runway cutover checklist --from app.old.example --to app.example.com --summary "$GITHUB_STEP_SUMMARY"',
  ],
}) {
  /** The host the app leaves. */
  @Option({ description: "The old host, bare (app.old.example)" })
  @Str
  from?: string;

  /** The host the app moves to. */
  @Option({ description: "The new host, bare (app.example.com)" })
  @Str
  to?: string;

  /** The runway environment whose identity redirect URIs are read. */
  @Option({
    description: "The runway environment whose redirect URIs are read (default production)",
  })
  @Str
  env?: string;

  /** A file the checklist is appended to as well, such as the job's run summary. */
  @Option({
    description: "Append the checklist to this file too (a job passes $GITHUB_STEP_SUMMARY)",
  })
  @Str
  summary?: string;

  /** Appends to the summary file; a test replaces it. */
  append: (path: string, text: string) => void = (path, text) => appendFileSync(path, text);

  /**
   * Prints the checklist and resolves with 0.
   *
   * @throws RunwayUnresolvedError without `--from` and `--to`, or when either is not a bare host or both are equal.
   */
  async handle(io: CommandIo): Promise<number> {
    if (this.from === undefined || this.to === undefined)
      throw new RunwayUnresolvedError("pass --from <old host> and --to <new host>");
    const root = repositoryRoot(io.cwd);
    const sources = readCutoverSources(root, this.env ?? "production");
    const items = cutoverChecklist({ oldHost: this.from, newHost: this.to, sources });
    const text = renderCutoverChecklist(items, this.from, this.to);
    for (const line of text.trimEnd().split("\n")) io.output.line(line);
    if (this.summary !== undefined) this.append(resolve(io.cwd, this.summary), `${text}\n`);
    const changes = items.filter((item) => item.phase === "change").length;
    io.output.success(
      `${changes} URLs to change: ${sources.oauth.length} sign-in providers, ${sources.redirectUris.length} redirect URIs, ${sources.webhooks.length} webhooks`,
    );
    return 0;
  }
}
