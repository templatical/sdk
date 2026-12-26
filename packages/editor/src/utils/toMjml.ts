import type {
  CountdownBlock,
  CountdownProvider,
  CustomBlock,
  TemplateContent,
} from "@templatical/types";
import { defaultLocaleOf, SdkError } from "@templatical/types";
import type { RenderFonts } from "./renderProvider";

/**
 * Minimal slice of the editor surface needed by `toMjmlForInstance`.
 * Decoupled from the full `TemplaticalEditor` type so this helper can be
 * tested in isolation with a stub object.
 */
export interface ToMjmlSource {
  getContent(): TemplateContent;
  renderCustomBlock(block: CustomBlock): Promise<string>;
  /**
   * Optional. The fonts the editor is rendering with, forwarded to the renderer's
   * `customFonts` / `defaultFallbackFont`. Without it a template using a custom
   * face exports with no `<mj-font>` declaration and no fallback stack — i.e. the
   * mail client silently substitutes. Provided by both editors, and by anything
   * that has a fonts manager; a source that omits it produces byte-identical
   * MJML to one whose template uses no custom face.
   */
  getFonts?: () => RenderFonts;
  /**
   * Optional. Look up the definition-level CSS for a custom block type.
   * Returns `undefined` when the definition is unknown or has no
   * `stylesheet`. Wired to the renderer's `getCustomBlockStylesheet` option
   * so authored responsive/hover/font CSS lands in `<mj-head>` deduped per
   * definition. Omitting it is optional-by-design: the resolver is simply not
   * passed through, so no `<mj-head>` stylesheet is emitted.
   */
  getCustomBlockStylesheet?: (customType: string) => string | undefined;
  /**
   * Optional. Base URL for the social-icon PNGs, forwarded to the renderer’s
   * `socialIconsBaseUrl`. Omitting it leaves the renderer on its version-pinned
   * jsDelivr default, so output matches today’s `toMjml()` for the same template.
   */
  socialIconsBaseUrl?: string;
  /**
   * Optional. Embedder shell forwarded to the renderer's `layout` option only
   * when defined, so `toMjml()` composes and a source that omits it produces
   * today's unshelled MJML. Never written into `getContent()`.
   */
  getLayout?: () => TemplateContent | undefined;
  /** Host image source for locally rendered countdown blocks. */
  countdown?: CountdownProvider;
}

/**
 * Lazy-load `@templatical/renderer` and render the editor's current content
 * to MJML, wiring the editor's own custom block resolver into the renderer's
 * `renderCustomBlock` callback.
 *
 * The renderer is an optional peer dependency (small, MIT-licensed). It is
 * only loaded when an export is actually requested. Consumers that don't
 * need MJML export at all (e.g., embedding the editor in an app where the
 * backend handles export) can omit the install entirely; calling `toMjml()`
 * in that case throws a clear error naming the missing package.
 *
 * The dynamic import is cached by the module system, so subsequent calls
 * skip the import overhead.
 */
/**
 * Resolve `@templatical/renderer`, or `null` when it isn't installed.
 *
 * The single `import("@templatical/renderer")` site in the package, so callers
 * can choose their own failure behaviour without duplicating the dynamic import
 * or matching on an error message. {@link toMjmlForInstance} throws when this
 * returns `null`; the test-email path degrades to JSON-only and warns once,
 * because there the renderer is opt-in and a missing install must not break
 * sending.
 *
 * Cheap to call repeatedly — the module system caches the import, so a second
 * call after a successful first one costs nothing.
 */
export async function tryLoadRenderer(): Promise<
  typeof import("@templatical/renderer") | null
> {
  try {
    return await import("@templatical/renderer");
  } catch {
    return null;
  }
}

export async function toMjmlForInstance(
  instance: ToMjmlSource,
  options?: { locale?: string },
): Promise<string> {
  const renderer = await tryLoadRenderer();
  if (!renderer) {
    throw new SdkError(
      "[Templatical] toMjml() requires the @templatical/renderer package. Please install it.",
      { code: "render_unavailable" },
    );
  }
  const stylesheetResolver = instance.getCustomBlockStylesheet;
  const fonts = instance.getFonts?.();
  const layout = instance.getLayout?.();
  const content = instance.getContent();
  const locale = options?.locale ?? defaultLocaleOf(content);
  const provider = instance.countdown;
  return renderer.renderToMjml(content, {
    ...(options?.locale !== undefined ? { locale: options.locale } : {}),
    renderCustomBlock: instance.renderCustomBlock,
    // Only pass through when the source actually provides a resolver, so a
    // caller that doesn't care about stylesheets sees an options shape (and MJML
    // output) with no stylesheet key at all rather than an explicit `undefined`.
    ...(stylesheetResolver
      ? {
          getCustomBlockStylesheet: (customType: string) =>
            stylesheetResolver(customType),
        }
      : {}),
    ...(fonts
      ? {
          customFonts: fonts.customFonts,
          defaultFallbackFont: fonts.defaultFallback,
        }
      : {}),
    ...(instance.socialIconsBaseUrl
      ? { socialIconsBaseUrl: instance.socialIconsBaseUrl }
      : {}),
    ...(layout ? { layout } : {}),
    ...(provider
      ? {
          blockRenderers: {
            // The renderer dispatches by block type, so this only receives countdown blocks.
            countdown: (block: TemplateContent["blocks"][number]) => {
              const countdown = block as CountdownBlock;
              return renderer.renderCountdownImage(
                countdown,
                provider.imageUrl(countdown),
                { locale },
              );
            },
          },
        }
      : {}),
  });
}
