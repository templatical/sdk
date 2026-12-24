import type { Scene, SceneContext } from "../types";
import { emptyCanvas } from "./shared";

/** The locale the scene opens in: not English, so the effect shows. */
const DEFAULT_LOCALE = "de";

function localeOf(ctx: SceneContext): string {
  return ctx.search.get("uiLocale") ?? DEFAULT_LOCALE;
}

function snippetWith(locale: string): string {
  return `import { init } from "@templatical/editor";
import "@templatical/editor/style.css";

const editor = await init({
  container: document.getElementById("editor"),
  uiLocale: "${locale}",
});`;
}

export const i18n: Scene = {
  id: "i18n",
  title: "Internationalization",
  job: "Editor chrome in any of its languages",
  initKey: "uiLocale",
  summary:
    'init({ uiLocale: "de" }) — German editor chrome and block defaults.',
  catalog: "oss",
  group: "configure",
  docs: "/guide/i18n#setting-the-locale",
  pointer: {
    selector: '[data-testid="scene-init-key"]',
    root: "page",
    side: "below",
  },
  valuePicker: {
    param: "uiLocale",
    fallback: DEFAULT_LOCALE,
    values: "editor-locales",
  },
  content: (ctx) => emptyCanvas(localeOf(ctx)),
  config(ctx) {
    return { uiLocale: localeOf(ctx) };
  },
  snippet: snippetWith(DEFAULT_LOCALE),
  snippetFor: (ctx) => snippetWith(localeOf(ctx)),
};
