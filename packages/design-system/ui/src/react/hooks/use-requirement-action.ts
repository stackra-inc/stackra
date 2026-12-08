/**
 * Stackra file contract:
 * Purpose: `useRequirementAction()`, the pending and failure state of the Requirements Center actions: one action runs
 *          at a time; while it runs it is `pending`; when its promise rejects it is `failed` until the next one starts.
 * Boundary: internal, in the shared React layer: the web and native steps drawer, attest form and support button
 *           import it by path. The rejection itself is swallowed on purpose: the parts show the catalogue's failure
 *           words (`ui::requirements.failed_<action>`), never the server's text.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (the shared React layer); ADR 0302 (decision 3: the same behaviour on both
 *          runtimes); STA-3735.
 */
import { useCallback, useState } from "react";

import type { RequirementActionKind } from "#contracts/enums/requirement-action-kind.enum";
import type { RequirementActionState } from "#react/hooks/requirement-action-state.type";

/**
 * The pending and failed action of a part.
 *
 * @example
 * const action = useRequirementAction();
 * <Button isLoading={action.pending === "start"} onPress={() => void action.run("start", () => onStart(id))} />
 */
export function useRequirementAction(): RequirementActionState {
  const [pending, setPending] = useState<RequirementActionKind | null>(null);
  const [failed, setFailed] = useState<RequirementActionKind | null>(null);

  const run = useCallback(
    async <TValue>(
      kind: RequirementActionKind,
      task: () => Promise<TValue>,
    ): Promise<{ readonly ok: boolean; readonly value: TValue | undefined }> => {
      setPending(kind);
      setFailed(null);
      try {
        const value = await task();
        return { ok: true, value };
      } catch {
        // The reason is the host's (it may log it); the member reads the catalogue's failure words for `kind`.
        setFailed(kind);
        return { ok: false, value: undefined };
      } finally {
        setPending(null);
      }
    },
    [],
  );

  const reset = useCallback(() => setFailed(null), []);

  return { pending, failed, run, reset };
}
