/**
 * Stackra file contract:
 * Purpose: `callRoute(call)`, the route gen's endpoint convention gives an action or query, for the doc line of the
 *          file a generator writes: `GET` for a query (`list` on the collection, `get` on `/:<resource>Id`, any other
 *          verb on `/<verb>`), and for an action `POST` to create, `PATCH` to update, `DELETE` to delete, `PUT` on
 *          `/:<resource>Id/<verb>` when the input carries the id, else `POST` on `/<verb>`; under the service's area.
 * Boundary: pure; documentation only. Gen derives the real route, and refuses a collision or an unbound parameter.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 21: endpoints follow a convention); ADR 0082 (areas); STA-3294 question 7.
 */
import { camelCase, kebabCase } from "@stackra/support";

/**
 * The method and path.
 *
 * @param call - the kind, area, the resource's plural (snake_case), the verb and whether the input has the id field.
 * @example
 * callRoute({ kind: "action", area: "app", plural: "notes", resource: "note", verb: "create", hasId: false }); // "POST /app/notes"
 */
export function callRoute(call: {
  readonly kind: "action" | "query";
  readonly area: string;
  readonly plural: string;
  readonly resource: string;
  readonly verb: string;
  readonly hasId: boolean;
}): string {
  const collection = `/${call.area}/${kebabCase(call.plural)}`;
  const id = `:${camelCase(call.resource)}Id`;
  const verb = kebabCase(call.verb);
  if (call.kind === "query") {
    if (call.verb === "list") return `GET ${collection}`;
    if (call.verb === "get") return `GET ${collection}/${id}`;
    return `GET ${collection}/${verb}`;
  }
  if (call.verb === "create") return `POST ${collection}`;
  if (call.verb === "update") return `PATCH ${collection}/${id}`;
  if (call.verb === "delete") return `DELETE ${collection}/${id}`;
  return call.hasId ? `PUT ${collection}/${id}/${verb}` : `POST ${collection}/${verb}`;
}
