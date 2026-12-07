/**
 * Stackra file contract:
 * Purpose: `MobileScreen<C>`, one screen a product package registers into the mobile shell: its route name, its title
 *          (one string, or one per locale such as `{ en: "Orders", ar: "الطلبات" }`), the component that draws it,
 *          and its place in the shell's home list.
 * Boundary: type only. Generic in the component type, so the registry stays plain TypeScript that tests run in node;
 *           the app narrows `C` to a React component.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 2); ADR 0436 (decision 3: screens are the packages', the chrome the shell's).
 */

/** A screen a product package registers. */
export type MobileScreen<C = unknown> = {
  /** The route name, unique in the app: lower-case letters, digits and hyphens (`orders`, `order-detail`). */
  readonly name: string;
  /** The title in the header and the home list: one string, or one per locale tag with `en` as the fallback. */
  readonly title: string | Readonly<Record<string, string>>;
  /** The component that draws the screen. */
  readonly component: C;
  /** Its place in the home list, lowest first; screens without one follow in registration order. */
  readonly order?: number;
  /** False keeps the screen out of the home list (a detail screen another screen opens). Default true. */
  readonly listed?: boolean;
};
