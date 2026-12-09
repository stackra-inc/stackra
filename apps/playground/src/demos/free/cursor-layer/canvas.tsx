/**
 * Stackra file contract:
 * Purpose: the "canvas" demo of the web CursorLayer: two teammates' pointers move around a design canvas every second
 *          (one with an activity line), and a third sits idle; the canvas under them stays clickable. Its caption is
 *          under the canvas, where no name tag covers it.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 *           A timer stands in for the presence feed (`@stackra/collaboration`'s cursors). Names are data.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0060 (light, dark, RTL); STA-3422.
 */
import { useEffect, useState } from "react";
import { CursorLayer, Surface, Text, useCatalogueText } from "@stackra/ui/react";
import { MESSAGES } from "#src/constants/messages.constant";
import { CURSOR_LAYER_KEYS } from "#src/demos/free/cursor-layer/cursor-layer-keys.constant";

/** The demo's keys. */
const K = CURSOR_LAYER_KEYS.cursor_layer;

/** The points each moving teammate visits, in surface units. */
const PATHS = [
  [
    [40, 40],
    [180, 70],
    [220, 150],
    [90, 120],
  ],
  [
    [260, 30],
    [150, 160],
    [30, 150],
    [200, 110],
  ],
] as const;

/** The CursorLayer demo: canvas. */
export default function Canvas() {
  const t = useCatalogueText(MESSAGES.en);
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setStep((current) => current + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const at = (path: 0 | 1) => PATHS[path][step % PATHS[path].length] ?? [0, 0];
  const cursors = [
    { id: "peer_layla", name: "ليلى أحمد", x: at(0)[0], y: at(0)[1] },
    {
      id: "peer_omar",
      name: "Omar Khaled",
      x: at(1)[0],
      y: at(1)[1],
      message: t(K.adding_table),
    },
    { id: "peer_ada", name: "Ada Lovelace", x: 300, y: 180, isIdle: true },
  ];
  // The caption sits under the canvas, not on it: a name tag passing over it would hide its words.
  return (
    <div className="grid w-full max-w-md gap-2">
      <CursorLayer cursors={cursors} className="h-60 w-full">
        <Surface className="size-full">{null}</Surface>
      </CursorLayer>
      <Text type="small" tone="muted">
        {t(K.canvas)}
      </Text>
    </div>
  );
}
