/**
 * Stackra file contract:
 * Purpose: `checkSystemActorFallback(path, text, allowance)`, ADR 0495's rule (amendment of 2026-12-09, STA-3981): runtime
 *          source never creates a platform actor (`ActorKind.System`) as a fallback, because the policy gives a platform
 *          actor every permission and `CallIsolation` gives it the tenant of the scope it is handed, so any wire input
 *          that reaches one runs as the most privileged actor of the tenant it names.
 * Boundary: pure, text only. A line counts when it builds the actor (`kind: ActorKind.System`), picks it in a
 *           conditional (`? ActorKind.System`, `: ActorKind.System`), or falls back to a platform-actor constant
 *           (`?? PLATFORM_ACTOR`, `|| SYSTEM_ACTOR`) or names one (`PLATFORM_ACTOR = …`). Comment lines, a comparison
 *           (`=== ActorKind.System`), an action's `actors: [...]` declaration and a type are not creations. `allowance`
 *           is the file's `SYSTEM_ACTOR_ALLOWED` entry: findings only once the file has more such lines than it allows.
 * Runtime: node
 * Governing contract: ADR 0495 (decision 2, amendment of 2026-12-09); ADR 0098 (the verified actor); STA-3981.
 */
import type { SystemActorAllowance } from "#node/types/system-actor-allowance.type";

/** A line that builds, picks or falls back to a platform actor. */
const CREATES_SYSTEM_ACTOR = new RegExp(
  [
    String.raw`\bkind\s*:\s*ActorKind\.System\b`,
    String.raw`[?:]\s*ActorKind\.System\b`,
    String.raw`(?:\?\?|\|\|)\s*\w*(?:PLATFORM|SYSTEM)_ACTOR\b`,
    String.raw`\b(?:PLATFORM|SYSTEM)_ACTOR\b\s*(?::[^=]+)?=[^=>]`,
  ].join("|"),
);

/** A comment line. */
const isComment = (line: string): boolean => /^\s*(?:\/\/|\/\*|\*)/.test(line);

/**
 * The platform-actor findings of one runtime source file.
 *
 * @param path - repository-relative, used in the findings.
 * @param text - the file's contents.
 * @param allowance - the file's reviewed `SYSTEM_ACTOR_ALLOWED` entry, if it has one.
 * @example
 * checkSystemActorFallback("packages/runtime/x/src/node/a.service.ts", source); // one finding per such line
 */
export function checkSystemActorFallback(
  path: string,
  text: string,
  allowance?: SystemActorAllowance,
): string[] {
  const lines: number[] = [];
  text.split("\n").forEach((line, index) => {
    if (!isComment(line) && CREATES_SYSTEM_ACTOR.test(line)) lines.push(index + 1);
  });
  if (lines.length <= (allowance?.count ?? 0)) return [];
  return lines.map(
    (line) =>
      `${path}:${line}: a platform actor (ActorKind.System) made in runtime source; refuse the work or run it as a ` +
      "no-grants principal (ActorKind.Anonymous), or, for the platform's own job, list the file in " +
      "SYSTEM_ACTOR_ALLOWED with the reason (ADR 0495, STA-3981)",
  );
}
