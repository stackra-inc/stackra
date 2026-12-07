/**
 * Stackra file contract:
 * Purpose: the "canvas" demo of the native CursorLayer: two teammates' pointers move around a design canvas every
 *          second (one with an activity line), and a third sits idle; the canvas under them keeps its touches.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 *           A timer stands in for the presence feed (`@stackra/collaboration`'s cursors). Names are data.
 * Runtime: react-native
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0310 (decision 6); STA-3422.
 */
import { useEffect, useState } from "react";
import { CursorLayer, Surface, Text, useCatalogueText } from "@stackra/ui/native";

import { MESSAGES } from "#src/constants/messages.constant";
import { CURSOR_LAYER_DEMO_KEYS } from "#src/demos/free/cursor-layer/cursor-layer-demo-keys.constant";

/** The demo's keys. */
const K = CURSOR_LAYER_DEMO_KEYS.demo_free.cursor_layer.canvas;

/** The points each moving teammate visits, in surface units. */
const PATHS = [
  [
    [24, 30],
    [150, 60],
    [190, 140],
    [70, 110],
  ],
  [
    [210, 24],
    [120, 150],
    [20, 140],
    [170, 100],
  ],
] as const;

/** The CursorLayer demo: canvas. */
export default function Canvas() {
  const t = useCatalogueText(MESSAGES.en);
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setStep((current) => current + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const at = (path: 0 | 1) => PATHS[path][step % PATHS[path].length] ?? [0, 0];
  const cursors = [
    { id: "peer_layla", name: "ليلى أحمد", x: at(0)[0], y: at(0)[1] },
    { id: "peer_omar", name: "Omar Khaled", x: at(1)[0], y: at(1)[1], message: t(K.adding_table) },
    { id: "peer_ada", name: "Ada Lovelace", x: 230, y: 170, isIdle: true },
  ];
  return (
    <CursorLayer cursors={cursors} className="h-56 w-full">
      <Surface className="size-full">
        <Text type="small" tone="muted" className="p-3">
          {t(K.canvas)}
        </Text>
      </Surface>
    </CursorLayer>
  );
}
