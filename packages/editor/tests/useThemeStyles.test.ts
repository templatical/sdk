import "./dom-stubs";

import { describe, expect, it } from "vitest";
import { createApp, defineComponent, h, ref, computed } from "vue";
import type { ThemeOverrides } from "@templatical/types";
import { useThemeStyles } from "../src/composables/useThemeStyles";

function withSetup<T>(setup: () => T): { result: T; unmount: () => void } {
  let result: T;
  const app = createApp(
    defineComponent({
      setup() {
        result = setup();
        return () => h("div");
      },
    }),
  );
  app.mount(document.createElement("div"));
  return { result: result!, unmount: () => app.unmount() };
}

describe("useThemeStyles", () => {
  it("returns empty styles when overrides are empty", () => {
    const { result, unmount } = withSetup(() =>
      useThemeStyles({
        themeOverrides: ref<ThemeOverrides>({}),
        resolvedTheme: computed(() => "light"),
      }),
    );

    expect(result.themeStyles.value).toEqual({});
    unmount();
  });

  it("maps light theme overrides to CSS variables", () => {
    const { result, unmount } = withSetup(() =>
      useThemeStyles({
        themeOverrides: ref<ThemeOverrides>({
          primary: "#ff0000",
          bg: "#ffffff",
          text: "#000000",
        }),
        resolvedTheme: computed(() => "light"),
      }),
    );

    expect(result.themeStyles.value["--tpl-primary"]).toBe("#ff0000");
    expect(result.themeStyles.value["--tpl-bg"]).toBe("#ffffff");
    expect(result.themeStyles.value["--tpl-text"]).toBe("#000000");
    unmount();
  });

  it("uses dark overrides when resolvedTheme is dark", () => {
    const { result, unmount } = withSetup(() =>
      useThemeStyles({
        themeOverrides: ref<ThemeOverrides>({
          primary: "#ff0000",
          dark: {
            primary: "#00ff00",
            bg: "#111111",
          },
        }),
        resolvedTheme: computed(() => "dark"),
      }),
    );

    expect(result.themeStyles.value["--tpl-primary"]).toBe("#00ff00");
    expect(result.themeStyles.value["--tpl-bg"]).toBe("#111111");
    // Light-mode primary is NOT inlined in dark mode
    expect(Object.values(result.themeStyles.value)).not.toContain("#ff0000");
    unmount();
  });

  it("does not inline light overrides when in dark mode", () => {
    const { result, unmount } = withSetup(() =>
      useThemeStyles({
        themeOverrides: ref<ThemeOverrides>({
          primary: "#ff0000",
          bg: "#ffffff",
        }),
        resolvedTheme: computed(() => "dark"),
      }),
    );

    // dark overrides are undefined, so nothing is inlined
    expect(result.themeStyles.value).toEqual({});
    unmount();
  });

  it("applies a base radius or font in dark mode, where no dark hook exists", () => {
    const { result, unmount } = withSetup(() =>
      useThemeStyles({
        themeOverrides: ref<ThemeOverrides>({
          primary: "#ff0000",
          radius: "12px",
          fontFamily: "Inter",
          dark: { radiusSm: "2px" },
        }),
        resolvedTheme: computed(() => "dark"),
      }),
    );

    expect(result.themeStyles.value).toEqual({
      "--tpl-radius": "12px",
      "--tpl-font-family": "Inter",
      "--tpl-radius-sm": "2px",
    });
    unmount();
  });

  it("prefers the dark value of a mode-independent token in dark mode", () => {
    const { result, unmount } = withSetup(() =>
      useThemeStyles({
        themeOverrides: ref<ThemeOverrides>({
          radius: "12px",
          dark: { radius: "4px" },
        }),
        resolvedTheme: computed(() => "dark"),
      }),
    );

    expect(result.themeStyles.value).toEqual({ "--tpl-radius": "4px" });
    unmount();
  });

  it("treats an empty dark value as unset and keeps the base radius", () => {
    const { result, unmount } = withSetup(() =>
      useThemeStyles({
        themeOverrides: ref<ThemeOverrides>({
          radius: "12px",
          dark: { radius: "" },
        }),
        resolvedTheme: computed(() => "dark"),
      }),
    );

    expect(result.themeStyles.value).toEqual({ "--tpl-radius": "12px" });
    unmount();
  });

  it("skips falsy values in overrides", () => {
    const { result, unmount } = withSetup(() =>
      useThemeStyles({
        themeOverrides: ref<ThemeOverrides>({
          primary: "#ff0000",
          bg: "",
        }),
        resolvedTheme: computed(() => "light"),
      }),
    );

    expect(result.themeStyles.value["--tpl-primary"]).toBe("#ff0000");
    expect(result.themeStyles.value).not.toHaveProperty("--tpl-bg");
    unmount();
  });

  it("includes extraStyles when provided", () => {
    const { result, unmount } = withSetup(() =>
      useThemeStyles({
        themeOverrides: ref<ThemeOverrides>({ primary: "#ff0000" }),
        resolvedTheme: computed(() => "light"),
        extraStyles: () => ({ "--tpl-drop-text": '"Drop here"' }),
      }),
    );

    expect(result.themeStyles.value["--tpl-primary"]).toBe("#ff0000");
    expect(result.themeStyles.value["--tpl-drop-text"]).toBe('"Drop here"');
    unmount();
  });

  it("reacts to theme override changes", () => {
    const overrides = ref<ThemeOverrides>({ primary: "#ff0000" });
    const { result, unmount } = withSetup(() =>
      useThemeStyles({
        themeOverrides: overrides,
        resolvedTheme: computed(() => "light"),
      }),
    );

    expect(result.themeStyles.value["--tpl-primary"]).toBe("#ff0000");

    overrides.value = { primary: "#00ff00" };
    expect(result.themeStyles.value["--tpl-primary"]).toBe("#00ff00");
    unmount();
  });

  it("reacts to resolvedTheme switching from light to dark", () => {
    const theme = ref("light");
    const { result, unmount } = withSetup(() =>
      useThemeStyles({
        themeOverrides: ref<ThemeOverrides>({
          primary: "#ff0000",
          dark: { primary: "#00ff00" },
        }),
        resolvedTheme: computed(() => theme.value),
      }),
    );

    expect(result.themeStyles.value["--tpl-primary"]).toBe("#ff0000");

    theme.value = "dark";
    expect(result.themeStyles.value["--tpl-primary"]).toBe("#00ff00");
    unmount();
  });

  it("inlines a dark radius without pinning the light value", () => {
    const theme = ref("dark");
    const { result, unmount } = withSetup(() =>
      useThemeStyles({
        themeOverrides: ref<ThemeOverrides>({
          radius: "4px",
          dark: { radius: "2px" },
        }),
        resolvedTheme: computed(() => theme.value),
      }),
    );

    expect(result.themeStyles.value).toEqual({ "--tpl-radius": "2px" });
    theme.value = "light";
    expect(result.themeStyles.value).toEqual({ "--tpl-radius": "4px" });
    unmount();
  });

  it("maps every themeOverrides key to its --tpl-* variable", () => {
    const overrides: ThemeOverrides = {
      baseSize: "16px",
      bg: "#fff",
      bgElevated: "#f8f8f8",
      bgHover: "#f0f0f0",
      bgActive: "#e8e8e8",
      border: "#ddd",
      borderSubtle: "#ccc",
      text: "#111",
      textMuted: "#555",
      textDim: "#888",
      primary: "#6d28d9",
      primaryHover: "#5b21b6",
      primarySubtle: "#ede9fe",
      onPrimary: "#fff",
      secondary: "#0f766e",
      secondaryHover: "#0d9488",
      secondarySubtle: "#ccfbf1",
      success: "#15803d",
      successSubtle: "#dcfce7",
      warning: "#a16207",
      warningSubtle: "#fef9c3",
      danger: "#b91c1c",
      dangerSubtle: "#fee2e2",
      canvasBg: "#fafafa",
      radius: "10px",
      radiusSm: "7px",
      radiusLg: "14px",
      fontFamily: "Geist, sans-serif",
      shadowSm: "0 1px 2px rgba(0, 0, 0, 0.03)",
      shadow: "0 1px 2px rgba(0, 0, 0, 0.04)",
      shadowMd: "0 2px 8px rgba(0, 0, 0, 0.06)",
      shadowLg: "0 4px 16px rgba(0, 0, 0, 0.08)",
      shadowXl: "0 8px 32px rgba(0, 0, 0, 0.1)",
      overlay: "rgba(0, 0, 0, 0.5)",
      ring: "0 0 0 3px #ede9fe",
      transition: "120ms linear",
      panelTransition: "240ms linear",
    };

    const { result, unmount } = withSetup(() =>
      useThemeStyles({
        themeOverrides: ref<ThemeOverrides>(overrides),
        resolvedTheme: computed(() => "light"),
      }),
    );

    expect(result.themeStyles.value).toEqual({
      "--tpl-base-size": "16px",
      "--tpl-bg": "#fff",
      "--tpl-bg-elevated": "#f8f8f8",
      "--tpl-bg-hover": "#f0f0f0",
      "--tpl-bg-active": "#e8e8e8",
      "--tpl-border": "#ddd",
      "--tpl-border-subtle": "#ccc",
      "--tpl-text": "#111",
      "--tpl-text-muted": "#555",
      "--tpl-text-dim": "#888",
      "--tpl-primary": "#6d28d9",
      "--tpl-primary-hover": "#5b21b6",
      "--tpl-primary-subtle": "#ede9fe",
      "--tpl-on-primary": "#fff",
      "--tpl-secondary": "#0f766e",
      "--tpl-secondary-hover": "#0d9488",
      "--tpl-secondary-subtle": "#ccfbf1",
      "--tpl-success": "#15803d",
      "--tpl-success-subtle": "#dcfce7",
      "--tpl-warning": "#a16207",
      "--tpl-warning-subtle": "#fef9c3",
      "--tpl-danger": "#b91c1c",
      "--tpl-danger-subtle": "#fee2e2",
      "--tpl-canvas-bg": "#fafafa",
      "--tpl-radius": "10px",
      "--tpl-radius-sm": "7px",
      "--tpl-radius-lg": "14px",
      "--tpl-font-family": "Geist, sans-serif",
      "--tpl-shadow-sm": "0 1px 2px rgba(0, 0, 0, 0.03)",
      "--tpl-shadow": "0 1px 2px rgba(0, 0, 0, 0.04)",
      "--tpl-shadow-md": "0 2px 8px rgba(0, 0, 0, 0.06)",
      "--tpl-shadow-lg": "0 4px 16px rgba(0, 0, 0, 0.08)",
      "--tpl-shadow-xl": "0 8px 32px rgba(0, 0, 0, 0.1)",
      "--tpl-overlay": "rgba(0, 0, 0, 0.5)",
      "--tpl-ring": "0 0 0 3px #ede9fe",
      "--tpl-transition": "120ms linear",
      "--tpl-panel-transition": "240ms linear",
    });
    unmount();
  });
});
