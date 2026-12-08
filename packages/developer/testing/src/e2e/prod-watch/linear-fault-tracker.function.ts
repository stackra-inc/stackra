/**
 * Stackra file contract:
 * Purpose: `linearFaultTracker({ apiKey, teamId })`, the Linear driver of `FaultTracker` (STA-3695; Tanel files to
 *          Linear Triage): an issue's description carries a `prod-watch-signature: <digest>` line, an open issue (not
 *          completed and not cancelled) is found by that line, a new one is created in the team (Linear puts it in
 *          Triage when the team uses it), and a repeat is a comment. The marker holds the SHA-256 of the signature in
 *          hex, never the signature itself: Linear stores a description as rich text and writes it back as markdown, so
 *          a URL in the signature comes back as a link and an underscore or asterisk comes back escaped, and a lookup
 *          by the raw text would miss the open issue and file the same fault again on every run. The readable
 *          signature is in the description too, in a code block.
 * Boundary: talks to `https://api.linear.app/graphql` with the API key as the authorization header; never logs or
 *           returns the key, which comes from the vault through the environment. `fetcher` is the global `fetch` by
 *           default, so a test passes a fake. A refused call throws an `Error` with the HTTP status or the first
 *           GraphQL error.
 * Runtime: node
 * Governing contract: STA-3695.
 */
import { createHash } from "node:crypto";

import type { FaultGroup } from "#e2e/prod-watch/fault-group.type";
import type { FaultTracker } from "#e2e/prod-watch/fault-tracker.type";

/** The marker line an issue's description carries its signature on. */
const MARKER = "prod-watch-signature:";

/**
 * The marker line of `signature`: the marker and the signature's SHA-256 in hex, text that Linear's markdown round trip
 * leaves exactly as written.
 *
 * @param signature - the fault's signature (`faultSignature`).
 * @returns `prod-watch-signature: <64 hex characters>`.
 */
function markerOf(signature: string): string {
  return `${MARKER} ${createHash("sha256").update(signature).digest("hex")}`;
}

/** The text of one sighting: the fault, where it was seen, and how often. */
function sighting(group: FaultGroup): string {
  return [
    `**${group.first.kind}** on \`${group.first.path}\`${group.first.spec === undefined ? "" : ` (${group.first.spec})`}`,
    "",
    "```",
    group.first.detail,
    "```",
    "",
    `Seen ${group.count} time(s)${group.projects.length > 0 ? ` in ${group.projects.join(", ")}` : ""}.`,
  ].join("\n");
}

/**
 * A Linear tracker for production watch alerts.
 *
 * @param options - the Linear API key, the team id, and, for a test, a fetch.
 * @example
 * const tracker = linearFaultTracker({ apiKey: process.env.LINEAR_API_KEY ?? "", teamId: process.env.LINEAR_TEAM_ID ?? "" });
 */
export function linearFaultTracker(options: {
  readonly apiKey: string;
  readonly teamId: string;
  readonly fetch?: typeof fetch;
}): FaultTracker {
  const fetcher = options.fetch ?? fetch;
  const graphql = async (
    query: string,
    variables: Record<string, unknown>,
  ): Promise<Record<string, unknown>> => {
    const response = await fetcher("https://api.linear.app/graphql", {
      method: "POST",
      headers: { authorization: options.apiKey, "content-type": "application/json" },
      body: JSON.stringify({ query, variables }),
    });
    const body = (await response.json()) as {
      data?: Record<string, unknown>;
      errors?: { message: string }[];
    };
    if (!response.ok || body.errors !== undefined)
      throw new Error(
        `Linear refused the call: ${body.errors?.[0]?.message ?? `HTTP ${response.status}`}`,
      );
    return body.data ?? {};
  };
  return {
    async findOpen(signature) {
      const data = await graphql(
        'query($marker: String!) { issues(first: 1, filter: { description: { contains: $marker }, state: { type: { nin: ["completed", "canceled"] } } }) { nodes { id } } }',
        { marker: markerOf(signature) },
      );
      const nodes = (data["issues"] as { nodes?: { id: string }[] } | undefined)?.nodes ?? [];
      return nodes[0]?.id;
    },
    async create(group) {
      const data = await graphql(
        "mutation($input: IssueCreateInput!) { issueCreate(input: $input) { issue { id } } }",
        {
          input: {
            teamId: options.teamId,
            title: `prod watch: ${group.first.kind} on ${group.first.path}`.slice(0, 200),
            description: `${sighting(group)}\n\nSignature:\n\n\`\`\`\n${group.signature}\n\`\`\`\n\n${markerOf(group.signature)}`,
          },
        },
      );
      return (data["issueCreate"] as { issue: { id: string } }).issue.id;
    },
    async comment(id, group) {
      await graphql(
        "mutation($input: CommentCreateInput!) { commentCreate(input: $input) { success } }",
        {
          input: { issueId: id, body: `Seen again.\n\n${sighting(group)}` },
        },
      );
    },
  };
}
