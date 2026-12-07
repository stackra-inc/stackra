/**
 * Stackra file contract:
 * Purpose: `checkoutMember(request)`, the member step of the mobile job: packs an `app:mobile` member of the product
 *          repository (`pnpm pack` in `apps/<name>`, which turns its `workspace:` and `catalog:` versions into the
 *          exact ones), unpacks the tarball into the build folder (`.stackra/mobile/<app>`) and makes the folder a git
 *          checkout with one commit, so the mobile job writes the app's config there and EAS builds exactly that
 *          commit, as it does a template line's checkout (`checkoutLine`). The member's own folder is never written.
 * Boundary: runs `pnpm`, `tar` and `git` through the command runner; writes the target folder and a temporary folder
 *           for the tarball, which it removes. The member's workspace dependencies are installed from the product's
 *           registry in the checkout, so they must be published there, as a template line's product packages are.
 * Runtime: node
 * Governing contract: ADR 0439 (decision 2: the runway entry drives the build); ADR 0481 (a checkout per build);
 *                     STA-3665.
 */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { DeployStep } from "#core/types/deploy-step.type";
import type { RunwayIssue } from "#core/types/runway-issue.type";
import { LINE_CHECKOUT_SETTINGS } from "#node/constants/line-checkout-settings.constant";
import { commitCheckout } from "#node/functions/commit-checkout.function";
import { runProgram } from "#node/functions/run-program.function";
import type { LineCheckout } from "#node/types/line-checkout.type";
import type { MemberCheckoutRequest } from "#node/types/member-checkout-request.type";

/** A member folder as the root runway names it. */
const MEMBER = /^apps\/[a-z][a-z0-9-]*$/;

/**
 * Packs and checks out one `app:mobile` member.
 *
 * @throws RunwayInvalidError when the member path is malformed, the member has no `package.json` with a name and a
 *         version, or the target folder is not empty.
 * @throws RunwayUnresolvedError when `pnpm pack` leaves no tarball.
 * @example
 * const checkout = await checkoutMember({ repository: ".", member: "apps/field", into: ".stackra/mobile/field" });
 * checkout.sha; // the commit EAS builds
 */
export async function checkoutMember(request: MemberCheckoutRequest): Promise<LineCheckout> {
  const folder = resolve(request.repository, request.member);
  const issues: RunwayIssue[] = [];
  if (!MEMBER.test(request.member))
    issues.push({ path: "member", message: "Expected the member's folder, apps/<name>" });
  let manifest: { name?: unknown; version?: unknown } = {};
  try {
    manifest = JSON.parse(readFileSync(join(folder, "package.json"), "utf8")) as typeof manifest;
  } catch {
    issues.push({ path: "member", message: `${request.member} has no readable package.json` });
  }
  const name = typeof manifest.name === "string" ? manifest.name : "";
  const version = typeof manifest.version === "string" ? manifest.version : "";
  if (issues.length === 0 && (name === "" || version === ""))
    issues.push({
      path: "member",
      message: `${request.member}/package.json names no name and version`,
    });
  if (existsSync(request.into) && readdirSync(request.into).length > 0)
    issues.push({ path: "into", message: `${request.into} is not empty` });
  if (issues.length > 0) throw new RunwayInvalidError("mobile member", issues);

  const run = request.run ?? runProgram;
  const steps: DeployStep[] = [];
  const step = async (command: string, args: readonly string[], cwd?: string): Promise<string> => {
    steps.push({ command, args, ...(cwd === undefined ? {} : { cwd }) });
    return run(command, args, { cwd });
  };

  const packDir = mkdtempSync(join(tmpdir(), "runway-member-"));
  try {
    // pnpm pack writes the exact versions of `workspace:` and `catalog:` dependencies into the packed package.json.
    await step("pnpm", ["pack", "--pack-destination", packDir], folder);
    const tarball = readdirSync(packDir).find((file) => file.endsWith(".tgz"));
    if (tarball === undefined)
      throw new RunwayUnresolvedError(`pnpm pack left no tarball for ${name} (${request.member})`);
    mkdirSync(request.into, { recursive: true });
    await step("tar", [
      "-xzf",
      join(packDir, tarball),
      "-C",
      request.into,
      "--strip-components=1",
      LINE_CHECKOUT_SETTINGS.tarballRoot,
    ]);
  } finally {
    rmSync(packDir, { recursive: true, force: true });
  }
  const sha = await commitCheckout(request.into, `${name}@${version}`, step);

  return {
    line: request.member,
    major: version.split(/[.-]/)[0] ?? "",
    name: basename(request.member),
    package: name,
    version,
    from: "member",
    dir: request.into,
    ...(sha === undefined ? {} : { sha }),
    steps,
  };
}
