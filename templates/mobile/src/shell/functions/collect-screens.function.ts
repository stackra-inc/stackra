/**
 * Stackra file contract:
 * Purpose: `collectScreens(modules, context)`, one start's registration: calls each product module's `register`
 *          (else its default export when that is a function) once, in order, with a `MobileShell`, and answers the
 *          screens in home-list order (`order` first, then registration order) with every refusal: a module that
 *          exports no register function, a `register` that throws or rejects, a screen whose name is not
 *          `SCREEN_NAME` or repeats an earlier one.
 * Boundary: plain TypeScript, no React Native import, so tests run it in node. A refusal never stops the others: the
 *           shell starts with the screens that registered and lists the rest.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 2); ADR 0436 (decision 3).
 */
import { SCREEN_NAME } from "#src/shell/constants/screen-name.constant";
import type { MobileScreen } from "#src/shell/types/mobile-screen.type";
import type { MobileShell } from "#src/shell/types/mobile-shell.type";
import type { ProductModule } from "#src/shell/types/product-module.type";
import type { RegisteredScreens } from "#src/shell/types/registered-screens.type";

/** The message of a thrown value. */
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Registers every product module.
 *
 * @param modules - the product packages' native entries (`PRODUCT_MODULES`).
 * @param context - the build's capability flags and the active locale.
 * @example
 * const { screens, problems } = await collectScreens(PRODUCT_MODULES, { capabilities: [], locale: "en", rtl: false });
 */
export async function collectScreens<C>(
  modules: readonly ProductModule[],
  context: Pick<MobileShell<C>, "capabilities" | "locale" | "rtl">,
): Promise<RegisteredScreens<C>> {
  const screens: { readonly screen: MobileScreen<C>; readonly at: number }[] = [];
  const problems: string[] = [];
  for (const [index, module] of modules.entries()) {
    const entry =
      typeof module.register === "function"
        ? module.register
        : typeof module.default === "function"
          ? module.default
          : undefined;
    if (entry === undefined) {
      problems.push(`product module ${index}: exports no register(shell) function`);
      continue;
    }
    const shell: MobileShell<C> = {
      ...context,
      screen(screen) {
        if (!SCREEN_NAME.test(screen.name))
          problems.push(
            `product module ${index}: screen name "${screen.name}" is not ${SCREEN_NAME}`,
          );
        else if (screens.some((other) => other.screen.name === screen.name))
          problems.push(`product module ${index}: screen "${screen.name}" is already registered`);
        else screens.push({ screen, at: screens.length });
      },
    };
    try {
      await (entry as (shell: MobileShell<C>) => unknown)(shell);
    } catch (error) {
      problems.push(`product module ${index}: register failed: ${messageOf(error)}`);
    }
  }
  const sorted = screens.toSorted(
    (a, b) =>
      (a.screen.order ?? Number.MAX_SAFE_INTEGER) - (b.screen.order ?? Number.MAX_SAFE_INTEGER) ||
      a.at - b.at,
  );
  return { screens: sorted.map(({ screen }) => screen), problems };
}
