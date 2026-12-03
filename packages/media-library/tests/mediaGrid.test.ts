// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { nextTick, ref } from "vue";
import { mount, type VueWrapper } from "@vue/test-utils";
import type { MediaAsset } from "@templatical/types";
import { MEDIA_LIMITS_KEY, UI_LOCALE_KEY } from "../src/keys";

const observers = vi.hoisted(() => ({
  cbs: [] as Array<(entries: Array<{ isIntersecting: boolean }>) => void>,
}));

vi.mock("@vueuse/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@vueuse/core")>();
  return {
    ...actual,
    // Mirrors VueUse 15: pause disconnects, resume observes again and
    // delivers the target's current intersection. The last entry the test
    // reported stands in for that fresh notification.
    useIntersectionObserver: (
      _el: unknown,
      cb: (entries: Array<{ isIntersecting: boolean }>) => void,
    ) => {
      let active = true;
      let latest: Array<{ isIntersecting: boolean }> | undefined;
      const deliver = (entries: Array<{ isIntersecting: boolean }>) => {
        latest = entries;
        if (active) {
          cb(entries);
        }
      };
      observers.cbs.push(deliver);
      return {
        stop: vi.fn(),
        pause() {
          active = false;
        },
        resume() {
          active = true;
          if (latest) {
            cb(latest);
          }
        },
      };
    },
  };
});

import MediaGrid from "../src/components/media/MediaGrid.vue";

function createAsset(
  id: string,
  overrides: Partial<MediaAsset> = {},
): MediaAsset {
  return {
    id,
    url: `https://cdn.example.com/${id}.jpg`,
    filename: `${id}.jpg`,
    mimeType: "image/jpeg",
    size: 2048,
    thumbnailUrl: `https://cdn.example.com/${id}-thumb.jpg`,
    width: 800,
    height: 600,
    createdAt: "2026-01-15T00:00:00Z",
    ...overrides,
  };
}

const wrappers: VueWrapper[] = [];

function mountGrid(
  extra: Record<string, unknown> = {},
  limits: Record<string, unknown> = {},
): VueWrapper {
  const wrapper = mount(MediaGrid, {
    props: {
      items: [createAsset("hero")],
      selectedIds: new Set<string>(),
      isLoading: false,
      hasMore: false,
      canUpdate: true,
      canReplace: true,
      ...extra,
    },
    global: {
      provide: {
        [MEDIA_LIMITS_KEY]: limits,
        [UI_LOCALE_KEY]: ref("en"),
      },
    },
  });
  wrappers.push(wrapper);
  return wrapper;
}

afterEach(() => {
  while (wrappers.length) {
    wrappers.pop()?.unmount();
  }
  observers.cbs = [];
});

describe("MediaGrid", () => {
  it("selects on click, toggles on modifier-click, confirms on double-click", async () => {
    const wrapper = mountGrid();
    const item = wrapper.get('[data-testid="media-library-item"]');

    await item.trigger("click");
    expect(wrapper.emitted("select")?.[0]?.[0]).toMatchObject({ id: "hero" });

    await item.trigger("click", { metaKey: true });
    expect(wrapper.emitted("toggle")).toEqual([["hero"]]);

    await item.trigger("dblclick");
    expect(wrapper.emitted("confirm")?.[0]?.[0]).toMatchObject({ id: "hero" });
  });

  it("selects from Enter and Space", async () => {
    const wrapper = mountGrid();
    const item = wrapper.get('[data-testid="media-library-item"]');
    await item.trigger("keydown", { key: "Enter" });
    await item.trigger("keydown", { key: " " });
    await item.trigger("keydown", { key: "a" });
    expect(wrapper.emitted("select")).toHaveLength(2);
  });

  it.each(["grid", "list"] as const)(
    "leaves Enter and Space on the %s edit and replace buttons to those buttons",
    (layout) => {
      const wrapper = mountGrid(layout === "list" ? { layout: "list" } : {});
      const row = wrapper.get('[data-testid="media-library-item"]');

      for (const key of ["Enter", " "]) {
        for (const testid of ["media-edit", "media-replace"]) {
          const event = new KeyboardEvent("keydown", {
            key,
            bubbles: true,
            cancelable: true,
          });
          wrapper.get(`[data-testid="${testid}"]`).element.dispatchEvent(event);
          expect(event.defaultPrevented).toBe(false);
        }
      }

      expect(wrapper.emitted("select")).toBeUndefined();
      expect(wrapper.emitted("edit")).toBeUndefined();
      expect(wrapper.emitted("replace")).toBeUndefined();

      const select = new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        cancelable: true,
      });
      row.element.dispatchEvent(select);
      expect(select.defaultPrevented).toBe(true);
      expect(wrapper.emitted("select")?.[0]?.[0]).toMatchObject({ id: "hero" });
    },
  );

  it("does not confirm a file the accept filter rejects", async () => {
    const wrapper = mountGrid(
      {
        items: [
          createAsset("doc", {
            mimeType: "application/pdf",
            filename: "doc.pdf",
            url: "https://cdn.example.com/doc.pdf",
          }),
        ],
        accept: ["images"],
      },
      {
        mimeTypes: {
          images: ["image/jpeg"],
          documents: ["application/pdf"],
        },
      },
    );
    await wrapper.get('[data-testid="media-library-item"]').trigger("dblclick");
    expect(wrapper.emitted("confirm")).toBeUndefined();
  });

  it("hides edit and replace when the provider or the entry forbids them", () => {
    const wrapper = mountGrid({
      items: [createAsset("locked", { canUpdate: false }), createAsset("open")],
      canUpdate: true,
      canReplace: true,
    });
    expect(
      wrapper
        .find('[data-media-id="locked"] [data-testid="media-edit"]')
        .exists(),
    ).toBe(false);
    expect(
      wrapper
        .find('[data-media-id="open"] [data-testid="media-edit"]')
        .exists(),
    ).toBe(true);

    const noMutations = mountGrid({ canUpdate: false, canReplace: false });
    wrappers.push(noMutations);
    expect(noMutations.find('[data-testid="media-edit"]').exists()).toBe(false);
    expect(noMutations.find('[data-testid="media-replace"]').exists()).toBe(
      false,
    );
  });

  it("emits edit and replace without selecting the card", async () => {
    const wrapper = mountGrid();
    await wrapper.get('[data-testid="media-edit"]').trigger("click");
    await wrapper.get('[data-testid="media-replace"]').trigger("click");
    expect(wrapper.emitted("select")).toBeUndefined();
    expect(wrapper.emitted("edit")?.[0]?.[0]).toMatchObject({ id: "hero" });
    expect(wrapper.emitted("replace")?.[0]?.[0]).toMatchObject({
      id: "hero",
    });
  });

  it("falls back to url when there is no thumbnail", () => {
    const wrapper = mountGrid({
      items: [createAsset("hero", { thumbnailUrl: undefined })],
    });
    expect(wrapper.get("img").attributes("src")).toBe(
      "https://cdn.example.com/hero.jpg",
    );
  });

  it("shows the search empty state rather than the generic one", () => {
    const searching = mountGrid({ items: [], searchQuery: "logo" });
    expect(searching.text()).toBe("No files match your search");

    const empty = mountGrid({ items: [], searchQuery: "" });
    expect(empty.text()).toBe("No files found");
  });

  it("formats byte sizes on the card", () => {
    const wrapper = mountGrid({
      items: [
        createAsset("tiny", { size: 512 }),
        createAsset("kilo", { size: 2048 }),
        createAsset("mega", { size: 2.5 * 1024 * 1024 }),
        createAsset("giga", { size: 3 * 1024 * 1024 * 1024 }),
      ],
    });
    expect(wrapper.text()).toContain("512 B");
    expect(wrapper.text()).toContain("2 KB");
    expect(wrapper.text()).toContain("2.5 MB");
    // Sizes past 1 GB read in GB, not as thousands of MB.
    expect(wrapper.text()).toContain("3 GB");
    expect(wrapper.text()).not.toContain("3072");
  });

  it("asks for the next page when the sentinel intersects", async () => {
    const wrapper = mountGrid({ hasMore: true, isLoading: false });
    expect(observers.cbs).toHaveLength(1);

    observers.cbs[0]([{ isIntersecting: false }]);
    expect(wrapper.emitted("loadMore")).toBeUndefined();

    observers.cbs[0]([{ isIntersecting: true }]);
    expect(wrapper.emitted("loadMore")).toHaveLength(1);

    await wrapper.setProps({ isLoading: true, items: [createAsset("hero")] });
    await nextTick();
    observers.cbs[0]([{ isIntersecting: true }]);
    expect(wrapper.emitted("loadMore")).toHaveLength(1);
  });

  it("requests another page when loading ends while the sentinel stays visible", async () => {
    const firstPage = [createAsset("only")];
    const wrapper = mountGrid({
      hasMore: true,
      isLoading: true,
      items: firstPage,
    });

    observers.cbs[0]([{ isIntersecting: true }]);
    expect(wrapper.emitted("loadMore")).toBeUndefined();

    await wrapper.setProps({
      isLoading: false,
      items: [...firstPage, createAsset("two")],
    });
    expect(wrapper.emitted("loadMore")).toEqual([[]]);

    await wrapper.setProps({ isLoading: true, hasMore: true });
    observers.cbs[0]([{ isIntersecting: true }]);
    await wrapper.setProps({ isLoading: false, hasMore: false });
    expect(wrapper.emitted("loadMore")).toHaveLength(1);

    await wrapper.setProps({ isLoading: true, hasMore: true });
    observers.cbs[0]([{ isIntersecting: false }]);
    await wrapper.setProps({
      isLoading: false,
      hasMore: true,
      items: [...firstPage, createAsset("two"), createAsset("three")],
    });
    expect(wrapper.emitted("loadMore")).toHaveLength(1);
  });

  it("makes exactly one request when a page fails and the sentinel stays visible", async () => {
    const items = [createAsset("only")];
    const wrapper = mountGrid({ hasMore: true, isLoading: false, items });

    observers.cbs[0]([{ isIntersecting: true }]);
    expect(wrapper.emitted("loadMore")).toHaveLength(1);

    await wrapper.setProps({ isLoading: true });
    // Rejection clears the loading flag and leaves the cursor and the rows.
    await wrapper.setProps({ isLoading: false, hasMore: true, items });
    await nextTick();
    observers.cbs[0]([{ isIntersecting: true }]);

    expect(wrapper.emitted("loadMore")).toHaveLength(1);
  });

  it("retries a failed page once the sentinel scrolls out and back in", async () => {
    const items = [createAsset("only")];
    const wrapper = mountGrid({ hasMore: true, isLoading: false, items });

    observers.cbs[0]([{ isIntersecting: true }]);
    await wrapper.setProps({ isLoading: true });
    await wrapper.setProps({ isLoading: false, hasMore: true, items });
    await nextTick();
    expect(wrapper.emitted("loadMore")).toHaveLength(1);

    observers.cbs[0]([{ isIntersecting: false }]);
    observers.cbs[0]([{ isIntersecting: true }]);

    expect(wrapper.emitted("loadMore")).toHaveLength(2);
  });

  it("honors a sentinel exit queued after an intersection in one callback", async () => {
    const items = [createAsset("only")];
    const wrapper = mountGrid({ hasMore: true, isLoading: false, items });

    observers.cbs[0]([{ isIntersecting: true }]);
    await wrapper.setProps({ isLoading: true });
    await wrapper.setProps({ isLoading: false, hasMore: true, items });
    expect(wrapper.emitted("loadMore")).toHaveLength(1);

    observers.cbs[0]([{ isIntersecting: true }, { isIntersecting: false }]);
    expect(wrapper.emitted("loadMore")).toHaveLength(1);
    observers.cbs[0]([{ isIntersecting: true }]);
    expect(wrapper.emitted("loadMore")).toHaveLength(2);
  });

  it("loads once when a batched exit is followed by repeated intersections", async () => {
    const items = [createAsset("only")];
    const wrapper = mountGrid({ hasMore: true, isLoading: false, items });

    observers.cbs[0]([{ isIntersecting: true }]);
    await wrapper.setProps({ isLoading: true });
    await wrapper.setProps({ isLoading: false, hasMore: true, items });
    observers.cbs[0]([
      { isIntersecting: true },
      { isIntersecting: false },
      { isIntersecting: true },
      { isIntersecting: true },
    ]);

    expect(wrapper.emitted("loadMore")).toHaveLength(2);
  });

  it("requests another page after an empty successful page while the sentinel stays visible", async () => {
    const first = [createAsset("only")];
    const wrapper = mountGrid({
      hasMore: true,
      isLoading: true,
      items: first,
    });

    observers.cbs[0]([{ isIntersecting: true }]);
    expect(wrapper.emitted("loadMore")).toBeUndefined();

    await wrapper.setProps({
      isLoading: false,
      hasMore: true,
      items: [...first],
    });

    expect(wrapper.emitted("loadMore")).toHaveLength(1);
  });

  it("renders list layout with the created date", () => {
    const wrapper = mountGrid({ layout: "list" });
    expect(wrapper.find(".tpl-media-list-item").exists()).toBe(true);
    expect(wrapper.text()).toContain("Jan");
  });
});
