/**
 * Stackra file contract:
 * Purpose: `handleRequest`: the registry's answer to one request.
 * Boundary: dispatch only; each handler owns its rule. Every request is first counted against the read or the write
 *           rate limit of its client address (STA-3976 F5); over the limit it is 429 with `Retry-After`, before any
 *           D1, R2 or KV work.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 4, 12 and 14); STA-3774 (the browser's `/` and `/@scope` answer HTML
 *                     only to a browser; every other client keeps getting JSON); STA-3826 (the cards' cover route).
 */
import { handleBrowseList } from "#src/browse/handle-browse-list";
import { handleBrowsePackage } from "#src/browse/handle-browse-package";
import { handleBrowseScope } from "#src/browse/handle-browse-scope";
import { handleCover } from "#src/browse/handle-cover";
import { wantsHtml } from "#src/browse/wants-html";
import { catalogueItem } from "#src/catalogue/catalogue-item";
import { handleEntitlements } from "#src/catalogue/handle-entitlements";
import { listCatalogue } from "#src/catalogue/list-catalogue";
import { listNamespaces } from "#src/catalogue/list-namespaces";
import { answerHost } from "#src/http/answer-host";
import { clientKey } from "#src/http/client-key";
import { failure } from "#src/http/failure";
import { parsePath } from "#src/http/parse-path";
import type { RegistryDeps } from "#src/interfaces/registry-deps.interface";
import { handleAttestations } from "#src/npm/handle-attestations";
import { handleKeys } from "#src/npm/handle-keys";
import { handleLogin } from "#src/npm/handle-login";
import { handlePackument } from "#src/npm/handle-packument";
import { handlePing } from "#src/npm/handle-ping";
import { readDistTags } from "#src/npm/read-dist-tags";
import { handleTarball } from "#src/npm/handle-tarball";
import { handleUnpublish } from "#src/npm/handle-unpublish";
import { handleVersion } from "#src/npm/handle-version";
import { handleWhoami } from "#src/npm/handle-whoami";
import { handleLicences } from "#src/licence/handle-licences";
import { exchangeToken } from "#src/oidc/exchange-token";
import { putPackage } from "#src/publish/put-package";
import { writeDistTag } from "#src/publish/write-dist-tag";

/** 405 with the allowed methods. */
const notAllowed = (allow: string): Response => failure(405, "method not allowed", { allow });
/** The answer to a write while the registry is read-only. */
const READ_ONLY =
  "registry_read_only: the registry is being moved; publishing, dist-tag and licence changes are paused, reads work";

/** Dispatches one request. */
async function dispatch(request: Request, deps: RegistryDeps): Promise<Response> {
  const url = new URL(request.url);
  const route = parsePath(url.pathname);
  const method = request.method === "HEAD" ? "GET" : request.method;
  // A data move (REGISTRY_READ_ONLY): reads go on, every write waits, so no row is lost between export and switch.
  if (deps.settings.readOnly && method !== "GET")
    return failure(503, READ_ONLY, { "retry-after": "3600" });
  switch (route.kind) {
    case "browseList": {
      if (method !== "GET") return notAllowed("GET");
      // A browser gets the home page; npm, pnpm, Yarn, curl and agents get the namespaces as JSON.
      return wantsHtml(request) ? handleBrowseList(deps, url, route.locale) : listNamespaces(deps);
    }
    case "browseScope": {
      if (method !== "GET") return notAllowed("GET");
      // A bare scope is no npm path: a client that is not a browser gets npm's 404, as before.
      return wantsHtml(request)
        ? handleBrowseScope(deps, url, route.locale, route.scope)
        : failure(404, "not_found");
    }
    case "browsePackage": {
      return method === "GET"
        ? handleBrowsePackage(deps, request, route.name, route.locale)
        : notAllowed("GET");
    }
    case "ping": {
      return method === "GET" ? handlePing() : notAllowed("GET");
    }
    case "whoami": {
      return method === "GET" ? handleWhoami(deps, request) : notAllowed("GET");
    }
    case "keys": {
      return method === "GET" ? handleKeys(deps) : notAllowed("GET");
    }
    case "login": {
      return handleLogin(deps);
    }
    case "exchange": {
      return method === "POST" ? exchangeToken(deps, request, route.name) : notAllowed("POST");
    }
    case "attestations": {
      return method === "GET"
        ? handleAttestations(deps, request, route.name, route.version)
        : notAllowed("GET");
    }
    case "distTags": {
      if (route.tag === null)
        return method === "GET" ? readDistTags(deps, request, route.name) : notAllowed("GET");
      return method === "PUT" || method === "DELETE"
        ? writeDistTag(deps, request, route.name, route.tag)
        : notAllowed("PUT, DELETE");
    }
    case "package": {
      if (method === "GET") return handlePackument(deps, request, route.name);
      if (method === "PUT") return putPackage(deps, request, route.name);
      return method === "DELETE" ? handleUnpublish() : notAllowed("GET, PUT");
    }
    case "unpublish": {
      return handleUnpublish();
    }
    case "version": {
      if (method === "DELETE") return handleUnpublish();
      return method === "GET"
        ? handleVersion(deps, request, route.name, route.spec)
        : notAllowed("GET");
    }
    case "tarball": {
      if (method === "DELETE") return handleUnpublish();
      return method === "GET"
        ? handleTarball(deps, request, route.name, route.file)
        : notAllowed("GET");
    }
    case "cover": {
      return method === "GET"
        ? handleCover(deps, request, route.name, route.version)
        : notAllowed("GET");
    }
    case "catalogue": {
      return method === "GET" ? listCatalogue(deps, url) : notAllowed("GET");
    }
    case "catalogueItem": {
      return method === "GET" ? catalogueItem(deps, route.name) : notAllowed("GET");
    }
    case "entitlements": {
      return method === "GET" ? handleEntitlements(deps, request) : notAllowed("GET");
    }
    case "licences": {
      return handleLicences(deps, request, route.rest);
    }
    case "unknown": {
      return failure(404, "not_found");
    }
  }
}

/**
 * The registry's answer to one request.
 *
 * @example
 * const response = await handleRequest(new Request("https://npm.figentra.com/-/ping"), deps);
 */
export async function handleRequest(request: Request, deps: RegistryDeps): Promise<Response> {
  try {
    // Every URL an answer names is on the host the request came in on (STA-2892).
    const settings = answerHost(deps.settings, new URL(request.url));
    // Reads and writes have separate budgets, so a burst of installs never blocks a release, and the reverse.
    const limiter = ["GET", "HEAD"].includes(request.method) ? deps.limits.read : deps.limits.write;
    if (!(await limiter.limit({ key: clientKey(request) })).success)
      return failure(
        429,
        "rate_limited: too many requests from this address; retry after a minute",
        {
          "retry-after": "60",
        },
      );
    const response = await dispatch(request, { ...deps, settings });
    return request.method === "HEAD"
      ? new Response(null, { status: response.status, headers: response.headers })
      : response;
  } catch (error) {
    // The name and message only: no handler puts a token or a request body into an error message.
    console.error(
      "stackra-registry",
      error instanceof Error ? `${error.name}: ${error.message}` : "unknown error",
    );
    return failure(500, "internal_error");
  }
}
