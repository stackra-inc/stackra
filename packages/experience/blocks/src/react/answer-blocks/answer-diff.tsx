/**
 * Stackra file contract:
 * Purpose: `AnswerDiff`, the web renderer of `answer.diff`: each file's change as a unified diff in `@stackra/ui`'s
 *          `CodeBlock`, titled by its path.
 * Boundary: a web answer block, drawn by `DocumentRenderer` from a checked and localised `data-blocks` node; it
 *           reads no hook but the package's words and the host's verbs, and every value keeps its own direction
 *           (`dir="auto"`). Code reads left to right in any locale.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); ADR 0110 (decision 6).
 */
import { CodeBlock } from "@stackra/ui/react";
import type { ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { unifiedDiff } from "#core/functions/unified-diff.function";
import type { AnswerBlockProps } from "#core/types/answer-block-props.type";
import { useBlocksText } from "#react/hooks/use-blocks-text";

/** K: the answer words. */
const K = BLOCKS_KEYS.blocks.answer;

/** Changes to files. */
export function AnswerDiff({ files }: AnswerBlockProps<"answer.diff">): ReactElement {
  const t = useBlocksText();
  return (
    <section aria-label={t(K.changes)} data-slot="answer-diff" dir="ltr" className="grid gap-2">
      {files.map((file) => (
        <CodeBlock
          key={file.path}
          title={file.path}
          code={unifiedDiff(file.before, file.after)}
          isDiff
        />
      ))}
    </section>
  );
}
