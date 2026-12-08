/**
 * Stackra file contract:
 * Purpose: the "basics" demo of the web Turnstile: a reset form with Cloudflare's always-passing test key. The widget is
 *          invisible (the default, STA-3681); sending waits quietly for its token with `waitForTurnstileToken`, so a
 *          visitor quicker than the check sees "waiting", never a bot-check error, and a check that does not finish
 *          in time gets a calm retry line.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0060 (light, dark, RTL); STA-1371.
 */
import {
  Button,
  Text,
  TextField,
  Turnstile,
  TurnstileTimeoutError,
  useCatalogueText,
  waitForTurnstileToken,
} from "@stackra/ui/react";
import { useState } from "react";
import { MESSAGES } from "#src/constants/messages.constant";
import { TURNSTILE_KEYS } from "#src/demos/free/turnstile/turnstile-keys.constant";

/** The demo's keys. */
const K = TURNSTILE_KEYS.turnstile;

/** Cloudflare's public test site key that always passes; a real form uses the app's own key. */
const PASSING_TEST_KEY = "1x00000000000000000000AA";

/** Turnstile: In a form. */
export default function Basics() {
  const t = useCatalogueText(MESSAGES.en);
  const [length, setLength] = useState<number | undefined>(undefined);
  const [state, setState] = useState<"idle" | "checking" | "not_ready">("idle");
  return (
    <form
      className="grid max-w-sm gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        // Taken before the wait: React clears `currentTarget` once the handler returns.
        const form = event.currentTarget;
        setState("checking");
        waitForTurnstileToken(form, { name: "captchaToken" })
          .then((token) => {
            setState("idle");
            setLength(token.length);
          })
          .catch((error: unknown) => {
            // A timeout is quiet: the visitor sees a calm retry line, not a bot-check error.
            if (error instanceof TurnstileTimeoutError) setState("not_ready");
            else throw error;
          });
      }}
    >
      <TextField name="email" type="email" label={t(K.email)} />
      <Turnstile name="captchaToken" siteKey={PASSING_TEST_KEY} />
      <Text type="small" tone="muted">
        {t(K.test_key)}
      </Text>
      <div>
        <Button type="submit" isLoading={state === "checking"}>
          {t(K.send)}
        </Button>
      </div>
      <Text type="small" tone="muted" aria-live="polite">
        {state === "checking"
          ? t(K.checking)
          : state === "not_ready"
            ? t(K.not_ready)
            : length === undefined
              ? t(K.not_sent)
              : t(K.sent, { length })}
      </Text>
    </form>
  );
}
