/**
 * Stackra file contract:
 * Purpose: `AnswerArtifact`, the web renderer of `answer.artifact`: a produced file as `@stackra/ui`'s
 *          `AttachmentCard`, opened through the host.
 * Boundary: a web answer block, drawn by `DocumentRenderer` from a checked and localised `data-blocks` node; it
 *           reads no hook but the package's words and the host's verbs, and every value keeps its own direction
 *           (`dir="auto"`).
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); ADR 0110 (decision 6).
 */
import { AttachmentCard } from "@stackra/ui/react";
import { useContext, type ReactElement } from "react";

import type { AnswerBlockProps } from "#react/answer-blocks/answer-block-props.type";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";

/** A file the assistant produced. */
export function AnswerArtifact({
  artifactId,
  name,
  kind,
  bytes,
}: AnswerBlockProps<"answer.artifact">): ReactElement {
  const { openArtifact } = useContext(AssistantHostContext);
  return (
    <div data-slot="answer-artifact" data-kind={kind}>
      <AttachmentCard
        name={name}
        size={bytes}
        type={kind}
        {...(openArtifact === undefined ? {} : { onOpen: () => openArtifact(artifactId) })}
      />
    </div>
  );
}
