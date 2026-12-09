/**
 * Stackra file contract:
 * Purpose: `composeStackSettingsOf(root)`, the Compose hosts and stacks of a root runway (STA-3856 gap G1): parses
 *          `targets.compose.hosts` and `targets.compose.stacks` with `COMPOSE_STACK_SETTINGS_SCHEMA` (defaults filled),
 *          then checks what one value cannot check alone: each stack's host is declared; each service joins only the
 *          stack's own `internal` network or a network its host declares; `dependsOn` names a service of the same
 *          stack and never itself; an output's service exists; the ingress service exists and joins the ingress network, which the host declares.
 * Boundary: pure. Every problem is reported at once, each at its `targets.compose…` path, through
 *           `RunwayInvalidError`; a root with no `targets.compose` has no host and no stack. The services Compose
 *           target's own keys (`bundled`, `registry`, `workflows`) are not read here.
 * Runtime: isomorphic
 * Governing contract: ADR 0296 (runway validation names the path); ADR 0352 (decision 1); STA-3856.
 */
import { COMPOSE_STACK_DEFAULTS } from "#core/constants/compose-stack-defaults.constant";
import { COMPOSE_STACK_SETTINGS_SCHEMA } from "#core/constants/compose-stack-settings-schema.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { issuesOf } from "#core/functions/issues-of.function";
import type { ComposeStackSettings } from "#core/types/compose-stack-settings.type";
import type { RootRunway } from "#core/types/root-runway.type";
import type { RunwayIssue } from "#core/types/runway-issue.type";

/** Where the block sits in the root runway, for every issue's path. */
const AT = "targets.compose";

/**
 * Parses and cross-checks the root's Compose hosts and stacks.
 *
 * @param root - the parsed root runway.
 * @param source - the file named in an error.
 * @throws RunwayInvalidError naming every invalid path.
 * @example
 * composeStackSettingsOf(root).stacks["zitadel"]?.host; // "ops"
 */
export function composeStackSettingsOf(
  root: RootRunway,
  source = "runway.yaml",
): ComposeStackSettings {
  const block = (root.targets?.["compose"] ?? {}) as Record<string, unknown>;
  // Only the stack keys: the services target's own keys stay its schema's.
  const parsed = COMPOSE_STACK_SETTINGS_SCHEMA.safeParse({
    hosts: block["hosts"],
    stacks: block["stacks"],
  });
  if (!parsed.success)
    throw new RunwayInvalidError(
      source,
      issuesOf(parsed.error).map((issue) => ({ ...issue, path: `${AT}.${issue.path}` })),
    );
  const issues = crossIssuesOf(parsed.data);
  if (issues.length > 0) throw new RunwayInvalidError(source, issues);
  return parsed.data;
}

/** The problems that need two values to see. */
function crossIssuesOf(settings: ComposeStackSettings): RunwayIssue[] {
  const issues: RunwayIssue[] = [];
  for (const [key, stack] of Object.entries(settings.stacks)) {
    const at = `${AT}.stacks.${key}`;
    const host = settings.hosts[stack.host];
    if (host === undefined) {
      issues.push({
        path: `${at}.host`,
        message: `No host ${stack.host}: declare it under ${AT}.hosts (its SSH alias and folder)`,
      });
      continue;
    }
    // A service may join the stack's own network or one the host declares, nothing else.
    const joinable = new Set([
      COMPOSE_STACK_DEFAULTS.internalNetwork,
      ...Object.keys(host.networks),
    ]);
    const services = Object.keys(stack.services);
    if (services.length === 0)
      issues.push({ path: `${at}.services`, message: "A stack needs at least one service" });
    for (const [name, service] of Object.entries(stack.services)) {
      for (const network of service.networks)
        if (!joinable.has(network))
          issues.push({
            path: `${at}.services.${name}.networks`,
            message: `${network} is neither the stack's ${COMPOSE_STACK_DEFAULTS.internalNetwork} network nor one host ${stack.host} declares (${[...joinable].join(", ")})`,
          });
      for (const dependency of service.dependsOn)
        if (dependency === name || !services.includes(dependency))
          issues.push({
            path: `${at}.services.${name}.dependsOn`,
            message: `${dependency} is not another service of stack ${key}`,
          });
    }
    for (const [name, output] of Object.entries(stack.outputs))
      if (!services.includes(output.service))
        issues.push({
          path: `${at}.outputs.${name}.service`,
          message: `${output.service} is not a service of stack ${key}`,
        });
    const ingress = stack.ingress;
    if (ingress === undefined) continue;
    const target = stack.services[ingress.service];
    if (target === undefined)
      issues.push({
        path: `${at}.ingress.service`,
        message: `${ingress.service} is not a service of stack ${key}`,
      });
    if (host.networks[ingress.network] === undefined)
      issues.push({
        path: `${at}.ingress.network`,
        message: `Host ${stack.host} declares no ${ingress.network} network (${AT}.hosts.${stack.host}.networks)`,
      });
    else if (target !== undefined && !target.networks.includes(ingress.network))
      issues.push({
        path: `${at}.services.${ingress.service}.networks`,
        message: `The ingress service must join ${ingress.network}, the network the tunnel reaches it on`,
      });
  }
  return issues;
}
