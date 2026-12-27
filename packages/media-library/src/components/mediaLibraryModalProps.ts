import type { MediaCategory, MediaProvider } from "@templatical/types";

/** Props of `MediaLibraryModal`. */
export interface MediaLibraryModalProps {
  visible: boolean;
  /**
   * Storage backend. **A prop, not an injection.** An injection would have
   * to agree with the host on key identity: a bare string never resolves
   * the `Symbol` a host provides, and the miss is silent. A prop is checked
   * at compile time.
   */
  provider: MediaProvider;
  accept?: MediaCategory[];
  popoverTarget?: HTMLElement | null;
  /**
   * BCP-47 UI language for this package's own strings, defaulting to
   * English: the value the editor takes as `init({ uiLocale })`.
   *
   * A locale rather than the strings themselves: media-library owns its
   * translations and loads them here, so a host passes a value it already has
   * and never handles media copy. That also keeps the load lazy — the host
   * imports nothing from this package's i18n, so nothing is fetched until this
   * modal mounts.
   */
  uiLocale?: string;
  /**
   * Resolved UI theme (`"light"` / `"dark"`) for the overlay chrome.
   *
   * A plain value rather than the host's ref: props are reactive, so the
   * modal tracks a host theme toggle without this package depending on how
   * the host stores it. A host with an `"auto"` setting resolves it first.
   */
  uiTheme?: "light" | "dark";
  /** Forwarded on list / create / importFromUrl when a template is loaded. */
  templateId?: string;
  /**
   * Failures from the storage provider. The composable already reports
   * them here; a host that wants them on its own `onError` passes that
   * function through. Standalone `init()` has no such config, so this
   * stays optional.
   */
  onError?: (error: Error) => void;
  /**
   * Skips the panel's scale-in. A host that showed its own loading frame
   * first sets it, so the panel doesn't play a second opening animation.
   */
  skipEntrance?: boolean;
}
