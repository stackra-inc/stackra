/**
 * Stackra file contract:
 * Purpose: unit tests of `matchWorkerRoute`: a literal segment beats a `:name` segment and both beat a trailing `/*`
 *          whatever the table order; equal scores keep table order; `*` rows answer every method; methods compare in
 *          any case; parameters are decoded (a bad escape kept as sent); a wildcard captures `rest` and needs at least
 *          one more segment; a path served under another method only, or by no row, is no match.
 * Boundary: test only; pure function, no container.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 1).
 */
import { describe, expect, it } from "@stackra/testing";

import { matchWorkerRoute } from "#worker/functions/match-worker-route.function";
import type { WorkerRoute } from "#worker/types/worker-route.type";

/** A route row with a recognisable path and no behaviour. */
const row = (method: string, path: string): WorkerRoute => ({
  method,
  path,
  anonymous: false,
  execute: () => Promise.resolve(null),
});

describe("matchWorkerRoute", () => {
  it("prefers a literal segment over a parameter, whatever the table order", () => {
    const parameter = row("GET", "/notes/:noteId");
    const literal = row("GET", "/notes/archived");
    expect(matchWorkerRoute([parameter, literal], "GET", "/notes/archived")?.route).toBe(literal);
    expect(matchWorkerRoute([literal, parameter], "GET", "/notes/archived")?.route).toBe(literal);
    expect(matchWorkerRoute([literal, parameter], "GET", "/notes/n_1")).toEqual({
      route: parameter,
      params: { noteId: "n_1" },
    });
  });

  it("prefers a parameter and a literal over a trailing wildcard", () => {
    const wildcard = row("GET", "/files/*");
    const parameter = row("GET", "/files/:name");
    const literal = row("GET", "/files/readme");
    const routes = [wildcard, parameter, literal];
    expect(matchWorkerRoute(routes, "GET", "/files/readme")?.route).toBe(literal);
    expect(matchWorkerRoute(routes, "GET", "/files/a.txt")?.route).toBe(parameter);
    expect(matchWorkerRoute(routes, "GET", "/files/a/b.txt")).toEqual({
      route: wildcard,
      params: { rest: "a/b.txt" },
    });
  });

  it("decides on the first differing segment, left to right", () => {
    const early = row("GET", "/:org/projects/:id");
    const late = row("GET", "/acme/:section/:id");
    expect(matchWorkerRoute([early, late], "GET", "/acme/projects/7")?.route).toBe(late);
  });

  it("keeps table order between rows that score the same", () => {
    const first = row("GET", "/a/:x");
    const second = row("GET", "/a/:y");
    expect(matchWorkerRoute([first, second], "GET", "/a/1")?.route).toBe(first);
  });

  it("serves every method from a * row and compares methods in any case", () => {
    const controller = row("*", "/api/auth/*");
    expect(matchWorkerRoute([controller], "delete", "/api/auth/session")?.route).toBe(controller);
    expect(matchWorkerRoute([row("post", "/notes")], "POST", "/notes")).toBeDefined();
  });

  it("decodes parameters and keeps a bad escape as sent", () => {
    const route = row("GET", "/tags/:tag");
    expect(matchWorkerRoute([route], "GET", "/tags/caf%C3%A9")?.params).toEqual({ tag: "café" });
    expect(matchWorkerRoute([route], "GET", "/tags/100%")?.params).toEqual({ tag: "100%" });
  });

  it("needs a segment for a parameter and one more segment for a wildcard", () => {
    expect(matchWorkerRoute([row("GET", "/notes/:id")], "GET", "/notes/")).toBeUndefined();
    expect(matchWorkerRoute([row("GET", "/files/*")], "GET", "/files")).toBeUndefined();
    expect(matchWorkerRoute([row("GET", "/files/*")], "GET", "/files/")?.params).toEqual({
      rest: "",
    });
  });

  it("matches no row under another method or another path", () => {
    const routes = [row("POST", "/notes"), row("GET", "/notes/:id")];
    expect(matchWorkerRoute(routes, "GET", "/notes")).toBeUndefined();
    expect(matchWorkerRoute(routes, "GET", "/nothing")).toBeUndefined();
    expect(matchWorkerRoute(routes, "GET", "/notes/1/extra")).toBeUndefined();
  });

  it("matches the root path", () => {
    const root = row("GET", "/");
    expect(matchWorkerRoute([root], "GET", "/")?.route).toBe(root);
  });
});
