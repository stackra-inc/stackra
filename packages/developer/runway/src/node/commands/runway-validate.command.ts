/**
 * Stackra file contract:
 * Purpose: `RunwayValidateCommand`, `runway validate` (ADR 0352): every runway file of the repository against its
 *          kind's schema (the root, and each member under apps/, services/ and workers/), then the root's placement
 *          (`checkPlacement`), its destinations and target blocks against the drivers (`checkDestinations`, owner
 *          decision O8), the Secrets Store names each Worker member binds in production against every other
 *          environment's marker (`checkSecretsStoreEnvironments`, STA-3796), the visitor signing key in every deployed
 *          environment (`checkVisitorSigningKey`, a warning without a `vault` section, STA-3968), each service's own services destination against the drivers and the root's Workers members
 *          (`checkServiceDestinations`, ADR 0542 decision 2), each service's requirements (`checkRequires`) and its
 *          action stores in every deployed
 *          environment (`checkActionStores` against its generated manifest, STA-2798) and, in every file, the `config`
 *          blocks against the fields only the runtime may set (`checkRuntimeOnlyConfig` over `runtimeOnlyFieldsOf`, the
 *          `env` rows of the manifests the files configure, STA-2844) and the Workers target block against the
 *          gateway rule (`checkWorkersGateway`, STA-3827: a private service with a public hostname, `public: true` with
 *          no `publicReason`, a bad gateway route). Each finding is one line,
 *          `<file>: <path>: <message>`; it exits 1 on any, the engine block removed in 0.34.0 among them
 *          (`runway_engine_block_removed`, from `parseRunway`). Deprecated keys, unused cloud opt-ins and destinations whose driver is planned but not released (`plannedDestinations`:
 *          the self-hosted `compose` default, plan A42) are warnings, not findings. `stackra validate --repository`
 *          runs the same checks.
 * Boundary: reads the runway files and the `stackra.manifest.json` files they configure; changes nothing.
 * Runtime: node
 * Governing contract: ADR 0352; ADR 0296 (enforcement, and the amendment of 2026-11-26); ADR 0506 (decision 8);
 *                     ADR 0542 (decisions 2 and 8; amendment of 2026-12-09); STA-2100; STA-2844; STA-2798; STA-3559;
 *                     STA-3796; STA-3827.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { Command, type CommandIo } from "@stackra/console";

import { RunwayKind } from "#core/enums/runway-kind.enum";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { checkActionStores } from "#core/functions/check-action-stores.function";
import { checkDestinations } from "#core/functions/check-destinations.function";
import { checkEnvironmentRegion } from "#core/functions/check-environment-region.function";
import { checkPlacement } from "#core/functions/check-placement.function";
import { checkRequires } from "#core/functions/check-requires.function";
import { checkRuntimeOnlyConfig } from "#core/functions/check-runtime-only-config.function";
import { checkSecretsStoreEnvironments } from "#core/functions/check-secrets-store-environments.function";
import { checkVisitorSigningKey } from "#core/functions/check-visitor-signing-key.function";
import { visitorSigningKeyWarnings } from "#core/functions/visitor-signing-key-warnings.function";
import { checkServiceDestinations } from "#core/functions/check-service-destinations.function";
import { checkWorkersGateway } from "#core/functions/check-workers-gateway.function";
import { deprecatedFields } from "#core/functions/deprecated-fields.function";
import { plannedDestinations } from "#core/functions/planned-destinations.function";
import { plannedServiceDestinations } from "#core/functions/planned-service-destinations.function";
import { unusedCloudOptIns } from "#core/functions/unused-cloud-opt-ins.function";
import type { RootRunway } from "#core/types/root-runway.type";
import type { ServiceRunway } from "#core/types/service-runway.type";
import { readRunway } from "#node/functions/read-runway.function";
import { readRunways } from "#node/functions/read-runways.function";
import { repositoryRoot } from "#node/functions/repository-root.function";
import { runtimeOnlyFieldsOf } from "#node/functions/runtime-only-fields-of.function";

/** Validates every runway file. */
export class RunwayValidateCommand extends Command({
  name: "validate",
  bin: true,
  description: "Check every runway file against its schema, the placement and the drivers",
  examples: ["runway validate", "runway validate --json"],
}) {
  /** Validates and resolves with 1 when a file has a finding, else 0. */
  handle(io: CommandIo): number {
    const root = repositoryRoot(io.cwd);
    const findings: string[] = [];
    /** Parses one file, recording its schema issues instead of throwing. */
    const read = <K extends RunwayKind>(file: string, kind: K) => {
      try {
        return readRunway(join(root, file), kind);
      } catch (error) {
        if (!(error instanceof RunwayInvalidError)) throw error;
        for (const { path, message } of error.issues)
          findings.push(`${file}: ${path || "(document)"}: ${message}`);
        return undefined;
      }
    };
    const { members } = readRunways(root);
    // The fields only the runtime may set, from the manifests these files configure (STA-2844).
    const runtimeOnly = runtimeOnlyFieldsOf(root);
    /** Refuses a runtime-only field set in `file`'s `config` blocks. */
    const runtimeOnlyIn = (file: string, document: unknown): void => {
      for (const { path, message } of checkRuntimeOnlyConfig(document, runtimeOnly))
        findings.push(`${file}: ${path}: ${message}`);
    };
    const parsedRoot = read("runway.yaml", RunwayKind.Root) as RootRunway | undefined;
    if (parsedRoot !== undefined) runtimeOnlyIn("runway.yaml", parsedRoot);
    // Each service: its file, the parsed runway, its manifest and its key and folder (the Workers members match either).
    const services: [string, ServiceRunway, unknown, { key: string; path: string }][] = [];
    /** A service's committed manifest (which action stores it binds), or undefined when it has none. */
    const manifestOf = (file: string): unknown =>
      existsSync(join(root, file))
        ? (JSON.parse(readFileSync(join(root, file), "utf8")) as unknown)
        : undefined;
    for (const { member, folder = "apps" } of members) {
      const file = `${folder}/${member}/runway.yaml`;
      if (folder === "services") {
        const service = read(file, RunwayKind.Service) as ServiceRunway | undefined;
        if (service !== undefined) {
          // the generated manifest says which action stores the member binds; none yet, nothing to check
          services.push([
            file,
            service,
            manifestOf(`${folder}/${member}/stackra.manifest.json`),
            { key: member, path: `${folder}/${member}` },
          ]);
          runtimeOnlyIn(file, service);
        }
      } else {
        const app = read(file, RunwayKind.App);
        if (app !== undefined) runtimeOnlyIn(file, app);
      }
    }
    if (parsedRoot !== undefined) {
      const keys = members
        .filter(({ folder }) => folder === "services")
        .map(({ member }) => member);
      for (const { code, message } of checkPlacement(parsedRoot, keys))
        findings.push(`runway.yaml: ${message} (${code})`);
      for (const { path, message } of [
        ...checkDestinations(parsedRoot),
        ...checkEnvironmentRegion(parsedRoot),
        // STA-3796: production never binds a Secrets Store name that carries another environment's marker.
        ...checkSecretsStoreEnvironments(parsedRoot),
        // STA-3827: services are private behind the product's API gateway; a public host needs `public: true`.
        ...checkWorkersGateway(parsedRoot.targets?.["cloudflare-workers"]),
        // STA-3968: every deployed environment gets the visitor signing key.
        ...checkVisitorSigningKey(parsedRoot),
      ])
        findings.push(`runway.yaml: ${path}: ${message}`);
      for (const { path, message } of [
        ...deprecatedFields(parsedRoot),
        ...unusedCloudOptIns(parsedRoot),
        ...plannedDestinations(parsedRoot),
        ...visitorSigningKeyWarnings(parsedRoot),
      ])
        io.output.warn(`runway.yaml: ${path}: ${message}`);
      for (const [file, service, manifest, identity] of services) {
        for (const { path, message } of [
          ...checkRequires(parsedRoot, service),
          ...checkActionStores(parsedRoot, service, manifest),
          // ADR 0542 decision 2: a member's own destination is held to the drivers as the root's is.
          ...checkServiceDestinations(parsedRoot, service, identity),
        ])
          findings.push(`${file}: ${path}: ${message}`);
        for (const { path, message } of plannedServiceDestinations(service))
          io.output.warn(`${file}: ${path}: ${message}`);
      }
    }
    for (const finding of findings) io.output.error(finding);
    if (findings.length === 0) io.output.success(`${members.length + 1} runway files valid`);
    return findings.length === 0 ? 0 : 1;
  }
}
