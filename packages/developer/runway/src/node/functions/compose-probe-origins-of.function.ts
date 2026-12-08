/**
 * Stackra file contract:
 * Purpose: `composeProbeOriginsOf(context)`, where an environment's probe routes (`GET /healthz`, `GET /readyz`) answer
 *          on this host once `up` has run (STA-3273, plan A17): one origin per replica of the member that owns them,
 *          `http://127.0.0.1:<port>`, in the order the Compose file publishes them. An app run as one image (one
 *          member, or a build with no member list) owns them on the first port. An app of several members runs one
 *          service per member, each on its own run of ports (member N's follow member N-1's, `composeDeployOf`), and
 *          the probe owner the build facts name (`probes`) serves them; the others answer only the engine's route.
 * Boundary: pure over the context and the environment's image record (`composeImagesOf`, read-only). Answers `[]`
 *           when an app of several members has no probe owner in its facts (a folder an older gen exported): no
 *           process serves the probe routes then, and the caller says so.
 * Runtime: node
 * Governing contract: the 2026-12-04 loop 1 plan, step 10; ADR 0091 (amendment of 2026-12-05: one service of each app
 *                     serves the probe routes); STA-3273; STA-3274.
 */
import { composeMembersOf } from "#core/functions/compose-members-of.function";
import { composeImagesOf } from "#node/functions/compose-images-of.function";
import type { ComposeContext } from "#node/types/compose-context.type";

/**
 * The probe owner's origins, one per replica.
 *
 * @param context - the Compose context (`readComposeContext`).
 * @example
 * composeProbeOriginsOf(context); // ["http://127.0.0.1:8080"]
 */
export function composeProbeOriginsOf(context: ComposeContext): string[] {
  const members = composeMembersOf(context.facts);
  // One service per member only when the environment runs one image per member, as the Compose file does.
  const perMember = composeImagesOf(context)?.members !== undefined;
  let first = context.hostPort;
  if (perMember) {
    const index = members.findIndex(({ member }) => member === context.facts.probes);
    if (index === -1) return [];
    first = context.hostPort + index * context.replicas;
  }
  return Array.from(
    { length: Math.max(context.replicas, 1) },
    (_, replica) => `http://127.0.0.1:${first + replica}`,
  );
}
