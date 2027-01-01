/**
 * Stackra file contract:
 * Purpose: `checkWorkersGateway(block)`, the rule "one API host per product, no direct service call" (STA-3827) over a
 *          root runway's `targets.cloudflare-workers` block. A private member (`isPrivateWorkerMember`: every `services`
 *          member without `public: true`) may not hold a public hostname: no `customDomains` (its own or an
 *          environment's), no `workersDev: true`, no `previewUrls: true`, and the target's `defaults` may not give it
 *          one either. `public: true` needs a `publicReason`, and a `publicReason` needs `public: true`. The gateway's
 *          routes must name generated service members, no two may share a mount, no mount may take one of the
 *          gateway's own paths (`WORKER_GATEWAY.reserved`), and no member may be keyed `gateway` while it routes. The
 *          auth verifier must be a routed service, and a per-caller rate limit needs `auth.mode: verify`. Each
 *          refusal says what to change, so a runway written before the gateway is told how to move to it.
 * Boundary: pure; returns every issue (paths from the root runway, `targets.cloudflare-workers.…`) instead of throwing.
 *           A block that does not parse reports only the schema issues of these keys (`gateway`, `public`,
 *           `publicReason`): the rest is the provider's. `runway validate` prints them; the Workers provider refuses
 *           them before it plans or applies, never before a rollback, current or verify, so a rollback is never blocked.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09); ADR 0209 (amendment of 2026-12-09: the verifier); ADR 0352
 *                     (decision 1); STA-3827.
 */
import { CLOUDFLARE_WORKERS_SETTINGS_SCHEMA } from "#core/constants/cloudflare-workers-settings-schema.constant";
import { WORKER_GATEWAY } from "#core/constants/worker-gateway.constant";
import { gatewayRoutesOf } from "#core/functions/gateway-routes-of.function";
import { isPrivateWorkerMember } from "#core/functions/is-private-worker-member.function";
import type { RunwayIssue } from "#core/types/runway-issue.type";
import type { WorkerSettings } from "#core/types/worker-settings.type";

/** Where the block sits in the root runway. */
const AT = "targets.cloudflare-workers";

/** The keys this check owns when the block does not parse. */
const OWN_KEYS = new Set(["gateway", "public", "publicReason"]);

/** The settings that give a Worker a public hostname, with what to do instead. */
const PUBLIC_SETTINGS = [
  ["customDomains", "a Custom Domain"],
  ["workersDev", "a workers.dev URL"],
  ["previewUrls", "Preview URLs on workers.dev"],
] as const;

/** Whether `layer` gives the Worker the public hostname `setting` stands for. */
function opens(layer: WorkerSettings | undefined, setting: (typeof PUBLIC_SETTINGS)[number][0]) {
  const value = layer?.[setting];
  return setting === "customDomains" ? value !== undefined : value === true;
}

/** The refusal of a public hostname on private member `key`, naming the fix. */
function privateMessage(key: string, what: string, mount: string | undefined): string {
  const reach =
    mount === undefined
      ? "it is left out of the gateway (`gateway.routes`), so only service bindings reach it"
      : `the gateway serves it at https://<api host>${mount === "/" ? "" : mount}/…`;
  return `${key} is a private service behind the product's API gateway, so it has no ${what} (STA-3827): remove it; put the API host on the gateway instead (\`${AT}.gateway.environments.<env>.customDomains\`, such as api.<product>.<zone>); ${reach}. A service that must keep its own public host says \`public: true\` with a \`publicReason\``;
}

/** Whether mount `inner` equals `outer` or sits under it. */
const under = (inner: string, outer: string): boolean =>
  inner === outer || inner.startsWith(`${outer}/`);

/**
 * Every issue of the gateway rule in `block`; `[]` when it holds or there is no block.
 *
 * @param block - the root runway's `targets.cloudflare-workers` block, as written.
 * @example
 * checkWorkersGateway({ members: { billing: { path: "services/billing", service: {}, customDomains: ["billing.example.com"] } } });
 * // [{ path: "targets.cloudflare-workers.members.billing.customDomains", message: "billing is a private service …" }]
 */
export function checkWorkersGateway(block: unknown): RunwayIssue[] {
  if (block === undefined) return [];
  const parsed = CLOUDFLARE_WORKERS_SETTINGS_SCHEMA.safeParse(block);
  if (!parsed.success)
    return parsed.error.issues
      .filter((issue) => issue.path.some((part) => OWN_KEYS.has(String(part))))
      .map((issue) => ({
        path: [AT, ...issue.path.map(String)].join("."),
        message: issue.message,
      }));
  const settings = parsed.data;
  const issues: RunwayIssue[] = [];
  const routes = gatewayRoutesOf(settings);
  const mountOf = new Map(routes.map((route) => [route.member, route.mount]));
  const members = Object.entries(settings.members);

  for (const [key, member] of members) {
    const at = `${AT}.members.${key}`;
    if (member.public && member.publicReason === undefined)
      issues.push({
        path: `${at}.publicReason`,
        message: `public: true needs a publicReason: say why ${key} keeps its own public host instead of the product's API gateway`,
      });
    if (!member.public && member.publicReason !== undefined)
      issues.push({
        path: `${at}.public`,
        message: `publicReason is set but public is not: set public: true, or remove publicReason so ${key} stays behind the gateway`,
      });
    if (!isPrivateWorkerMember(member)) continue;
    const layers: [string, WorkerSettings | undefined][] = [
      [at, member],
      ...Object.entries(member.environments ?? {}).map(
        ([environment, layer]): [string, WorkerSettings] => [
          `${at}.environments.${environment}`,
          layer,
        ],
      ),
    ];
    for (const [path, layer] of layers)
      for (const [setting, what] of PUBLIC_SETTINGS)
        if (opens(layer, setting))
          issues.push({
            path: `${path}.${setting}`,
            message: privateMessage(key, what, mountOf.get(key)),
          });
  }

  // The target's defaults reach every member, the private ones too.
  if (members.some(([, member]) => isPrivateWorkerMember(member)))
    for (const [setting, what] of PUBLIC_SETTINGS)
      if (opens(settings.defaults, setting))
        issues.push({
          path: `${AT}.defaults.${setting}`,
          message: `the defaults give every member ${what}, the private services too (STA-3827): set it on each web member, or on a service with public: true`,
        });

  if (!settings.gateway.enabled) return issues;
  for (const [key, route] of Object.entries(settings.gateway.routes)) {
    const member = settings.members[key];
    if (member === undefined)
      issues.push({
        path: `${AT}.gateway.routes.${key}`,
        message: `no Workers member is keyed ${key}: route one of ${Object.keys(settings.members).join(", ")}`,
      });
    else if (member.service === undefined && route !== false)
      issues.push({
        path: `${AT}.gateway.routes.${key}`,
        message: `${key} is not a generated service (it has no service block): the gateway reaches generated services only`,
      });
  }
  if (routes.length > 0 && settings.members[WORKER_GATEWAY.key] !== undefined)
    issues.push({
      path: `${AT}.members.${WORKER_GATEWAY.key}`,
      message: `${WORKER_GATEWAY.key} is the API gateway's own key: rename this member`,
    });
  const seen = new Map<string, string>();
  for (const { member, mount } of routes) {
    const path = `${AT}.gateway.routes.${member}.mount`;
    const reserved = WORKER_GATEWAY.reserved.find((own) => under(mount, own));
    if (reserved !== undefined)
      issues.push({
        path,
        message: `${mount} is the gateway's own path (${reserved}): mount ${member} elsewhere`,
      });
    const other = seen.get(mount);
    if (other !== undefined)
      issues.push({
        path,
        message: `${member} and ${other} are both mounted at ${mount}: give one another mount`,
      });
    seen.set(mount, member);
  }
  // The verifier verifies callers (and counts rate limits) for every route, so it must be a routed service.
  const verifier = settings.gateway.auth.verifier;
  if (verifier !== undefined && !mountOf.has(verifier))
    issues.push({
      path: `${AT}.gateway.auth.verifier`,
      message: `${verifier} is not a routed service: name one of ${routes.map((route) => route.member).join(", ") || "the generated services"}`,
    });
  // A per-caller limit counts by the caller the gateway verified; without `verify` every call counts by client address.
  const perCaller = [
    ...(settings.gateway.requestLimits.rateLimit?.per === "caller"
      ? [`${AT}.gateway.requestLimits.rateLimit.per`]
      : []),
    ...Object.entries(settings.gateway.routes).flatMap(([key, route]) =>
      route === false
        ? []
        : [
            ...(route.requestLimits?.rateLimit?.per === "caller"
              ? [`${AT}.gateway.routes.${key}.requestLimits.rateLimit.per`]
              : []),
            ...Object.entries(route.endpoints ?? {})
              .filter(([, limits]) => limits.rateLimit?.per === "caller")
              .map(
                ([endpoint]) => `${AT}.gateway.routes.${key}.endpoints.${endpoint}.rateLimit.per`,
              ),
          ],
    ),
  ];
  if (settings.gateway.auth.mode !== "verify")
    for (const path of perCaller)
      issues.push({
        path,
        message: `a per-caller rate limit needs gateway.auth.mode: verify, so the gateway knows the caller: set it, or count per client`,
      });
  return issues;
}
