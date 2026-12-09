/**
 * Stackra file contract:
 * Purpose: `composeStackRenderOf(settings, stack, environment)`, one Compose stack rendered for one environment
 *          (STA-3856 gap G1): the Compose document and everything `deployCompose` needs around it.
 *          - project `stackra-<stack>-<environment>`, so two environments of one stack never share a container,
 *            network or volume on one host;
 *          - each service: its pinned image, `restart: unless-stopped`, `no-new-privileges`, the plain environment
 *            (every `$` doubled, so Compose never interpolates configuration), each secret as
 *            `${<VAULT NAME>:?…}`, which the host's shell fills from the vault at up time and Compose refuses to start
 *            without, its named volumes, its health check (durations in seconds), `depends_on` waiting for health
 *            when the dependency has a check, its networks, memory limit, user, read-only root and the stack labels;
 *          - networks: the stack's own `internal` one (no route out) when a service joins it, and each host network a
 *            service joins as `external` under the host's own name (`ops_tunnel`);
 *          - the ingress service joins the ingress network with the alias `<stack>-<environment>`, so the tunnel
 *            reaches it as `http://<stack>-<environment>:<port>` without clashing with another environment.
 * Boundary: pure; no value, only names. The vault folder is `<vault project>/<environment>:<path>`, the path
 *           `/runtime/<stack>` when the stack names none. The YAML text and the revision are `composeStackPlanOf`'s.
 * Runtime: isomorphic
 * Governing contract: the Compose specification; ADR 0173 (secrets are names); STA-3856.
 */
import { COMPOSE_STACK_DEFAULTS } from "#core/constants/compose-stack-defaults.constant";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { ComposeStackRender } from "#core/types/compose-stack-render.type";
import type { ComposeStackSettings } from "#core/types/compose-stack-settings.type";

/** One parsed stack. */
type Stack = ComposeStackSettings["stacks"][string];

/** One parsed service of a stack. */
type Service = Stack["services"][string];

/**
 * Renders `stack` for `environment`.
 *
 * @param settings - the parsed Compose hosts and stacks (`composeStackSettingsOf`, which checked the references).
 * @param stack - the stack's key.
 * @param environment - the runway environment; the stack must list it.
 * @throws RunwayUnresolvedError when the stack is unknown or does not run in `environment`.
 * @example
 * const render = composeStackRenderOf(settings, "zitadel", "staging");
 * render.project; // "stackra-zitadel-staging"
 * render.ingress?.service; // "http://zitadel-staging:8080"
 */
export function composeStackRenderOf(
  settings: ComposeStackSettings,
  stack: string,
  environment: string,
): ComposeStackRender {
  const spec = settings.stacks[stack];
  if (spec === undefined)
    throw new RunwayUnresolvedError(
      `No Compose stack ${stack}: declare it under targets.compose.stacks (known: ${Object.keys(settings.stacks).join(", ") || "none"})`,
    );
  if (!spec.environments.includes(environment))
    throw new RunwayUnresolvedError(
      `Compose stack ${stack} does not run in ${environment}: add it to targets.compose.stacks.${stack}.environments`,
    );
  const host = settings.hosts[spec.host];
  if (host === undefined)
    throw new RunwayUnresolvedError(`Compose stack ${stack} names no declared host (${spec.host})`);
  const project = `${COMPOSE_STACK_DEFAULTS.projectPrefix}-${stack}-${environment}`;
  const alias = `${stack}-${environment}`;
  const ingress = spec.ingress;

  // Services, in the runway's order.
  const services: Record<string, Record<string, unknown>> = {};
  const usedNetworks = new Set<string>();
  const volumes = new Set<string>();
  const secrets = new Set<string>();
  for (const [name, service] of Object.entries(spec.services)) {
    for (const network of service.networks) usedNetworks.add(network);
    for (const volume of service.volumes) volumes.add(volume.split(":")[0] as string);
    for (const vaultName of Object.values(service.secrets)) secrets.add(vaultName);
    const aliasHere = ingress?.service === name ? ingress.network : undefined;
    services[name] = serviceOf(service, spec, { stack, environment, alias, aliasHere });
  }

  // Networks: the stack's own internal one, and each host network joined under the host's name.
  const networks: Record<string, Record<string, unknown>> = {};
  for (const network of usedNetworks)
    networks[network] =
      network === COMPOSE_STACK_DEFAULTS.internalNetwork
        ? { internal: true }
        : { external: true, name: host.networks[network] };

  return {
    stack,
    environment,
    project,
    host: { key: spec.host, ssh: host.ssh, sudo: host.sudo },
    folder: `${host.dir.replace(/\/+$/, "")}/${project}`,
    vaultPath: `${spec.vault.project}/${environment}:${spec.vault.path ?? `${COMPOSE_STACK_DEFAULTS.vaultFolder}/${stack}`}`,
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds
    secrets: [...secrets].sort(),
    services: Object.entries(spec.services).map(([name, service]) => ({
      name,
      image: service.image,
    })),
    outputs: Object.entries(spec.outputs).map(([name, output]) => ({ name, ...output })),
    document: {
      name: project,
      services,
      networks,
      volumes: Object.fromEntries([...volumes].map((volume) => [volume, {}])),
    },
    ...(ingress === undefined
      ? {}
      : {
          ingress: {
            hostname: ingress.hostname.replaceAll("{environment}", environment),
            service: `http://${alias}:${ingress.port}`,
            http2Origin: ingress.protocol === "http2",
          },
        }),
    healthTimeoutSeconds: spec.health.timeoutSeconds,
    keep: spec.keep,
  };
}

/** One service's Compose entry. */
function serviceOf(
  service: Service,
  spec: Stack,
  names: {
    readonly stack: string;
    readonly environment: string;
    readonly alias: string;
    readonly aliasHere: string | undefined;
  },
): Record<string, unknown> {
  // Plain values first, then each secret as a reference the host's shell fills; Compose refuses an unset one.
  const environment: Record<string, string> = {};
  for (const [variable, value] of Object.entries(service.environment))
    environment[variable] = String(value).replaceAll("$", "$$$$");
  for (const [variable, vaultName] of Object.entries(service.secrets))
    environment[variable] =
      `\${${vaultName}:?${vaultName} is read from the vault by runway compose deploy}`;

  const networks: Record<string, Record<string, unknown>> = {};
  for (const network of service.networks)
    networks[network] = network === names.aliasHere ? { aliases: [names.alias] } : {};

  const dependsOn: Record<string, { condition: string }> = {};
  for (const dependency of service.dependsOn)
    dependsOn[dependency] = {
      condition:
        spec.services[dependency]?.healthcheck === undefined
          ? "service_started"
          : "service_healthy",
    };

  const healthcheck = service.healthcheck;
  return {
    image: service.image,
    restart: "unless-stopped",
    ...(service.command === undefined ? {} : { command: service.command }),
    ...(service.user === undefined ? {} : { user: service.user }),
    ...(service.readOnly === undefined ? {} : { read_only: service.readOnly }),
    security_opt: ["no-new-privileges:true"],
    ...(Object.keys(environment).length === 0 ? {} : { environment }),
    ...(service.volumes.length === 0 ? {} : { volumes: service.volumes }),
    ...(Object.keys(dependsOn).length === 0 ? {} : { depends_on: dependsOn }),
    ...(healthcheck === undefined
      ? {}
      : {
          healthcheck: {
            test: healthcheck.test,
            ...(healthcheck.intervalSeconds === undefined
              ? {}
              : { interval: `${healthcheck.intervalSeconds}s` }),
            ...(healthcheck.timeoutSeconds === undefined
              ? {}
              : { timeout: `${healthcheck.timeoutSeconds}s` }),
            ...(healthcheck.retries === undefined ? {} : { retries: healthcheck.retries }),
            ...(healthcheck.startPeriodSeconds === undefined
              ? {}
              : { start_period: `${healthcheck.startPeriodSeconds}s` }),
          },
        }),
    networks,
    ...(service.memory === undefined ? {} : { mem_limit: service.memory }),
    labels: {
      [COMPOSE_STACK_DEFAULTS.labels.stack]: names.stack,
      [COMPOSE_STACK_DEFAULTS.labels.environment]: names.environment,
    },
  };
}
