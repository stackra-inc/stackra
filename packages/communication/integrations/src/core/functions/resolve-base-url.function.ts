/**
 * Stackra file contract:
 * Purpose: `resolveBaseUrl(template, lookup)`, an Integration's `baseUrl` with its `{field}` placeholders filled so that
 *          no value can move the host: a placeholder inside the host must be one whole DNS label
 *          (`^[a-z0-9-]{1,63}$`), a placeholder that is the whole host (`https://{host}/api`, a self-hosted
 *          instance) must be a host name of such labels, a placeholder anywhere else is percent-encoded for its URL
 *          part (`encodeURIComponent`), and the result must keep the template's scheme and port and, when the
 *          template names one, its host domain (the part of the host right of the last placeholder), with no user
 *          name or password. A whole-host placeholder has no declared domain: when a tenant's connection fills it, the
 *          managed client sends through the egress guard. A template that is exactly one
 *          `{field}` takes the whole URL from the value; the managed client then holds it to https (http only on an
 *          `.internal` host the platform declared) and, when a tenant's connection chose it, the egress guard.
 * Boundary: pure. A value that breaks a rule throws a `TypeError` naming the field, never the value, so a tenant value
 *           like `x@svc.internal/#` is refused before any credential is attached. Placeholders are found as
 *           `resolvePlaceholders` finds them.
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decision 6); ADR 0308 (rules 4 and 11).
 */

/** `{name}`, where the name is an identifier. */
const PLACEHOLDER = /\{([A-Za-z_$][\w$]*)\}/g;

/** A whole template that is one placeholder. */
const WHOLE = /^\{([A-Za-z_$][\w$]*)\}$/;

/** One DNS label. */
const LABEL = /^[a-z0-9-]{1,63}$/;

/** A host name of DNS labels, at least two. */
const HOST_NAME = /^[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63})+$/;

/** The template's scheme and `//`, its authority, and the rest. */
const PARTS = /^([a-z][a-z0-9+.-]*:\/\/)([^/?#]*)(.*)$/i;

/** Placeholder names in `text`. */
const namesIn = (text: string): string[] =>
  [...text.matchAll(PLACEHOLDER)].map((match) => match[1] ?? "");

/**
 * `template` with each placeholder filled from `lookup`, the host held to the template's domain.
 *
 * @throws TypeError naming the field when a value is missing, a host placeholder is not one DNS label, or the result
 *         leaves the template's scheme, port or host domain or carries credentials.
 * @example
 * resolveBaseUrl("https://{region}.api.example.com/v1", lookup); // "https://eu.api.example.com/v1"
 * resolveBaseUrl("https://{region}.api.example.com/v1", () => "x@svc.internal/#"); // throws TypeError
 */
export function resolveBaseUrl(
  template: string,
  lookup: (name: string) => string | undefined,
): string {
  const valueOf = (name: string): string => {
    const value = lookup(name);
    if (value === undefined)
      throw new TypeError(`{${name}} has no value on the connection or the integration`);
    return value;
  };
  const whole = WHOLE.exec(template)?.[1];
  if (whole !== undefined) return valueOf(whole);
  const parts = PARTS.exec(template);
  if (parts === null) throw new TypeError(`baseUrl ${template} is not an absolute URL template`);
  const [, scheme = "", authority = "", rest = ""] = parts;
  const hostTemplate = authority.replace(/^.*@/, "").replace(/:\d+$/, "");
  const wholeHost = WHOLE.test(hostTemplate);
  const filled = new Map<string, string>();
  const filledAuthority = authority.replace(PLACEHOLDER, (_match, name: string) => {
    const value = valueOf(name);
    filled.set(name, value);
    if (wholeHost ? !HOST_NAME.test(value) : !LABEL.test(value))
      throw new TypeError(
        wholeHost
          ? `{${name}} in the baseUrl must be a host name (labels of a-z, 0-9, -)`
          : `{${name}} in the baseUrl host must be one DNS label (a-z, 0-9, -)`,
      );
    return value;
  });
  const filledRest = rest.replace(PLACEHOLDER, (_match, name: string) =>
    encodeURIComponent(valueOf(name)),
  );
  const resolved = `${scheme}${filledAuthority}${filledRest}`;
  // The template with each host placeholder as a label, to read the scheme and port it declares.
  const declared = new URL(`${scheme}${authority.replace(PLACEHOLDER, "x")}`);
  const url = URL.canParse(resolved) ? new URL(resolved) : undefined;
  // The host exactly as the template spells it with the values in place: a value the URL parser would read as
  // something else (`1.2` and `0x7f.1` are IPv4 addresses) or that leaves the declared domain does not match.
  const host = hostTemplate.replace(
    PLACEHOLDER,
    (_match, field: string) => filled.get(field) ?? "",
  );
  const name = namesIn(template).join(", ");
  if (
    url === undefined ||
    url.protocol !== declared.protocol ||
    url.port !== declared.port ||
    url.username !== "" ||
    url.password !== "" ||
    url.hostname !== host.toLowerCase()
  )
    throw new TypeError(`{${name}} would move the baseUrl off its declared host`);
  return resolved;
}
