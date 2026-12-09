/**
 * Stackra file contract:
 * Purpose: `MDX_COMPONENTS_TEMPLATE`, the `app/mdx-components.tsx` of a generated Fumadocs site: Fumadocs' MDX
 *          components, with the cards and callouts drawn by the Stackra design system (`@stackra/ui/react`) instead of
 *          Fumadocs' own, plus the transitional map of the Mintlify names pages still use:
 *          - `Card` (Mintlify's and Fumadocs') as a Stackra `Card`: the icon in a soft tile, the title a level-3
 *            heading and, with `href`, a link stretched over the whole card (one tab stop, named by the title; the
 *            card shows the hover and focus ring), the body muted under it;
 *          - `CardGroup` and Fumadocs' `Cards` as a Stackra `Grid` that fits as many columns as `cols` asks for and
 *            the width allows (one on a phone);
 *          - `Note` and `Info`, `Tip`, `Check`, `Warning` and `Danger`, and Fumadocs' `Callout` by its `type`, as a
 *            Stackra `Alert` of the matching tone (`accent`, `default`, `success` with a bulb, `success`, `warning`,
 *            `danger`), the body as its description;
 *          - `Steps` and `Step`, `Tabs` and `Tab` (the tab titles become the items), `Accordion` and
 *            `AccordionGroup` (a lone `Accordion` gets its own group) stay Fumadocs', `Frame` is a figure and
 *            `CodeGroup` stacked code blocks.
 *          Each Stackra part sits in React Aria's `I18nProvider` at the page's locale (so an icon that points the
 *          reading way mirrors on an Arabic page) and in `IconRegistryProvider` with `app/icons.ts`, the Lucide icons
 *          the pages name.
 * Boundary: a constant; `emitDocsSite` refuses a capitalised tag that is neither here nor imported by its page
 *           (`docs_component_unknown`), so keep its name list in step with this map. Light and dark come from the
 *           `.dark` class Fumadocs' theme switch sets, which the Stackra theme keys on, and the direction from the
 *           document's `dir`: no `DesignSystemProvider` is mounted (the site's shell is Fumadocs'). Styling is
 *           `app/app.css`: HeroUI's card and alert rules and the Stackra theme (`APP_CSS_TEMPLATE`). The extra
 *           classes here only fit a Stackra part to MDX prose: the stretched link, prose margins cleared at the edges
 *           of a card body or callout, a callout's description laid out as a block so paragraphs, lists and code
 *           blocks can sit in it, and an empty callout title hidden.
 * Runtime: isomorphic
 * Governing contract: ADR 0514 (decision 10: the transitional Mintlify mapping); STA-2026 (FR-009, research R7);
 *                     ADR 0302 (decision 3: the web components); ADR 0303 (decisions 7 and 10: tones and icons);
 *                     ADR 0060 (right to left); STA-3788 (docs cards and callouts drawn with Stackra UI).
 */

/** The emitted `app/mdx-components.tsx`. */
export const MDX_COMPONENTS_TEMPLATE = `import { IconRegistryProvider } from "@stackra/icons/react";
import { Alert, Card, Grid, Icon } from "@stackra/ui/react";
import Link from "fumadocs-core/link";
import { Accordion, Accordions } from "fumadocs-ui/components/accordion";
import { Step, Steps } from "fumadocs-ui/components/steps";
import { Tab, Tabs } from "fumadocs-ui/components/tabs";
import { useI18n } from "fumadocs-ui/contexts/i18n";
import defaultMdxComponents from "fumadocs-ui/mdx";
import { I18nProvider } from "react-aria-components";
import { Children, createContext, isValidElement, useContext, type ReactNode } from "react";

import { DOCS_ICONS } from "./icons";

type Props = {
  readonly children?: ReactNode;
  readonly title?: string;
  readonly [prop: string]: unknown;
};

/** A Stackra Alert tone (the five shared feedback tones). */
type Tone = "default" | "accent" | "success" | "warning" | "danger";

/**
 * The design system's context for one Stackra part: React Aria at the page's locale (Fumadocs' i18n context; "en",
 * the single-language shell's <html lang>, when there is none) and the icons the pages name.
 */
function Stackra({ children }: { readonly children: ReactNode }) {
  const { locale } = useI18n();
  return (
    <I18nProvider locale={locale ?? "en"}>
      <IconRegistryProvider registry={DOCS_ICONS}>{children}</IconRegistryProvider>
    </I18nProvider>
  );
}

/**
 * Fits an Alert to MDX prose: the title's prose margins cleared and the title hidden when there is none (Mintlify
 * callouts rarely have one), the content allowed to shrink, the description (HeroUI's inline span) laid out as a
 * full-width block for paragraphs, lists and code blocks, with no prose margin before its first or after its last block.
 */
const CALLOUT_CLASS = [
  "my-6",
  "[&_[data-slot=alert-title]]:my-0",
  "[&_[data-slot=alert-title]:empty]:hidden",
  "[&_[data-slot=alert-content]]:min-w-0",
  "[&_[data-slot=alert-description]]:block",
  "[&_[data-slot=alert-description]]:w-full",
  "[&_[data-slot=alert-description]>:first-child]:mt-0",
  "[&_[data-slot=alert-description]>:last-child]:mb-0",
].join(" ");

/** A callout as a Stackra Alert: the tone, its own icon or the tone's, the title (if any) and the body. */
function Notice({
  tone,
  icon,
  title,
  children,
}: {
  readonly tone: Tone;
  readonly icon?: unknown;
  readonly title?: unknown;
  readonly children?: ReactNode;
}) {
  return (
    <Stackra>
      <Alert
        tone={tone}
        title={(title as ReactNode) ?? null}
        description={children}
        {...(icon === undefined || icon === null ? {} : { icon: icon as never })}
        className={CALLOUT_CLASS}
      />
    </Stackra>
  );
}

/** A Mintlify callout name as a Stackra Alert of one tone; \`icon\` overrides the tone's own. */
const callout =
  (tone: Tone, icon?: string) =>
  ({ title, children }: Props) => (
    <Notice tone={tone} icon={icon} title={title}>
      {children}
    </Notice>
  );

/** Fumadocs' callout types by Stackra tone, and the icon of the one with its own (\`idea\`, a bulb). */
const CALLOUT_TYPES: Readonly<Record<string, readonly [Tone, string?]>> = {
  info: ["accent"],
  warn: ["warning"],
  warning: ["warning"],
  error: ["danger"],
  success: ["success"],
  idea: ["success", "lightbulb"],
};

/** Fumadocs' own \`<Callout type="...">\` as a Stackra Alert; an unknown or missing type reads as \`info\`. */
function StackraCallout({ type, title, icon, children }: Props) {
  const [tone, own] = CALLOUT_TYPES[typeof type === "string" ? type : "info"] ?? ["accent"];
  return (
    <Notice tone={tone} icon={icon ?? own} title={title}>
      {children}
    </Notice>
  );
}

/** The card a link is stretched over: the hover fill and the focus ring of its link, drawn on the whole card. */
const LINK_CARD_CLASS = [
  "transition-colors motion-reduce:transition-none",
  "has-[[data-slot=card-link]:hover]:bg-surface-hover",
  "has-[[data-slot=card-link]:focus-visible]:outline-2",
  "has-[[data-slot=card-link]:focus-visible]:outline-offset-2",
  "has-[[data-slot=card-link]:focus-visible]:outline-focus",
].join(" ");

/**
 * A card as a Stackra Card: the icon (a Lucide name, or an element as given) in a soft tile, the title as a level-3
 * heading, Fumadocs' \`description\` under it and the body muted below. With \`href\` the title is a link whose box is
 * stretched over the card, so the whole card is one link and one tab stop, named by the title alone; a link inside
 * the body stays above it and keeps working.
 */
function StackraCard({ title, href, icon, description, children }: Props) {
  const link = typeof href === "string" && href !== "" ? href : undefined;
  const hasIcon = icon !== undefined && icon !== null && icon !== "";
  return (
    <Stackra>
      <Card className={link === undefined ? undefined : LINK_CARD_CLASS}>
        <Card.Header className="not-prose gap-2">
          {hasIcon ? (
            <span
              aria-hidden
              className="mb-1 grid size-9 shrink-0 place-items-center rounded-[var(--radius-container)] bg-default text-foreground"
            >
              {typeof icon === "string" ? <Icon name={icon as never} size="sm" /> : (icon as ReactNode)}
            </span>
          ) : null}
          <Card.Title level={3}>
            {link === undefined ? (
              title
            ) : (
              <Link
                href={link}
                data-slot="card-link"
                className="after:absolute after:inset-0 focus-visible:outline-none"
              >
                {title}
              </Link>
            )}
          </Card.Title>
          {description === undefined || description === null ? null : (
            <Card.Description>{description as ReactNode}</Card.Description>
          )}
        </Card.Header>
        {children === undefined || children === null ? null : (
          <Card.Content className="prose-no-margin text-sm text-muted [&_a]:relative [&_a]:z-10">
            {children}
          </Card.Content>
        )}
      </Card>
    </Stackra>
  );
}

/**
 * The narrowest card of a group of \`cols\` columns, in pixels: chosen so no more than \`cols\` fit across a docs page
 * (about 900px of content), while a narrower page or a phone gets fewer.
 */
const CARD_WIDTH: Readonly<Record<number, number>> = { 2: 300, 3: 220, 4: 170 };

/** A group of cards as a Stackra Grid: \`cols\` (Mintlify's, 1 to 4, default 2) caps the columns the width allows. */
function CardGrid({ cols, children }: Props) {
  const count = Math.min(4, Math.max(1, Math.floor(Number(cols ?? 2)) || 2));
  return (
    <Grid
      gap="md"
      className="my-6"
      {...(count === 1 ? { columns: 1 } : { minItemWidth: CARD_WIDTH[count] })}
    >
      {children}
    </Grid>
  );
}

function MintlifyStep({ title, children }: Props) {
  return (
    <Step>
      {title === undefined ? null : <h3>{title}</h3>}
      {children}
    </Step>
  );
}

function MintlifyTabs({ children }: Props) {
  const items = Children.toArray(children)
    .filter(isValidElement)
    .map((tab) => String((tab.props as Props).title ?? ""));
  return <Tabs items={items}>{children}</Tabs>;
}

function MintlifyTab({ title, children }: Props) {
  return <Tab value={title}>{children}</Tab>;
}

const InGroup = createContext(false);

function MintlifyAccordionGroup({ children }: Props) {
  return (
    <InGroup.Provider value={true}>
      <Accordions type="multiple">{children as ReactNode}</Accordions>
    </InGroup.Provider>
  );
}

function MintlifyAccordion({ title, children }: Props) {
  const item = <Accordion title={title ?? ""}>{children}</Accordion>;
  return useContext(InGroup) ? item : <Accordions type="single">{item}</Accordions>;
}

function Frame({ caption, children }: Props) {
  return (
    <figure>
      {children}
      {typeof caption === "string" ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}

function CodeGroup({ children }: Props) {
  return <div className="flex flex-col gap-2">{children}</div>;
}

export const mdxComponents = {
  ...defaultMdxComponents,
  Callout: StackraCallout,
  Cards: CardGrid,
  Note: callout("accent"),
  Info: callout("default"),
  Tip: callout("success", "lightbulb"),
  Warning: callout("warning"),
  Danger: callout("danger"),
  Check: callout("success"),
  Card: StackraCard,
  CardGroup: CardGrid,
  Steps,
  Step: MintlifyStep,
  Tabs: MintlifyTabs,
  Tab: MintlifyTab,
  Accordion: MintlifyAccordion,
  AccordionGroup: MintlifyAccordionGroup,
  Frame,
  CodeGroup,
};
`;
