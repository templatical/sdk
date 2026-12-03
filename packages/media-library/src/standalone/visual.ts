import MediaLibrary from "./MediaLibrary.vue";
import { loadMediaTranslations, type MediaTranslations } from "../i18n";
import type { MediaLibraryConfig, MediaLibraryInstance } from "./types";
import { createApp, h, ref, type App, type Ref } from "vue";

import "../styles/index.css";

export type { MediaAsset, MediaFolder } from "@templatical/types";
export type { MediaLibraryConfig, MediaLibraryInstance } from "./types";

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
      config.locale ?? "en",
    );
    if (requestGeneration !== generation) {
      throw new Error("Media library init cancelled");
    }

    applyTheme(container as HTMLElement, config.theme);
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
                setTheme: (theme) =>
                  applyTheme(container as HTMLElement, theme),
                unmount: () => disposeApp(owner),
              });
            };

            return () =>
              h(MediaLibrary, {
                provider: config.provider,
                translations,
                onSelect: config.onSelect,
                accept: config.accept,
                locale: config.locale,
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

function applyTheme(
  container: HTMLElement,
  theme?: { primaryColor?: string; borderRadius?: number },
): void {
  if (!theme) {
    return;
  }

  if (theme.primaryColor) {
    // `--tpl-user-*`: `.tpl` redeclares `--tpl-primary` from this override.
    // Writing `--tpl-primary` on the container is wiped by that declaration.
    container.style.setProperty("--tpl-user-primary", theme.primaryColor);
  }

  if (theme.borderRadius !== undefined) {
    container.style.setProperty("--tpl-user-radius", `${theme.borderRadius}px`);
    container.style.setProperty(
      "--tpl-user-radius-sm",
      `${Math.max(0, theme.borderRadius - 3)}px`,
    );
    container.style.setProperty(
      "--tpl-user-radius-lg",
      `${theme.borderRadius + 4}px`,
    );
  }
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
