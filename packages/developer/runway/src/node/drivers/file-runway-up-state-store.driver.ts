/**
 * Stackra file contract:
 * Purpose: `FileRunwayUpStateStoreDriver`, the file driver of the `RunwayUpStateStore` port (STA-3856): keeps the resume
 *          file of `runway up` for one product and environment at `.stackra/runway-up/<product>-<environment>.json`
 *          under the repository root, so a run on the same checkout resumes from the stage the last one stopped at.
 * Boundary: reads and writes that one folder only; the file holds names, statuses and times, never a value, and
 *           `.stackra/` is gitignored. A file that does not parse, or has another version, reads as no state, so a
 *           damaged file costs a full (idempotent) run, never a wrong resume.
 * Runtime: node
 * Governing contract: STA-3856.
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { Driver } from "@stackra/container";

import { RunwayUpStateStore } from "#core/ports/runway-up-state-store.port";
import type { RunwayUpState } from "#core/types/runway-up-state.type";

/** The folder of the resume files, relative to the repository root. */
const FOLDER = join(".stackra", "runway-up");

/**
 * Resume files on disk.
 *
 * @example
 * const store = new FileRunwayUpStateStoreDriver("/repo");
 * await store.read("os", "staging"); // the state, or undefined
 */
export class FileRunwayUpStateStoreDriver extends Driver(RunwayUpStateStore) {
  /** The repository root the folder sits under. */
  readonly repository: string;

  /**
   * @param repository - the repository root (the folder of the root `runway.yaml`).
   */
  constructor(repository: string) {
    super();
    this.repository = repository;
  }

  /** The file of `product` in `environment`. */
  fileOf(product: string, environment: string): string {
    return join(this.repository, FOLDER, `${product}-${environment}.json`);
  }

  /** The state, or `undefined` when there is no readable file of this version. */
  override async read(product: string, environment: string): Promise<RunwayUpState | undefined> {
    let state: unknown;
    try {
      state = JSON.parse(readFileSync(this.fileOf(product, environment), "utf8"));
    } catch {
      return undefined;
    }
    const known =
      typeof state === "object" &&
      state !== null &&
      (state as { version?: unknown }).version === 1 &&
      (state as { product?: unknown }).product === product &&
      (state as { environment?: unknown }).environment === environment &&
      typeof (state as { stages?: unknown }).stages === "object";
    return known ? (state as RunwayUpState) : undefined;
  }

  /** Writes the state through a temporary file, so a crash never leaves half a file. */
  override async write(state: RunwayUpState): Promise<void> {
    const file = this.fileOf(state.product, state.environment);
    mkdirSync(join(this.repository, FOLDER), { recursive: true });
    writeFileSync(`${file}.tmp`, `${JSON.stringify(state, null, 2)}\n`);
    renameSync(`${file}.tmp`, file);
  }
}
