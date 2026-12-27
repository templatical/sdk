import type {
  MediaAsset,
  MediaCategory,
  MediaProvider,
  ThemeOverrides,
} from "@templatical/types";

/**
 * The theme tokens the standalone library takes: the editor's
 * `ThemeOverrides` keys for the accent colour and the corner radius. `radius`
 * is a CSS length; the small and large radii follow it.
 */
export type MediaThemeOverrides = Pick<ThemeOverrides, "primary" | "radius">;

export interface MediaLibraryConfig {
  container: string | HTMLElement;
  provider: MediaProvider;
  /** BCP-47 UI language for the library's strings, defaulting to English. */
  uiLocale?: string;
  themeOverrides?: MediaThemeOverrides;
  onSelect?: (asset: MediaAsset) => void;
  accept?: MediaCategory[];
}

export interface MediaLibraryInstance {
  /**
   * Replace the theme overrides. A key left out goes back to the stock
   * value.
   */
  setThemeOverrides(overrides: MediaThemeOverrides): void;
  unmount(): void;
}
