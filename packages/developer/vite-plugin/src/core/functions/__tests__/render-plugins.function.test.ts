/**
 * Stackra file contract:
 * Purpose: unit tests of `renderPlugins`: a single-page app gets React and Tailwind; a server-rendered member gets the
 *          Workers runtime for `ssr` over gen's Wrangler config, Tailwind and React Router, and no React plugin. The
 *          Workers and React Router plugins are optional peers (STA-3932): with one missing, a server-rendered build
 *          stops with one error that names the package to add, and a single-page app never loads either.
 * Boundary: test only; the four framework plugins are mocked to named markers.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0297 (decisions 1 and 2); STA-3932.
 */
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { renderPlugins } from "#core/functions/render-plugins.function";

const { cloudflare } = vi.hoisted(() => ({ cloudflare: vi.fn(() => ({ name: "cloudflare" })) }));
vi.mock("@vitejs/plugin-react", () => ({ default: () => ({ name: "react" }) }));
vi.mock("@tailwindcss/vite", () => ({ default: () => ({ name: "tailwindcss" }) }));
vi.mock("@cloudflare/vite-plugin", () => ({ cloudflare }));
vi.mock("@react-router/dev/vite", () => ({ reactRouter: () => ({ name: "react-router" }) }));

describe("renderPlugins", () => {
  it("builds a single-page app with React and Tailwind", async () => {
    expect(await renderPlugins(false)).toEqual([{ name: "react" }, { name: "tailwindcss" }]);
    expect(cloudflare).not.toHaveBeenCalled();
  });

  it("renders on the Worker through React Router framework mode", async () => {
    expect(await renderPlugins(true)).toEqual([
      { name: "cloudflare" },
      { name: "tailwindcss" },
      { name: "react-router" },
    ]);
    expect(cloudflare).toHaveBeenCalledWith({
      configPath: ".stackra/wrangler.jsonc",
      viteEnvironment: { name: "ssr" },
    });
  });
});

/** An import that fails the way Node fails for a package that is not installed. */
const notInstalled = (name: string) => () =>
  Promise.reject(
    Object.assign(new Error(`Cannot find package '${name}' imported from /member/vite.config.ts`), {
      code: "ERR_MODULE_NOT_FOUND",
    }),
  );

describe("renderPlugins without a server-render peer (STA-3932: both are optional peers)", () => {
  const present = {
    cloudflare: () => import("@cloudflare/vite-plugin"),
    reactRouter: () => import("@react-router/dev/vite"),
  };

  it("says to add @cloudflare/vite-plugin when it is not installed", async () => {
    const rejection = expect(
      renderPlugins(true, { ...present, cloudflare: notInstalled("@cloudflare/vite-plugin") }),
    ).rejects;
    await rejection.toThrow(/optional peer of @stackra\/vite-plugin/);
    await rejection.toThrow(/pnpm add -D @cloudflare\/vite-plugin/);
  });

  it("says to add @react-router/dev when it is not installed", async () => {
    await expect(
      renderPlugins(true, { ...present, reactRouter: notInstalled("@react-router/dev") }),
    ).rejects.toThrow(/pnpm add -D @react-router\/dev/);
  });

  it("never loads either peer for a single-page app", async () => {
    const peers = {
      cloudflare: notInstalled("@cloudflare/vite-plugin"),
      reactRouter: notInstalled("@react-router/dev"),
    };
    expect(await renderPlugins(false, peers)).toEqual([{ name: "react" }, { name: "tailwindcss" }]);
  });
});
