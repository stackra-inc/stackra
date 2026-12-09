/**
 * Stackra file contract:
 * Purpose: proves the native FeedbackIcon draws each tone's own icon at the small size in the tone's theme colour with
 *          nothing registered by the app (the package's own registry holds them), an element as given, and a caller's named icon through the app's registry.
 * Boundary: React Native does not render in vitest: heroui-native is replaced by a recording stand-in, the Lucide icons
 *           by markers so the real Icon resolves a name through the
 *           registries, the package's own included, and draws the marker with the size and colour it would hand the real icon.
 * Runtime: node
 * Governing contract: ADR 0303 (decision 10); ADR 0312 (decision 3); ADR 0022 (test placement).
 */
// @vitest-environment jsdom
// @covers sta-350:FR-114
import { Enum, Tone } from "@stackra/contracts";
import { defineIconRegistry } from "@stackra/icons";
import { IconRegistryProvider } from "@stackra/icons/native";
import { render, screen } from "@testing-library/react";

import { ICON_SIZES } from "#core/constants/icon-sizes.constant";
import { FEEDBACK_BY_TONE } from "#core/constants/feedback-by-tone.constant";
import { FeedbackIcon } from "#native/feedback-icon/feedback-icon";

vi.mock("heroui-native", () => ({
  useIsRTL: () => false,
  useThemeColor: (role: string) => `color:${role}`,
}));

/** A drawn icon: records the name it stands for and the props it is handed, as the real Svg would receive them. */
const marker = (name: string) => (props: object) => (
  <output data-testid="icon" data-name={name} data-props={JSON.stringify(props)} />
);

vi.mock("@stackra/icons/native/lucide-icons", async () => {
  const { createElement } = await import("react");
  const drawn = (name: string) => (props: object) =>
    createElement("output", {
      "data-testid": "icon",
      "data-name": name,
      "data-props": JSON.stringify(props),
    });
  return {
    ArrowDown: drawn("arrow-down"),
    ArrowUp: drawn("arrow-up"),
    ArrowUpDown: drawn("arrow-up-down"),
    Bold: drawn("bold"),
    Code: drawn("code"),
    Heading1: drawn("heading-1"),
    Heading2: drawn("heading-2"),
    Heading3: drawn("heading-3"),
    Italic: drawn("italic"),
    Link: drawn("link"),
    List: drawn("list"),
    ListOrdered: drawn("list-ordered"),
    Quote: drawn("quote"),
    Redo2: drawn("redo-2"),
    Strikethrough: drawn("strikethrough"),
    Underline: drawn("underline"),
    Undo2: drawn("undo-2"),
    Camera: drawn("camera"),
    ChartColumn: drawn("chart-column"),
    Check: drawn("check"),
    ChevronDown: drawn("chevron-down"),
    ChevronLeft: drawn("chevron-left"),
    ChevronRight: drawn("chevron-right"),
    ChevronUp: drawn("chevron-up"),
    CircleAlert: drawn("circle-alert"),
    CircleCheck: drawn("circle-check"),
    CircleDashed: drawn("circle-dashed"),
    CircleDot: drawn("circle-dot"),
    Hourglass: drawn("hourglass"),
    MessageCircle: drawn("message-circle"),
    Copy: drawn("copy"),
    Download: drawn("download"),
    Ellipsis: drawn("ellipsis"),
    Eye: drawn("eye"),
    EyeOff: drawn("eye-off"),
    ExternalLink: drawn("external-link"),
    File: drawn("file"),
    FileArchive: drawn("file-archive"),
    FileImage: drawn("file-image"),
    FileMusic: drawn("file-music"),
    FileSpreadsheet: drawn("file-spreadsheet"),
    FileText: drawn("file-text"),
    FileVideoCamera: drawn("file-video-camera"),
    GripVertical: drawn("grip-vertical"),
    ChevronsRight: drawn("chevrons-right"),
    Columns3: drawn("columns-3"),
    Pin: drawn("pin"),
    Image: drawn("image"),
    ImageOff: drawn("image-off"),
    Images: drawn("images"),
    Info: drawn("info"),
    Link2: drawn("link-2"),
    Maximize2: drawn("maximize-2"),
    Minus: drawn("minus"),
    Pencil: drawn("pencil"),
    Plus: drawn("plus"),
    RefreshCw: drawn("refresh-cw"),
    RotateCcw: drawn("rotate-ccw"),
    Share2: drawn("share-2"),
    ShieldAlert: drawn("shield-alert"),
    SlidersHorizontal: drawn("sliders-horizontal"),
    Sparkles: drawn("sparkles"),
    Table2: drawn("table-2"),
    Trash: drawn("trash"),
    TriangleAlert: drawn("triangle-alert"),
    Upload: drawn("upload"),
    UserRound: drawn("user-round"),
    X: drawn("x"),
  };
});

const propsOf = (): Record<string, unknown> =>
  JSON.parse(screen.getByTestId("icon").dataset["props"] ?? "{}");

describe("FeedbackIcon (native)", () => {
  it.each(Enum.values(Tone))("draws the %s tone's icon, small and in the tone's colour", (tone) => {
    render(<FeedbackIcon tone={tone} />);
    expect(screen.getByTestId("icon").dataset["name"]).toBe(FEEDBACK_BY_TONE[tone].icon);
    expect(propsOf()["size"]).toBe(ICON_SIZES.sm);
    expect(propsOf()["color"]).toBe(`color:${tone === "default" ? "foreground" : tone}`);
  });

  it("draws an element as given", () => {
    render(<FeedbackIcon tone="success" icon={<i data-testid="mine" />} />);
    expect(screen.getByTestId("mine")).toBeTruthy();
    expect(screen.queryByTestId("icon")).toBeNull();
  });

  it("draws a named icon from the app's registry", () => {
    render(
      <IconRegistryProvider registry={defineIconRegistry({ "loyalty::star": marker("star") })}>
        <FeedbackIcon tone="warning" icon="loyalty::star" />
      </IconRegistryProvider>,
    );
    expect(screen.getByTestId("icon").dataset["name"]).toBe("star");
    expect(propsOf()["color"]).toBe("color:warning");
  });
});

// STA-3748: the feedback family's own marks read the theme's AI colour through Uniwind, draw the spinner, and say the
// tone's word; react-native, uniwind, the Lucide provider and the spinner are stand-ins that record what they get.
const cssVariables = vi.hoisted(() => ({ values: {} as Record<string, string> }));

vi.mock("react-native", async () => (await import("#testing/fakes/native-dom")).nativeDom);
vi.mock("uniwind", () => ({
  useCSSVariable: (names: string[]) => names.map((name) => cssVariables.values[name]),
}));
vi.mock("lucide-react-native", async () => {
  const { createElement } = await import("react");
  return {
    LucideProvider: (props: Record<string, unknown>) =>
      createElement(
        "div",
        {
          "data-testid": "lucide-provider",
          "data-color": props["color"],
          "data-size": props["size"],
        },
        props["children"] as never,
      ),
  };
});
vi.mock("#native/spinner/spinner", async () => {
  const { createElement } = await import("react");
  return {
    Spinner: (props: Record<string, unknown>) =>
      createElement("i", { "data-testid": "spinner", "data-tone": props["tone"] }),
  };
});

describe("FeedbackIcon (native), the feedback family's own marks", () => {
  it("draws the AI icon in the theme's AI mark, named by its word", () => {
    cssVariables.values["--color-feedback-ai"] = "#0f766e";
    render(<FeedbackIcon tone="ai" />);
    const provider = screen.getByTestId("lucide-provider");
    expect(provider.dataset["color"]).toBe("#0f766e");
    expect(provider.dataset["size"]).toBe(String(ICON_SIZES.sm));
    expect(screen.getByTestId("icon").dataset["name"]).toBe("sparkles");
    expect(propsOf()["accessibilityLabel"]).toBe("AI");
    expect(propsOf()["color"]).toBeUndefined();
  });

  it("draws the spinner for loading, named by its word", () => {
    const { container } = render(<FeedbackIcon tone="loading" />);
    expect(container.querySelector('[aria-label="Loading"] [data-testid="spinner"]')).toBeTruthy();
    expect(screen.getByTestId("spinner").dataset["tone"]).toBe("muted");
  });

  it("stays silent where text beside it says the status", () => {
    const { container } = render(
      <>
        <FeedbackIcon tone="ai" isDecorative />
        <FeedbackIcon tone="loading" isDecorative />
      </>,
    );
    expect(container.querySelector("[aria-label]")).toBeNull();
    expect(propsOf()["accessibilityLabel"]).toBeUndefined();
  });
});
