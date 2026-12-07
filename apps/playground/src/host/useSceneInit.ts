import { init, unmount as unmountEditor } from "@templatical/editor";
import type { TemplaticalEditor } from "@templatical/editor";
import type { MergeTag } from "@templatical/types";
import { overlayTemplateSettings } from "./hostOverlays";
import { compileMjmlDemo, storedTemplateIdFor } from "./providers";
import { resolveShadowDom } from "./shadowMode";
import {
  fetchShare,
  SHARE_LOAD_FAILED,
  SHARE_NOT_FOUND,
  ShareError,
} from "./share";
import type { Scene, SceneContext } from "../scenes/types";

export async function mountScene(
  scene: Scene,
  container: HTMLElement,
  ctx: SceneContext,
): Promise<TemplaticalEditor> {
  const config = scene.config(ctx);
  const shareId = ctx.search.get("s");
  let content = scene.content?.(ctx);
  if (shareId) {
    try {
      content = (await fetchShare(shareId)).content;
    } catch (err) {
      if (err instanceof ShareError && err.code === "not-found") {
        throw new Error(SHARE_NOT_FOUND);
      }
      throw new Error(SHARE_LOAD_FAILED);
    }
  }
  const editor = await init({
    container,
    ...(content ? { content } : {}),
    // Host overlay for Export HTML. Scenes may replace `render`; snippets
    // stay honest because this is not in `scene.config()`.
    render: { compileMjml: compileMjmlDemo },
    ...config,
    ...overlayTemplateSettings(ctx.search),
    // Resolved here rather than left to `...config`: an explicit
    // `?shadowDom=` must still win over a scene's own value.
    shadowDom: resolveShadowDom(config.shadowDom),
  });
  // A share opens its own content. `scene.open` can load a stored or shared
  // (collaboration) template over it, so a share skips it and is created as
  // a template of its own where the store allows.
  if (scene.open && !shareId) {
    await scene.open(editor, ctx);
  } else if (typeof config.templates?.create === "function") {
    // Coming back to a setup resumes the template saved there; creating it
    // again would overwrite saved edits and strand comments on old block ids.
    try {
      // Inside the try: reading the store throws where storage is blocked.
      const storedId = shareId ? null : storedTemplateIdFor(config.templates);
      if (storedId) await editor.load(storedId);
      else await editor.create({ name: scene.title });
    } catch {
      // Read-only store, or attach failed — the canvas still edits.
    }
  }
  const testHooks = window as {
    __tplPlaygroundGetMjml?: (options?: { locale?: string }) => Promise<string>;
    __tplPlaygroundGetHtml?: () => Promise<string>;
    __tplPlaygroundSetMergeTags?: (tags: MergeTag[]) => void;
  };
  testHooks.__tplPlaygroundGetMjml = (options) =>
    editor.toMjml?.(options) ?? Promise.resolve("");
  testHooks.__tplPlaygroundGetHtml = () =>
    editor.toHtml?.() ?? Promise.resolve("");
  testHooks.__tplPlaygroundSetMergeTags = (tags) => editor.setMergeTags(tags);
  return editor;
}

export async function useSceneInit(
  scene: Scene,
  container: HTMLElement,
  ctx: SceneContext,
): Promise<{
  editor: TemplaticalEditor | null;
  initError: string;
  unmount: typeof unmountEditor;
}> {
  try {
    const editor = await mountScene(scene, container, ctx);
    return { editor, initError: "", unmount: unmountEditor };
  } catch (err) {
    return {
      editor: null,
      initError: err instanceof Error ? err.message : String(err),
      unmount: unmountEditor,
    };
  }
}

export { unmountEditor };
