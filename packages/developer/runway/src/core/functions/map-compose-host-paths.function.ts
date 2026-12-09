/**
 * Stackra file contract:
 * Purpose: `mapComposeHostPaths(value, folders)`, one argument of a Compose step with each of this machine's folders in
 *          it replaced by the host's (STA-3273): the build folder and the environment's Compose folder become their
 *          copies under `<directory>/<project>/<env>/` on the host, wherever they start a path (`-f <folder>/x`,
 *          `-v <folder>:/app`, the folder itself). It also says which folders the value named, so the host runner can
 *          send the Compose folder before a command that reads it.
 * Boundary: pure; text only. A folder is replaced only where the next character ends its path (the end, `/` or `:`),
 *           so `/work/app` never rewrites `/work/application`. The folders are tried longest first.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (decision 3); STA-3273.
 */

/**
 * `value` with each local folder of `folders` replaced by its host folder.
 *
 * @param value - one argument or working folder, as a Compose step passes it.
 * @param folders - `[local, host]` pairs.
 * @returns the mapped text and the local folders it named.
 * @example
 * mapComposeHostPaths("/work/acme/.stackra/build/app:/app", [["/work/acme/.stackra/build/app", "/srv/stackra/acme/production/build"]]);
 * // { text: "/srv/stackra/acme/production/build:/app", named: ["/work/acme/.stackra/build/app"] }
 */
export function mapComposeHostPaths(
  value: string,
  folders: readonly (readonly [local: string, host: string])[],
): { readonly text: string; readonly named: readonly string[] } {
  let text = value;
  const named: string[] = [];
  const longestFirst = folders.toSorted(([left], [right]) => right.length - left.length);
  for (const [local, host] of longestFirst) {
    let index = text.indexOf(local);
    while (index !== -1) {
      const next = text[index + local.length];
      if (next === undefined || next === "/" || next === ":") {
        text = `${text.slice(0, index)}${host}${text.slice(index + local.length)}`;
        if (!named.includes(local)) named.push(local);
        index = text.indexOf(local, index + host.length);
      } else index = text.indexOf(local, index + 1);
    }
  }
  return { text, named };
}
