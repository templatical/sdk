import {
  savedBlocksProviderFor,
  testEmailProvider,
} from "../../host/providers";
import type { ThemeOverrides } from "@templatical/types";
import type { Scene } from "../types";
import { setupBaseCanvas } from "./shared";

/**
 * A host brand (crimson) painted over the stock warm chrome: distinct from
 * both the stock amber and the teal Launchpad email the scene opens on, so
 * the theme is what visibly changed. Every value is
 * an `rgb()` string on purpose: `modal-theming.spec.ts` compares a dialog's
 * computed background, which Chrome serialises as `rgb(r, g, b)`, against the
 * raw `bgElevated` value, and no stock token (all `oklch()`) can match it.
 */
const BRAND_THEME: ThemeOverrides = {
  primary: "rgb(190, 18, 60)",
  primaryHover: "rgb(159, 18, 57)",
  primarySubtle: "rgb(255, 228, 230)",
  bgElevated: "rgb(251, 244, 245)",
  bgHover: "rgb(246, 234, 236)",
  border: "rgb(236, 218, 222)",
  canvasBg: "rgb(248, 239, 241)",
  dark: {
    primary: "rgb(251, 113, 133)",
    primaryHover: "rgb(253, 164, 175)",
    primarySubtle: "rgb(76, 5, 25)",
    bgElevated: "rgb(34, 20, 24)",
    bgHover: "rgb(46, 27, 32)",
    border: "rgb(64, 38, 45)",
    canvasBg: "rgb(20, 11, 14)",
  },
};

export const theming: Scene = {
  id: "theming",
  title: "Theming",
  job: "Paint the chrome your colors",
  initKey: "themeOverrides",
  summary:
    "init({ themeOverrides }) — ThemeOverrides reach the editor root and teleported dialogs.",
  catalog: "oss",
  group: "configure",
  docs: "/guide/theming#themeoverrides-config",
  pointer: {
    selector: '[role="radiogroup"]',
    root: "editor",
    side: "below",
  },
  content: () => setupBaseCanvas(),
  config(ctx) {
    const themeOverrides = { ...BRAND_THEME };
    if (ctx.search.get("modals") === "1") {
      return {
        themeOverrides,
        savedBlocks: savedBlocksProviderFor("theming"),
        testEmail: testEmailProvider,
      };
    }
    return { themeOverrides };
  },
  snippet: `import { init } from "@templatical/editor";
import "@templatical/editor/style.css";

const editor = await init({
  container: document.getElementById("editor"),
  themeOverrides: {
    primary: "rgb(190, 18, 60)",
    primaryHover: "rgb(159, 18, 57)",
    primarySubtle: "rgb(255, 228, 230)",
    bgElevated: "rgb(251, 244, 245)",
    bgHover: "rgb(246, 234, 236)",
    border: "rgb(236, 218, 222)",
    canvasBg: "rgb(248, 239, 241)",
    dark: {
      primary: "rgb(251, 113, 133)",
      primaryHover: "rgb(253, 164, 175)",
      primarySubtle: "rgb(76, 5, 25)",
      bgElevated: "rgb(34, 20, 24)",
      bgHover: "rgb(46, 27, 32)",
      border: "rgb(64, 38, 45)",
      canvasBg: "rgb(20, 11, 14)",
    },
  },
});`,
};
