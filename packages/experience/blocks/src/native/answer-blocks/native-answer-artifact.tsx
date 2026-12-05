/**
 * Stackra file contract:
 * Purpose: `NativeAnswerArtifact`, the phone's `answer.artifact`: a file the run made, with Open when the host can open artifacts.
 * Boundary: a document block on the native `AttachmentCard`; Open hands the artifact's id to the host's `openArtifact`.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 21, 22 and 32: catalogue v1 and `@stackra/blocks/native/assistant`); ADR 0110
 *                     (decision 3: no code over the wire); STA-3327.
 */
import { AttachmentCard } from "@stackra/ui/native";
import { useContext, type ReactElement } from "react";

import type { AnswerBlockProps } from "#core/types/answer-block-props.type";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";

/** A file the run made, on a phone. */
export function NativeAnswerArtifact({
  artifactId,
  name,
  kind,
  bytes,
}: AnswerBlockProps<"answer.artifact">): ReactElement {
  const { openArtifact } = useContext(AssistantHostContext);
  return (
    <AttachmentCard
      name={name}
      size={bytes}
      type={kind}
      {...(openArtifact === undefined ? {} : { onOpen: () => openArtifact(artifactId) })}
    />
  );
}
