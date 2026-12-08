/**
 * Stackra file contract:
 * Purpose: rule tests of `stackra/no-event-target-after-await`: in an async React event handler, `event.currentTarget`,
 *          `event.target` and `event.form` read after the first `await` are reported (the Tanel #161 sign-in case
 *          among them); reads before the `await`, inside its argument, of a local copy, in a nested function, or in a
 *          function that is not a handler are not.
 * Boundary: test only; runs the rule through oxlint's RuleTester with the runner from @stackra/testing.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); STA-3685.
 */
import { describe, it } from "@stackra/testing";
import { RuleTester } from "oxlint/plugins-dev";

import { NO_EVENT_TARGET_AFTER_AWAIT_RULE } from "#core/constants/no-event-target-after-await-rule.constant";

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({
  languageOptions: {
    sourceType: "module",
    parserOptions: { lang: "tsx" },
  },
});

/** The finding for one read, with the event parameter's name and the member read. */
const afterAwait = (member: string, event = "event") => ({
  messageId: "afterAwait",
  data: { event, member },
});

tester.run(
  "no-event-target-after-await",
  NO_EVENT_TARGET_AFTER_AWAIT_RULE as unknown as Parameters<RuleTester["run"]>[1],
  {
    valid: [
      // The fix the message names: the form is read into a local before the first await.
      {
        code: "const handleSubmit = async (event: FormEvent<HTMLFormElement>) => { const form = event.currentTarget; await lookup(); new FormData(form); };",
      },
      // A read inside the first await's argument runs before the handler yields.
      {
        code: "const handleChange = async (event: ChangeEvent) => { await save(event.target.value); };",
      },
      // No await at all.
      { code: "<form onSubmit={async (event) => { new FormData(event.currentTarget); }} />;" },
      // Not async: React keeps the event for the whole call.
      {
        code: "<form onSubmit={(event) => { void lookup().then(() => event.currentTarget); }} />;",
      },
      // A nested function is not the handler; its own reads are its own.
      {
        code: "const onClick = async (event: MouseEvent) => { await wait(); const read = (other: { target: unknown }) => other.target; };",
      },
      // Not a handler: no event type, no JSX on* attribute, no handle*/on* name.
      { code: "async function load(event) { await fetch('/x'); return event.target; }" },
      // A handler-named function whose parameter is not an event name and has no event type.
      { code: "const handleRow = async (row) => { await save(row); return row.target; };" },
      // Another object's target after the await is not the event's.
      {
        code: "const onSubmit = async (event: FormEvent) => { await lookup(); return result.target; };",
      },
      // A destructured parameter is a local copy taken before the await.
      {
        code: "const onSubmit = async ({ currentTarget }: FormEvent) => { await lookup(); new FormData(currentTarget); };",
      },
    ],
    invalid: [
      // The Tanel #161 case: the sign-in form read after the SSO lookup.
      {
        code: "const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => { event.preventDefault(); await lookup(); const data = new FormData(event.currentTarget); };",
        errors: [afterAwait("currentTarget")],
      },
      {
        code: "<form onSubmit={async (event) => { await lookup(); new FormData(event.currentTarget); }} />;",
        errors: [afterAwait("currentTarget")],
      },
      {
        code: "<button onClick={async (e) => { await wait(); e.target.blur(); }} />;",
        errors: [afterAwait("target", "e")],
      },
      {
        code: "async function handleChange(event) { await save(); return event.form; }",
        errors: [afterAwait("form")],
      },
      {
        code: "const onChange = useCallback(async (evt) => { await save(); evt['currentTarget'].reset(); }, []);",
        errors: [afterAwait("currentTarget", "evt")],
      },
      // Every read after the first await is reported, the one inside a later await too.
      {
        code: "const handleSubmit = async (event: FormEvent) => { await a(); await b(event.target); event.currentTarget.reset(); };",
        errors: [afterAwait("target"), afterAwait("currentTarget")],
      },
      // A class field handler.
      {
        code: "class Form { onSubmit = async (event: SubmitEvent) => { await a(); return event.target; }; }",
        errors: [afterAwait("target")],
      },
    ],
  },
);
