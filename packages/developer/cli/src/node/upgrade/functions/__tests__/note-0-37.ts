/**
 * Stackra file contract:
 * Purpose: `NOTE_0_37`, an upgrade note page as the docs keep them (front matter, a file contract comment, sections
 *          and steps), the 0.37 note the `stackra upgrade` tests read from the app's own notes folder.
 * Boundary: test fixture only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-145.
 */

/** A note page, as the docs keep them: front matter, a file contract comment, sections and steps. */
export const NOTE_0_37 = `---
title: "Upgrade to 0.37"
description: "Move an app from 0.36.x to 0.37.0: the tenant stores move to Postgres."
icon: "arrow-up-circle"
---

{/* Stackra file contract: Purpose: the upgrade note of the 0.37 release line. Runtime: docs. */}

From **0.36.x** to **0.37.0** (pending). See [Upgrade to 0.35](/customers/upgrading/0-35) first.

## What changes

The tenant stores move to Postgres outside dev and test.

## Steps

<Steps>
  <Step title="Move the pins and install">
    Set the \`stackra\` catalog to \`0.37.0\`, then run \`stackra install\`.
  </Step>
  <Step title="Regenerate">Run \`stackra gen\`.</Step>
</Steps>
`;
