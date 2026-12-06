/**
 * Stackra file contract:
 * Purpose: `matchWorkerRoute`, the route of a request in a Workers service's route table: the row whose method
 *          matches (or is `*`) and whose path template matches the request path best, with the captured parameters.
 * Boundary: pure. Templates are compared segment by segment, left to right: a literal segment beats a `:name` segment,
 *           and both beat a trailing `/*`, whatever the table order, so the answer equals the engine router's for the
 *           same rows; two rows that score the same keep table order (the first wins). A `:name` segment matches one
 *           non-empty segment; a trailing `/*` matches one or more remaining segments (the rest may be empty after a
 *           trailing slash) and captures them as `rest`. Captured values are URI-decoded; a value that does not decode
 *           is kept as sent, as `pathParamsOf` does. A path that matches a template under another method only is
 *           reported by the caller as 405, a path that matches none as 404.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 1); `.agents/rules/http-conventions.md`.
 */
import type { WorkerRoute } from "#worker/types/worker-route.type";
import type { WorkerRouteMatch } from "#worker/types/worker-route-match.type";

/** The score of a literal segment, a `:name` segment and a trailing wildcard, in that order of precedence. */
const LITERAL = 2;
const PARAMETER = 1;
const WILDCARD = 0;

/** A segment's decoded value, or the value as sent when it is not valid percent-encoding. */
function decoded(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** How `template` matches `segments`: one score per template segment and the captured parameters, or `undefined`. */
function scored(
  template: string,
  segments: readonly string[],
): { readonly scores: readonly number[]; readonly params: Record<string, string> } | undefined {
  const parts = template.split("/").slice(1);
  const wildcard = parts.at(-1) === "*";
  const fixed = wildcard ? parts.slice(0, -1) : parts;
  // A full template matches exactly its segment count; a wildcard needs at least one more segment for `rest`.
  if (wildcard ? segments.length <= fixed.length : segments.length !== fixed.length)
    return undefined;
  const scores: number[] = [];
  const params: Record<string, string> = {};
  for (const [index, part] of fixed.entries()) {
    const segment = segments[index] ?? "";
    if (part.startsWith(":")) {
      if (segment === "") return undefined;
      params[part.slice(1)] = decoded(segment);
      scores.push(PARAMETER);
    } else {
      if (part !== segment) return undefined;
      scores.push(LITERAL);
    }
  }
  if (wildcard) {
    params["rest"] = decoded(segments.slice(fixed.length).join("/"));
    scores.push(WILDCARD);
  }
  return { scores, params };
}

/** Whether score list `left` beats `right`: the first differing segment decides; a longer full match wins a tie. */
function beats(left: readonly number[], right: readonly number[]): boolean {
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    const a = left[index] ?? -1;
    const b = right[index] ?? -1;
    if (a !== b) return a > b;
  }
  return false;
}

/**
 * The matched route, or `undefined` when no row serves `method` on `pathname`.
 *
 * @param routes - the route table, in the order gen wrote it.
 * @param method - the request method (any case).
 * @param pathname - the request path, as `new URL(request.url).pathname` gives it (still percent-encoded).
 * @example
 * matchWorkerRoute(routes, "GET", "/notes/note_1"); // { route, params: { noteId: "note_1" } }
 * matchWorkerRoute(routes, "GET", "/files/a/b.txt"); // { route: <"/files/*">, params: { rest: "a/b.txt" } }
 */
export function matchWorkerRoute(
  routes: readonly WorkerRoute[],
  method: string,
  pathname: string,
): WorkerRouteMatch | undefined {
  const wanted = method.toUpperCase();
  const segments = pathname.split("/").slice(1);
  let best:
    | {
        readonly route: WorkerRoute;
        readonly scores: readonly number[];
        readonly params: Record<string, string>;
      }
    | undefined;
  for (const route of routes) {
    if (route.method !== "*" && route.method.toUpperCase() !== wanted) continue;
    const match = scored(route.path, segments);
    if (match === undefined) continue;
    if (best === undefined || beats(match.scores, best.scores)) best = { route, ...match };
  }
  return best === undefined ? undefined : { route: best.route, params: best.params };
}
