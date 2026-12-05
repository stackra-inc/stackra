/**
 * Stackra file contract:
 * Purpose: `parseFieldFlag(text)`, one `--field` value of `stackra make` as a generator field:
 *          `<name>:<type>[:<max>][?]`, such as `title:string:120`, `body:string:2000?` or `dueAt:date?`; a trailing
 *          `?` makes the field optional and a third part is a string's longest length.
 * Boundary: pure and lenient: the generator's input schema checks the name, the type and the length, so a bad value
 *           is refused there (`invalid_input`) with the same message the MCP tool gives.
 * Runtime: node
 * Governing contract: STA-3294 question 7 (`stackra make` shares the generators' input).
 */

/**
 * Reads one `--field` value into the field object the generators take.
 *
 * @example
 * parseFieldFlag("body:string:2000?"); // { name: "body", type: "string", max: 2000, optional: true }
 */
export function parseFieldFlag(text: string): Record<string, unknown> {
  const optional = text.endsWith("?");
  const [name = "", type = "", max] = (optional ? text.slice(0, -1) : text).split(":");
  return {
    name,
    type,
    ...(max === undefined ? {} : { max: /^\d+$/.test(max) ? Number(max) : max }),
    ...(optional ? { optional: true } : {}),
  };
}
