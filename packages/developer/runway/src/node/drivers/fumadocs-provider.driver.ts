/**
 * Stackra file contract:
 * Purpose: `FumadocsProviderDriver`, the `fumadocs` driver of the `RunwayProvider` port (replaces the retired
 *          `MintlifyProviderDriver`, ADR 0514): builds a Fumadocs documentation site (`stackra build`, prerendered to
 *          `.stackra/site/build/client`) and deploys it under the hood via `StaticSiteProviderDriver` as Cloudflare
 *          Workers static assets (default) or Cloudflare Pages.
 * Boundary: delegates build, wrangler config generation, deploy, verify, current, and rollback to
 *           `StaticSiteProviderDriver` with Fumadocs defaults (`outputDir: ".stackra/site/build/client"`,
 *           `notFound: "404-page"`, `htmlHandling: "drop-trailing-slash"`).
 * Runtime: node
 * Governing contract: ADR 0514 (Fumadocs replaces Mintlify); ADR 0284 (Cloudflare static-assets Worker);
 *                     ADR 0352 (decision 3: providers); ADR 0294 R3 and ADR 0305 rule 3 (the `Driver(Port)` base).
 */
import { Driver } from "@stackra/container";
import type { HealthReport } from "@stackra/contracts";

import type { RunwayConfig } from "#config/runway.config";
import { FUMADOCS_DEFAULTS } from "#core/constants/fumadocs-defaults.constant";
import { FUMADOCS_SETTINGS_SCHEMA } from "#core/constants/fumadocs-settings-schema.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayProvider } from "#core/ports/runway-provider.port";
import type { DeployRecord } from "#core/types/deploy-record.type";
import type { DeployStep } from "#core/types/deploy-step.type";
import type { DeployTarget } from "#core/types/deploy-target.type";
import { StaticSiteProviderDriver } from "#node/drivers/static-site-provider.driver";
import { runProgram } from "#node/functions/run-program.function";
import type { CommandRunner } from "#node/types/command-runner.type";

/**
 * Publishes a Fumadocs docs app by delegating to `StaticSiteProviderDriver` with Fumadocs defaults.
 *
 * @example
 * const fumadocs = new FumadocsProviderDriver(buildConfig(RunwayConfig));
 * fumadocs.plan(target, sha); // stackra build, optional checks, wrangler deploy
 */
export class FumadocsProviderDriver extends Driver(RunwayProvider) {
  /** The runway destination this provider serves. */
  override readonly destination = "fumadocs";

  /** The command runner, `runProgram`; a test or dry run replaces it. */
  run: CommandRunner = runProgram;

  /** Repository root forwarded to the underlying `StaticSiteProviderDriver`. */
  rootDir: string = process.cwd();

  private readonly projectDir: string;

  /**
   * @param config - holds the docs app's folder (`fumadocsProjectDir`), relative to the repository root.
   */
  constructor(config: RunwayConfig) {
    super();
    this.projectDir = config.fumadocsProjectDir;
  }

  /** Build, check, and deploy the Fumadocs site through the static-site driver. */
  override plan(target: DeployTarget, sha: string): readonly DeployStep[] {
    return this.delegate().plan(this.toStaticSiteTarget(target), sha);
  }

  /** Applies the Fumadocs deploy through the static-site driver. */
  override apply(target: DeployTarget, sha: string): Promise<DeployRecord> {
    return this.delegate().apply(this.toStaticSiteTarget(target), sha);
  }

  /** Verifies the deployed Fumadocs site through the static-site driver. */
  override verify(target: DeployTarget, record: DeployRecord): Promise<HealthReport> {
    return this.delegate().verify(this.toStaticSiteTarget(target), record);
  }

  /** Refuses: Fumadocs sites are rebuilt from source via `promote`. */
  override rollback(target: DeployTarget, to: DeployRecord): Promise<DeployRecord> {
    return this.delegate().rollback(this.toStaticSiteTarget(target), to);
  }

  /** Reads the currently deployed commit SHA through the static-site driver. */
  override current(target: DeployTarget): Promise<string | null> {
    return this.delegate().current(this.toStaticSiteTarget(target));
  }

  /** Creates a `StaticSiteProviderDriver` sharing this driver's command runner and rootDir. */
  private delegate(): StaticSiteProviderDriver {
    const driver = new StaticSiteProviderDriver();
    driver.run = this.run;
    driver.rootDir = this.rootDir;
    return driver;
  }

  /** Normalizes a `fumadocs` target into a `static-site` target with Fumadocs defaults. */
  private toStaticSiteTarget(target: DeployTarget): DeployTarget {
    const parsed = FUMADOCS_SETTINGS_SCHEMA.safeParse(target.settings);
    if (!parsed.success)
      throw new RunwayInvalidError(
        "runway.yaml",
        parsed.error.issues.map((issue) => ({
          path: ["targets", "fumadocs", ...issue.path.map(String)].join("."),
          message: issue.message,
        })),
      );
    const s = parsed.data;
    return {
      ...target,
      destination: "static-site",
      settings: {
        ...s,
        path: s.path ?? this.projectDir,
        name: s.name ?? "docs",
        build: s.build ?? FUMADOCS_DEFAULTS.build,
        outputDir: s.outputDir ?? FUMADOCS_DEFAULTS.outputDir,
        notFound: s.notFound ?? FUMADOCS_DEFAULTS.notFound,
        htmlHandling: s.htmlHandling ?? FUMADOCS_DEFAULTS.htmlHandling,
        provider: s.provider ?? FUMADOCS_DEFAULTS.provider,
      },
    };
  }
}
