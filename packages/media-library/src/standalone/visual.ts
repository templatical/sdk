import MediaLibrary from "./MediaLibrary.vue";
import { loadMediaTranslations, type MediaTranslations } from "../i18n";
import type {
  MediaLibraryConfig,
  MediaLibraryInstance,
  MediaThemeOverrides,
} from "./types";
import { createApp, h, ref, type App, type Ref } from "vue";

import "../styles/index.css";

export type { MediaAsset, MediaFolder } from "@templatical/types";
export type {
  MediaLibraryConfig,
  MediaLibraryInstance,
  MediaThemeOverrides,
} from "./types";

let appInstance: App | null = null;
let mountingApp: App | null = null;
let disposeAfterMount = false;
const mediaLibraryRef: Ref<InstanceType<typeof MediaLibrary> | null> =
  ref(null);
let generation = 0;
const pendingInits = new Set<() => void>();

function cancelPendingInits(): void {
  for (const cancel of pendingInits) {
    cancel();
  }
  pendingInits.clear();
}

async function init(config: MediaLibraryConfig): Promise<MediaLibraryInstance> {
  const container =
    typeof config.container === "string"
      ? document.querySelector(config.container)
      : config.container;

  if (!container) {
    throw new Error(`Container element not found: ${config.container}`);
  }

  const requestGeneration = ++generation;
  cancelPendingInits();
  let cancel!: () => void;
  const cancelled = new Promise<never>((_resolve, reject) => {
    cancel = () => reject(new Error("Media library init cancelled"));
  });
  pendingInits.add(cancel);

  const initialize = async (): Promise<MediaLibraryInstance> => {
    const translations: MediaTranslations = await loadMediaTranslations(
      config.uiLocale ?? "en",
    );
    if (requestGeneration !== generation) {
      throw new Error("Media library init cancelled");
    }

    applyThemeOverrides(container as HTMLElement, config.themeOverrides);
    disposeCurrent();

    return new Promise((resolve, reject) => {
      let owner!: App;
      try {
        owner = createApp({
          setup() {
            const onReady = () => {
              if (requestGeneration !== generation || appInstance !== owner) {
                return;
              }
              resolve({
                setThemeOverrides: (overrides) =>
                  applyThemeOverrides(container as HTMLElement, overrides),
                unmount: () => disposeApp(owner),
              });
            };

            return () =>
              h(MediaLibrary, {
                provider: config.provider,
                translations,
                onSelect: config.onSelect,
                accept: config.accept,
                uiLocale: config.uiLocale,
                ref: mediaLibraryRef,
                onReady,
              });
          },
        });

        appInstance = owner;
        mountingApp = owner;
        owner.mount(container);
        mountingApp = null;
        if (disposeAfterMount) {
          disposeAfterMount = false;
          disposeApp(owner);
        }
      } catch (error) {
        mountingApp = null;
        disposeAfterMount = false;
        if (appInstance === owner) {
          appInstance = null;
        }
        reject(error);
      }
    });
  };

  try {
    return await Promise.race([initialize(), cancelled]);
  } finally {
    pendingInits.delete(cancel);
  }
}

function disposeApp(owner: App): void {
  if (appInstance !== owner) return;
  if (mountingApp === owner) {
    disposeAfterMount = true;
    return;
  }
  appInstance = null;
  owner.unmount();
  mediaLibraryRef.value = null;
}

function disposeCurrent(): void {
  if (appInstance) disposeApp(appInstance);
}

function unmount(): void {
  generation += 1;
  cancelPendingInits();
  disposeCurrent();
}

/**
 * The `--tpl-user-*` values this library last wrote on each container, so a
 * later call clears only a value that is still its own: a property the host
 * has since overwritten inline stays.
 */
const writtenThemeProperties = new WeakMap<HTMLElement, Map<string, string>>();

/**
 * A unitless zero is a valid length on its own but not inside `calc()` or
 * `max()`, which need `0px` to subtract from or add to.
 */
function normalizeRadius(radius: string): string {
  return /^[+-]?(?:0+\.?0*|\.0+)$/.test(radius) ? "0px" : radius;
}

// `--tpl-user-*`: `.tpl` redeclares `--tpl-primary` and the radii from these
// hooks, so writing `--tpl-primary` on the container is wiped by that rule.
function applyThemeOverrides(
  container: HTMLElement,
  overrides: MediaThemeOverrides = {},
): void {
  const next = new Map<string, string>();
  const primary = overrides.primary?.trim();
  if (primary) {
    next.set("--tpl-user-primary", primary);
  }
  const trimmedRadius = overrides.radius?.trim();
  if (trimmedRadius) {
    const radius = normalizeRadius(trimmedRadius);
    next.set("--tpl-user-radius", radius);
    next.set("--tpl-user-radius-sm", `max(0px, ${radius} - 3px)`);
    next.set("--tpl-user-radius-lg", `calc(${radius} + 4px)`);
  }

  const written = writtenThemeProperties.get(container) ?? new Map();
  for (const [name, value] of written) {
    if (
      !next.has(name) &&
      container.style.getPropertyValue(name).trim() === value
    ) {
      container.style.removeProperty(name);
    }
  }
  for (const [name, value] of next) {
    container.style.setProperty(name, value);
  }
  writtenThemeProperties.set(container, next);
}

const TemplaticalMedia = {
  init,
  unmount,
};

if (typeof window !== "undefined") {
  (
    window as unknown as Window & { TemplaticalMedia: typeof TemplaticalMedia }
  ).TemplaticalMedia = TemplaticalMedia;
}

export { init, unmount };

export default TemplaticalMedia;
