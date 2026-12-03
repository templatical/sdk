// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import type { MediaAsset } from "@templatical/types";
import { MEDIA_LIMITS_KEY } from "../src/keys";
import type {
  MediaEditSave,
  MediaEditSaveResult,
} from "../src/components/media/MediaEditModal.vue";

const SOURCE_CANVAS = { width: 800, height: 600 } as HTMLCanvasElement;
const FULL_IMAGE = { left: 0, top: 0, width: 800, height: 600 };

const { cropGetResult, canvasToFile, resizeCanvas, CropperStub } = vi.hoisted(
  () => {
    const cropGetResult = vi.fn(() => ({
      canvas: { width: 800, height: 600 } as HTMLCanvasElement | null,
      coordinates: { left: 0, top: 0, width: 800, height: 600 },
    }));
    return {
      cropGetResult,
      canvasToFile: vi.fn(
        async () => new File(["cropped"], "hero.jpg", { type: "image/jpeg" }),
      ),
      resizeCanvas: vi.fn((canvas: HTMLCanvasElement) => canvas),
      CropperStub: {
        name: "Cropper",
        props: ["src", "stencilProps", "defaultSize"],
        emits: ["change", "ready"],
        template: '<div data-testid="cropper" />',
        methods: {
          getResult() {
            return cropGetResult();
          },
        },
      },
    };
  },
);

vi.mock("vue-advanced-cropper", () => ({
  Cropper: CropperStub,
}));

vi.mock("vue-advanced-cropper/dist/style.css", () => ({}));

vi.mock("../src/composables/useImageCrop", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../src/composables/useImageCrop")>();
  return {
    ...actual,
    canvasToFile,
    resizeCanvas,
  };
});

import MediaEditModal from "../src/components/media/MediaEditModal.vue";

function createAsset(overrides: Partial<MediaAsset> = {}): MediaAsset {
  return {
    id: "hero",
    url: "https://cdn.example.com/hero.jpg",
    filename: "hero.jpg",
    mimeType: "image/jpeg",
    size: 2048,
    thumbnailUrl: "https://cdn.example.com/hero-thumb.jpg",
    alt: "Launch hero",
    width: 800,
    height: 600,
    ...overrides,
  };
}

const wrappers: VueWrapper[] = [];

function buttonByText(label: string): HTMLButtonElement {
  const match = Array.from(document.querySelectorAll("button")).find(
    (b) => b.textContent?.trim() === label,
  );
  if (!match) {
    throw new Error(`button "${label}" not found`);
  }
  return match;
}

function mountEdit(
  item: MediaAsset | null,
  extra: {
    visible?: boolean;
    canCrop?: boolean;
    save?: ReturnType<typeof vi.fn<MediaEditSave>>;
  } = {},
): { wrapper: VueWrapper; save: ReturnType<typeof vi.fn<MediaEditSave>> } {
  const save =
    extra.save ??
    vi.fn<MediaEditSave>(async () => "saved" as MediaEditSaveResult);
  const wrapper = mount(MediaEditModal, {
    props: {
      visible: extra.visible ?? true,
      item,
      save,
      canCrop: extra.canCrop ?? true,
    },
    attachTo: document.body,
    global: {
      provide: {
        [MEDIA_LIMITS_KEY]: {},
      },
      stubs: {
        Transition: {
          inheritAttrs: false,
          setup(
            _props: unknown,
            { slots }: { slots: { default?: () => unknown } },
          ) {
            return () => slots.default?.();
          },
        },
      },
    },
  });
  wrappers.push(wrapper);
  return { wrapper, save };
}

function cropper(wrapper: VueWrapper) {
  return wrapper.findComponent({ name: "Cropper" });
}

/**
 * What vue-advanced-cropper does once the image loads: `ready`, then a
 * `change` carrying its default box. The stub must replay it, or a test of
 * "Save without touching the crop" passes without exercising the load event
 * at all, which is how #834 shipped.
 */
async function loadImage(
  wrapper: VueWrapper,
  box: typeof FULL_IMAGE = FULL_IMAGE,
): Promise<void> {
  cropper(wrapper).vm.$emit("ready");
  cropper(wrapper).vm.$emit("change", { coordinates: box });
  await nextTick();
}

async function moveCrop(
  wrapper: VueWrapper,
  box: typeof FULL_IMAGE,
): Promise<void> {
  cropper(wrapper).vm.$emit("change", { coordinates: box });
  await nextTick();
}

async function typeMaxWidth(value: string): Promise<void> {
  const widthInput = document.querySelectorAll<HTMLInputElement>(
    'input[type="number"]',
  )[0];
  widthInput.value = value;
  widthInput.dispatchEvent(new Event("input", { bubbles: true }));
  await nextTick();
}

function errorText(): string | null {
  return (
    document.querySelector("#tpl-media-edit-error")?.textContent?.trim() ?? null
  );
}

afterEach(() => {
  while (wrappers.length) {
    wrappers.pop()?.unmount();
  }
  document.body.innerHTML = "";
  cropGetResult.mockReset();
  cropGetResult.mockImplementation(() => ({
    canvas: { width: 800, height: 600 },
    coordinates: { left: 0, top: 0, width: 800, height: 600 },
  }));
  canvasToFile.mockClear();
  canvasToFile.mockImplementation(
    async () => new File(["cropped"], "hero.jpg", { type: "image/jpeg" }),
  );
  resizeCanvas.mockClear();
  resizeCanvas.mockImplementation((canvas: HTMLCanvasElement) => canvas);
});

describe("MediaEditModal seeds from the item it mounts with", () => {
  it("fills filename and alt when chrome mounts it already visible", async () => {
    // Chrome does `v-if="editingItem"` + `:visible="true"`, so this watch
    // must run on mount. Without `{ immediate: true }` the fields stay empty
    // and Save no-ops because the filename is blank.
    mountEdit(createAsset());
    await nextTick();

    const filename = document.querySelector<HTMLInputElement>(
      "#tpl-media-filename",
    );
    const alt = document.querySelector<HTMLInputElement>("#tpl-media-alt");
    expect(filename?.value).toBe("hero.jpg");
    expect(alt?.value).toBe("Launch hero");
  });
});

describe("MediaEditModal crop surface", () => {
  it("shows the cropper for jpeg, png and webp", async () => {
    for (const mimeType of ["image/jpeg", "image/png", "image/webp"]) {
      mountEdit(createAsset({ mimeType }));
      await nextTick();
      expect(
        document.querySelector('[data-testid="cropper"]'),
        mimeType,
      ).not.toBeNull();
      wrappers.pop()?.unmount();
      document.body.innerHTML = "";
    }
  });

  it("hides the cropper for a GIF, whose canvas export would drop the animation", async () => {
    mountEdit(
      createAsset({
        filename: "spinner.gif",
        mimeType: "image/gif",
        url: "https://cdn.example.com/spinner.gif",
      }),
    );
    await nextTick();
    expect(document.querySelector('[data-testid="cropper"]')).toBeNull();
    expect(document.querySelector('input[type="number"]')).toBeNull();
    expect(document.querySelector("#tpl-media-alt")).not.toBeNull();
  });

  it("hides the cropper for svg and pdf", async () => {
    mountEdit(
      createAsset({
        id: "mark",
        filename: "mark.svg",
        mimeType: "image/svg+xml",
        url: "https://cdn.example.com/mark.svg",
      }),
    );
    await nextTick();
    expect(document.querySelector('[data-testid="cropper"]')).toBeNull();
    expect(document.querySelector("#tpl-media-alt")).not.toBeNull();

    wrappers.pop()?.unmount();
    document.body.innerHTML = "";

    mountEdit(
      createAsset({
        id: "doc",
        filename: "brief.pdf",
        mimeType: "application/pdf",
        url: "https://cdn.example.com/brief.pdf",
      }),
    );
    await nextTick();
    expect(document.querySelector('[data-testid="cropper"]')).toBeNull();
    expect(document.querySelector("#tpl-media-alt")).toBeNull();
  });

  it("hides the cropper when the provider cannot replace the file", async () => {
    mountEdit(createAsset(), { canCrop: false });
    await nextTick();
    expect(document.querySelector('[data-testid="cropper"]')).toBeNull();
    expect(document.querySelector("#tpl-media-alt")).not.toBeNull();
  });

  it("starts the crop box on the whole image", async () => {
    const { wrapper } = mountEdit(createAsset());
    await nextTick();

    const defaultSize = cropper(wrapper).props("defaultSize") as (args: {
      imageSize: { width: number; height: number };
    }) => { width: number; height: number };
    expect(defaultSize({ imageSize: { width: 1600, height: 900 } })).toEqual({
      width: 1600,
      height: 900,
    });
  });

  it("uses the item's own ratio for Original", async () => {
    const { wrapper } = mountEdit(createAsset({ width: 1600, height: 900 }));
    await nextTick();

    buttonByText("Original").click();
    await nextTick();

    expect(cropper(wrapper).props("stencilProps")).toEqual({
      aspectRatio: 1600 / 900,
    });
  });
});

describe("MediaEditModal sends a file only for a real edit (#834)", () => {
  it("does not replace the image when only the alt text changed", async () => {
    const { wrapper, save } = mountEdit(createAsset());
    await nextTick();
    const defaultBox = { left: 80, top: 60, width: 640, height: 480 };
    await loadImage(wrapper, defaultBox);
    cropGetResult.mockImplementation(() => ({
      canvas: SOURCE_CANVAS,
      coordinates: defaultBox,
    }));

    const alt = document.querySelector<HTMLInputElement>("#tpl-media-alt")!;
    alt.value = "Launch hero, updated";
    alt.dispatchEvent(new Event("input", { bubbles: true }));
    await nextTick();

    buttonByText("Save").click();
    await flushPromises();

    expect(cropGetResult).toHaveBeenCalledTimes(1);
    expect(canvasToFile).not.toHaveBeenCalled();
    expect(save).toHaveBeenCalledWith(
      "hero",
      "hero.jpg",
      "Launch hero, updated",
      undefined,
    );
    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  it("saves metadata before the cropper is ready", async () => {
    cropGetResult.mockImplementationOnce(() => {
      throw new Error("image not ready");
    });
    const { save } = mountEdit(createAsset());
    await nextTick();

    buttonByText("Save").click();
    await flushPromises();

    expect(save.mock.calls[0]).toEqual([
      "hero",
      "hero.jpg",
      "Launch hero",
      undefined,
    ]);
    expect(cropGetResult).not.toHaveBeenCalled();
  });

  it("treats a later change with the load-time box as no crop", async () => {
    const { wrapper, save } = mountEdit(createAsset());
    await nextTick();
    await loadImage(wrapper);
    // A window resize makes the cropper re-emit the same box.
    await moveCrop(wrapper, { ...FULL_IMAGE });

    buttonByText("Save").click();
    await flushPromises();

    expect(canvasToFile).not.toHaveBeenCalled();
    expect(save.mock.calls[0][3]).toBeUndefined();
  });

  it("treats a box dragged back to where it started as no crop", async () => {
    const { wrapper, save } = mountEdit(createAsset());
    await nextTick();
    await loadImage(wrapper);
    await moveCrop(wrapper, { left: 100, top: 100, width: 400, height: 300 });
    await moveCrop(wrapper, { left: 0.2, top: 0, width: 799.6, height: 600 });

    buttonByText("Save").click();
    await flushPromises();

    expect(canvasToFile).not.toHaveBeenCalled();
    expect(save.mock.calls[0][3]).toBeUndefined();
  });

  it("exports a cropped file after the user changes the crop", async () => {
    const { wrapper, save } = mountEdit(createAsset());
    await nextTick();
    await loadImage(wrapper);
    const box = { left: 200, top: 150, width: 400, height: 300 };
    await moveCrop(wrapper, box);
    cropGetResult.mockImplementation(() => ({
      canvas: SOURCE_CANVAS,
      coordinates: box,
    }));

    expect(document.body.textContent).toContain("400 x 300 px");

    buttonByText("Save").click();
    await flushPromises();

    expect(resizeCanvas).toHaveBeenCalledWith(
      SOURCE_CANVAS,
      undefined,
      undefined,
    );
    expect(canvasToFile).toHaveBeenCalledTimes(1);
    const [id, filename, alt, cropData] = save.mock.calls[0];
    expect([id, filename, alt]).toEqual(["hero", "hero.jpg", "Launch hero"]);
    expect(cropData?.file.name).toBe("hero.jpg");
    expect(cropData?.file.type).toBe("image/jpeg");
  });

  it("exports a scaled file when only a max width was entered", async () => {
    const scaled = { width: 400, height: 300 } as HTMLCanvasElement;
    resizeCanvas.mockImplementation(() => scaled);
    const { wrapper, save } = mountEdit(createAsset());
    await nextTick();
    await loadImage(wrapper);
    await typeMaxWidth("400");

    expect(document.body.textContent).toContain("400 x 300 px");

    buttonByText("Save").click();
    await flushPromises();

    expect(resizeCanvas).toHaveBeenCalledWith(SOURCE_CANVAS, 400, undefined);
    expect(canvasToFile).toHaveBeenCalledWith(
      scaled,
      "hero.jpg",
      expect.objectContaining({ mimeType: "image/jpeg" }),
    );
    expect(save.mock.calls[0][3]?.file.name).toBe("hero.jpg");
  });

  it("ignores a change without coordinates instead of taking it as the baseline", async () => {
    const { wrapper, save } = mountEdit(createAsset());
    await nextTick();
    cropper(wrapper).vm.$emit("ready");
    cropper(wrapper).vm.$emit("change", {});
    await nextTick();
    expect(document.body.textContent).not.toContain("Output Size");

    // The first box with coordinates is still the baseline, so it is no crop.
    await moveCrop(wrapper, FULL_IMAGE);
    expect(document.body.textContent).toContain("800 x 600 px");

    buttonByText("Save").click();
    await flushPromises();
    expect(canvasToFile).not.toHaveBeenCalled();
    expect(save.mock.calls[0][3]).toBeUndefined();
  });

  it("exports a scaled file when only a max height was entered", async () => {
    const scaled = { width: 400, height: 300 } as HTMLCanvasElement;
    resizeCanvas.mockImplementation(() => scaled);
    const { wrapper, save } = mountEdit(createAsset());
    await nextTick();
    await loadImage(wrapper);

    const heightInput = document.querySelectorAll<HTMLInputElement>(
      'input[type="number"]',
    )[1];
    heightInput.value = "300";
    heightInput.dispatchEvent(new Event("input", { bubbles: true }));
    await nextTick();
    expect(document.body.textContent).toContain("400 x 300 px");

    buttonByText("Save").click();
    await flushPromises();

    expect(resizeCanvas).toHaveBeenCalledWith(SOURCE_CANVAS, undefined, 300);
    expect(save.mock.calls[0][3]?.file.name).toBe("hero.jpg");
  });

  it("treats a cleared or non-numeric max as no resize", async () => {
    const { wrapper, save } = mountEdit(createAsset());
    await nextTick();
    await loadImage(wrapper);
    await typeMaxWidth("400");
    await typeMaxWidth("");

    const heightInput = document.querySelectorAll<HTMLInputElement>(
      'input[type="number"]',
    )[1];
    heightInput.value = "abc";
    heightInput.dispatchEvent(new Event("input", { bubbles: true }));
    await nextTick();

    buttonByText("Save").click();
    await flushPromises();

    expect(resizeCanvas).not.toHaveBeenCalled();
    expect(save.mock.calls[0][3]).toBeUndefined();
  });

  it("sends no file when the max width is larger than the image", async () => {
    const { wrapper, save } = mountEdit(createAsset());
    await nextTick();
    await loadImage(wrapper);
    await typeMaxWidth("2000");

    buttonByText("Save").click();
    await flushPromises();

    expect(resizeCanvas).toHaveBeenCalledWith(SOURCE_CANVAS, 2000, undefined);
    expect(canvasToFile).not.toHaveBeenCalled();
    expect(save.mock.calls[0][3]).toBeUndefined();
  });
});

describe("MediaEditModal failures stay visible", () => {
  it("shows an error and keeps the dialog open when the export throws", async () => {
    cropGetResult.mockImplementationOnce(() => {
      throw new Error("tainted canvas");
    });
    const { wrapper, save } = mountEdit(createAsset());
    await nextTick();
    await loadImage(wrapper);
    await moveCrop(wrapper, { left: 0, top: 0, width: 100, height: 100 });

    buttonByText("Save").click();
    await flushPromises();

    expect(save).not.toHaveBeenCalled();
    expect(wrapper.emitted("close")).toBeUndefined();
    expect(errorText()).toBe("Couldn't process the edited image. Try again.");
    expect(
      document.querySelector("#tpl-media-edit-error")?.getAttribute("role"),
    ).toBe("alert");
    expect(buttonByText("Save").disabled).toBe(false);
  });

  it("shows an error when the cropper has no canvas to export", async () => {
    cropGetResult.mockImplementationOnce(() => ({
      canvas: null,
      coordinates: { left: 0, top: 0, width: 100, height: 100 },
    }));
    const { wrapper, save } = mountEdit(createAsset());
    await nextTick();
    await loadImage(wrapper);
    await moveCrop(wrapper, { left: 0, top: 0, width: 100, height: 100 });

    buttonByText("Save").click();
    await flushPromises();

    expect(save).not.toHaveBeenCalled();
    expect(errorText()).toBe("Couldn't process the edited image. Try again.");
  });

  it("stays open with an error when the save fails, and clears it on retry", async () => {
    const save = vi
      .fn<MediaEditSave>()
      .mockResolvedValueOnce("failed")
      .mockResolvedValueOnce("saved");
    const { wrapper } = mountEdit(createAsset(), { save });
    await nextTick();

    buttonByText("Save").click();
    await flushPromises();

    expect(wrapper.emitted("close")).toBeUndefined();
    expect(errorText()).toBe("Couldn't save your changes. Try again.");
    expect(buttonByText("Save").disabled).toBe(false);

    buttonByText("Save").click();
    await flushPromises();

    expect(save).toHaveBeenCalledTimes(2);
    expect(errorText()).toBeNull();
    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  it("shows the save error when save rejects, then Save works and Cancel closes", async () => {
    const save = vi
      .fn<MediaEditSave>()
      .mockRejectedValueOnce(new Error("provider failed"))
      .mockResolvedValueOnce("failed");
    const { wrapper } = mountEdit(createAsset(), { save });
    await nextTick();

    buttonByText("Save").click();
    await flushPromises();

    expect(wrapper.emitted("close")).toBeUndefined();
    expect(errorText()).toBe("Couldn't save your changes. Try again.");
    expect(buttonByText("Save").disabled).toBe(false);
    expect(buttonByText("Cancel").disabled).toBe(false);

    buttonByText("Save").click();
    await flushPromises();

    expect(save).toHaveBeenCalledTimes(2);
    expect(wrapper.emitted("close")).toBeUndefined();
    expect(buttonByText("Save").disabled).toBe(false);

    buttonByText("Cancel").click();
    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  it("does not send the cropped file again after it was already replaced", async () => {
    const save = vi
      .fn<MediaEditSave>()
      .mockResolvedValueOnce("replaced")
      .mockResolvedValueOnce("saved");
    const { wrapper } = mountEdit(createAsset(), { save });
    await nextTick();
    await loadImage(wrapper);
    await moveCrop(wrapper, { left: 200, top: 150, width: 400, height: 300 });
    cropGetResult.mockImplementation(() => ({
      canvas: SOURCE_CANVAS,
      coordinates: { left: 200, top: 150, width: 400, height: 300 },
    }));
    await typeMaxWidth("300");

    buttonByText("Save").click();
    await flushPromises();
    expect(save.mock.calls[0][3]?.file.name).toBe("hero.jpg");
    expect(errorText()).toBe("Couldn't save your changes. Try again.");

    buttonByText("Save").click();
    await flushPromises();

    expect(save.mock.calls[1][3]).toBeUndefined();
    expect(canvasToFile).toHaveBeenCalledTimes(1);
    expect(
      document.querySelectorAll<HTMLInputElement>('input[type="number"]')[0]
        ?.value,
    ).toBe("");
    cropGetResult.mockReset();
  });

  it("retries the cropped file when replacement failed", async () => {
    const box = { left: 200, top: 150, width: 400, height: 300 };
    const save = vi
      .fn<MediaEditSave>()
      .mockResolvedValueOnce("failed")
      .mockResolvedValueOnce("saved");
    const { wrapper } = mountEdit(createAsset(), { save });
    await nextTick();
    await loadImage(wrapper);
    await moveCrop(wrapper, box);
    cropGetResult.mockImplementation(() => ({
      canvas: SOURCE_CANVAS,
      coordinates: box,
    }));

    buttonByText("Save").click();
    await flushPromises();
    buttonByText("Save").click();
    await flushPromises();

    expect(save.mock.calls[0][3]?.file).toBeInstanceOf(File);
    expect(save.mock.calls[1][3]?.file).toBeInstanceOf(File);
    expect(canvasToFile).toHaveBeenCalledTimes(2);
  });

  it("uses the last visible crop when the export result omits coordinates", async () => {
    const box = { left: 20, top: 30, width: 250, height: 180 };
    const save = vi
      .fn<MediaEditSave>()
      .mockResolvedValueOnce("replaced")
      .mockResolvedValueOnce("saved");
    const { wrapper } = mountEdit(createAsset(), { save });
    await nextTick();
    await loadImage(wrapper);
    await moveCrop(wrapper, box);
    cropGetResult.mockImplementation(() => ({
      canvas: SOURCE_CANVAS,
      coordinates: null as never,
    }));

    buttonByText("Save").click();
    await flushPromises();
    expect(save.mock.calls[0][3]?.file.name).toBe("hero.jpg");
    expect(errorText()).toBe("Couldn't save your changes. Try again.");

    buttonByText("Save").click();
    await flushPromises();
    expect(save.mock.calls[1]).toEqual([
      "hero",
      "hero.jpg",
      "Launch hero",
      undefined,
    ]);
    expect(canvasToFile).toHaveBeenCalledTimes(1);
    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  it("exports with a fallback source name when an unnamed image is renamed", async () => {
    const { wrapper, save } = mountEdit(createAsset({ filename: undefined }));
    await nextTick();
    await loadImage(wrapper);
    const box = { left: 20, top: 30, width: 250, height: 180 };
    await moveCrop(wrapper, box);
    cropGetResult.mockImplementation(() => ({
      canvas: SOURCE_CANVAS,
      coordinates: box,
    }));
    const filename = document.querySelector<HTMLInputElement>(
      "#tpl-media-filename",
    )!;
    filename.value = "renamed.jpg";
    filename.dispatchEvent(new Event("input", { bubbles: true }));
    await nextTick();

    buttonByText("Save").click();
    await flushPromises();

    expect(canvasToFile).toHaveBeenCalledWith(
      SOURCE_CANVAS,
      "image",
      expect.objectContaining({ mimeType: "image/jpeg" }),
    );
    expect(save.mock.calls[0][1]).toBe("renamed.jpg");
    expect(save.mock.calls[0][3]?.file).toBeInstanceOf(File);
  });

  it.each([
    ["without a size limit", ""],
    ["with a size limit", "300"],
  ])(
    "sends only metadata when a crop moved during the save is put back (%s)",
    async (_label, limit) => {
      const cropA = { left: 10, top: 20, width: 100, height: 80 };
      const cropB = { left: 40, top: 50, width: 140, height: 90 };
      resizeCanvas.mockImplementation((canvas) => canvas);
      let finish!: (result: MediaEditSaveResult) => void;
      const save = vi.fn<MediaEditSave>(
        () =>
          new Promise<MediaEditSaveResult>((resolve) => {
            finish = resolve;
          }),
      );
      const { wrapper } = mountEdit(createAsset(), { save });
      await nextTick();
      await loadImage(wrapper);
      await moveCrop(wrapper, cropA);
      if (limit) await typeMaxWidth(limit);
      cropGetResult.mockImplementation(() => ({
        canvas: SOURCE_CANVAS,
        coordinates: cropA,
      }));

      buttonByText("Save").click();
      await nextTick();
      expect(save.mock.calls[0][3]?.file).toBeInstanceOf(File);

      await moveCrop(wrapper, cropB);
      finish("replaced");
      await flushPromises();
      await moveCrop(wrapper, cropA);

      save.mockImplementationOnce(async () => "saved");
      buttonByText("Save").click();
      await flushPromises();
      expect(save.mock.calls[1][3]).toBeUndefined();
      expect(canvasToFile).toHaveBeenCalledTimes(1);
    },
  );

  it("settles a replace that lands after the dialog was reopened with no crop box", async () => {
    const cropA = { left: 10, top: 20, width: 100, height: 80 };
    resizeCanvas.mockImplementation((canvas) => canvas);
    let finish!: (result: MediaEditSaveResult) => void;
    const save = vi.fn<MediaEditSave>(
      () =>
        new Promise<MediaEditSaveResult>((resolve) => {
          finish = resolve;
        }),
    );
    const { wrapper } = mountEdit(createAsset(), { save });
    await nextTick();
    await loadImage(wrapper);
    await moveCrop(wrapper, cropA);
    cropGetResult.mockImplementation(() => ({
      canvas: SOURCE_CANVAS,
      coordinates: cropA,
    }));

    buttonByText("Save").click();
    await nextTick();
    await wrapper.setProps({ visible: false });
    await wrapper.setProps({ visible: true });
    cropGetResult.mockImplementation(() => ({
      canvas: SOURCE_CANVAS,
      coordinates: null as never,
    }));
    finish("replaced");
    await flushPromises();

    save.mockImplementationOnce(async () => "saved");
    buttonByText("Save").click();
    await flushPromises();
    expect(save.mock.calls[1][3]).toBeUndefined();
    expect(canvasToFile).toHaveBeenCalledTimes(1);
  });

  it("keeps a reopened cropper untouched when an older replace lands after it loads", async () => {
    const cropA = { left: 10, top: 20, width: 100, height: 80 };
    resizeCanvas.mockImplementation((canvas) => canvas);
    let finish!: (result: MediaEditSaveResult) => void;
    const save = vi.fn<MediaEditSave>(
      () =>
        new Promise<MediaEditSaveResult>((resolve) => {
          finish = resolve;
        }),
    );
    const { wrapper } = mountEdit(createAsset(), { save });
    await nextTick();
    await loadImage(wrapper);
    await moveCrop(wrapper, cropA);
    cropGetResult.mockImplementation(() => ({
      canvas: SOURCE_CANVAS,
      coordinates: cropA,
    }));

    buttonByText("Save").click();
    await nextTick();
    await wrapper.setProps({ visible: false });
    await wrapper.setProps({ visible: true });
    cropGetResult.mockImplementation(() => ({
      canvas: SOURCE_CANVAS,
      coordinates: FULL_IMAGE,
    }));
    await loadImage(wrapper);
    finish("replaced");
    await flushPromises();

    save.mockImplementationOnce(async () => "saved");
    buttonByText("Save").click();
    await flushPromises();
    expect(save.mock.calls[1][3]).toBeUndefined();
    expect(canvasToFile).toHaveBeenCalledTimes(1);
  });

  it("keeps the max width when the crop moved before its change event arrived", async () => {
    const cropA = { left: 10, top: 20, width: 100, height: 80 };
    const cropB = { left: 40, top: 50, width: 600, height: 400 };
    const canvasA = { width: 100, height: 80 } as HTMLCanvasElement;
    const canvasB = { width: 600, height: 400 } as HTMLCanvasElement;
    resizeCanvas.mockImplementation((canvas) => canvas);
    let finish!: (result: MediaEditSaveResult) => void;
    const save = vi.fn<MediaEditSave>(
      () =>
        new Promise<MediaEditSaveResult>((resolve) => {
          finish = resolve;
        }),
    );
    const { wrapper } = mountEdit(createAsset(), { save });
    await nextTick();
    await loadImage(wrapper);
    await moveCrop(wrapper, cropA);
    await typeMaxWidth("300");
    cropGetResult.mockImplementation(() => ({
      canvas: canvasA,
      coordinates: cropA,
    }));

    buttonByText("Save").click();
    await nextTick();

    // The box moved, but the debounced change event hasn't fired yet.
    cropGetResult.mockImplementation(() => ({
      canvas: canvasB,
      coordinates: cropB,
    }));
    finish("replaced");
    await flushPromises();

    save.mockImplementationOnce(async () => "saved");
    buttonByText("Save").click();
    await flushPromises();
    expect(resizeCanvas).toHaveBeenLastCalledWith(canvasB, 300, undefined);
  });

  it("keeps the submitted max width for a crop changed while saving", async () => {
    const cropA = { left: 10, top: 20, width: 100, height: 80 };
    const cropB = { left: 40, top: 50, width: 600, height: 400 };
    const canvasA = { width: 100, height: 80 } as HTMLCanvasElement;
    const canvasB = { width: 600, height: 400 } as HTMLCanvasElement;
    resizeCanvas.mockImplementation((canvas) => canvas);
    let finish!: (result: MediaEditSaveResult) => void;
    const save = vi.fn<MediaEditSave>(
      () =>
        new Promise<MediaEditSaveResult>((resolve) => {
          finish = resolve;
        }),
    );
    const { wrapper } = mountEdit(createAsset(), { save });
    await nextTick();
    await loadImage(wrapper);
    await moveCrop(wrapper, cropA);
    await typeMaxWidth("300");
    cropGetResult.mockImplementation(() => ({
      canvas: canvasA,
      coordinates: cropA,
    }));

    buttonByText("Save").click();
    await nextTick();
    expect(resizeCanvas).toHaveBeenLastCalledWith(canvasA, 300, undefined);

    cropGetResult.mockImplementation(() => ({
      canvas: canvasB,
      coordinates: cropB,
    }));
    await moveCrop(wrapper, cropB);
    finish("replaced");
    await flushPromises();

    save.mockImplementationOnce(async () => "saved");
    buttonByText("Save").click();
    await flushPromises();

    expect(resizeCanvas).toHaveBeenLastCalledWith(canvasB, 300, undefined);
    expect(save.mock.calls[1][3]?.file).toBeInstanceOf(File);
  });

  it("keeps a crop made while saving after the submitted crop was replaced", async () => {
    const cropA = { left: 10, top: 20, width: 100, height: 80 };
    const cropB = { left: 40, top: 50, width: 140, height: 90 };
    const canvasA = { width: 100, height: 80 } as HTMLCanvasElement;
    const canvasB = { width: 140, height: 90 } as HTMLCanvasElement;
    const fileA = new File(["crop-a"], "crop-a.jpg", { type: "image/jpeg" });
    const fileB = new File(["crop-b"], "crop-b.jpg", { type: "image/jpeg" });
    canvasToFile.mockImplementation(async (canvas: HTMLCanvasElement) =>
      canvas === canvasB ? fileB : fileA,
    );
    let finish!: (result: MediaEditSaveResult) => void;
    const save = vi.fn<MediaEditSave>(
      () =>
        new Promise<MediaEditSaveResult>((resolve) => {
          finish = resolve;
        }),
    );
    const { wrapper } = mountEdit(createAsset(), { save });
    await nextTick();
    await loadImage(wrapper);
    await moveCrop(wrapper, cropA);
    cropGetResult.mockImplementation(() => ({
      canvas: canvasA,
      coordinates: cropA,
    }));

    buttonByText("Save").click();
    await nextTick();
    expect(save.mock.calls[0][3]?.file).toBe(fileA);

    cropGetResult.mockImplementation(() => ({
      canvas: canvasB,
      coordinates: cropB,
    }));
    await moveCrop(wrapper, cropB);
    finish("replaced");
    await flushPromises();

    expect(errorText()).toBe("Couldn't save your changes. Try again.");

    save.mockImplementationOnce(async () => "saved");
    buttonByText("Save").click();
    await flushPromises();

    expect(canvasToFile).toHaveBeenNthCalledWith(
      2,
      canvasB,
      "hero.jpg",
      expect.objectContaining({ mimeType: "image/jpeg", quality: 0.92 }),
    );
    expect(save.mock.calls[1][3]?.file).toBe(fileB);
    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  it("exports a crop moved inside the change debounce before saving", async () => {
    const movedBox = { left: 40, top: 50, width: 140, height: 90 };
    const { wrapper, save } = mountEdit(createAsset());
    await nextTick();
    await loadImage(wrapper);
    cropGetResult.mockImplementation(() => ({
      canvas: SOURCE_CANVAS,
      coordinates: movedBox,
    }));

    buttonByText("Save").click();
    await flushPromises();

    expect(save.mock.calls[0][3]?.file).toBeInstanceOf(File);
    expect(canvasToFile).toHaveBeenCalledTimes(1);
  });

  it("reexports a crop moved during saving before its change event arrives", async () => {
    const cropA = { left: 10, top: 20, width: 100, height: 80 };
    const cropB = { left: 40, top: 50, width: 140, height: 90 };
    const canvasA = { width: 100, height: 80 } as HTMLCanvasElement;
    const canvasB = { width: 140, height: 90 } as HTMLCanvasElement;
    const fileA = new File(["crop-a"], "crop-a.jpg");
    const fileB = new File(["crop-b"], "crop-b.jpg");
    canvasToFile.mockImplementation(async (canvas: HTMLCanvasElement) =>
      canvas === canvasB ? fileB : fileA,
    );
    let finish!: (result: MediaEditSaveResult) => void;
    const save = vi.fn<MediaEditSave>(
      () =>
        new Promise<MediaEditSaveResult>((resolve) => {
          finish = resolve;
        }),
    );
    const { wrapper } = mountEdit(createAsset(), { save });
    await nextTick();
    await loadImage(wrapper);
    await moveCrop(wrapper, cropA);
    cropGetResult.mockImplementation(() => ({
      canvas: canvasA,
      coordinates: cropA,
    }));

    buttonByText("Save").click();
    await nextTick();
    expect(save.mock.calls[0][3]?.file).toBe(fileA);

    cropGetResult.mockImplementation(() => ({
      canvas: canvasB,
      coordinates: cropB,
    }));
    finish("replaced");
    await flushPromises();
    save.mockImplementationOnce(async () => "saved");
    buttonByText("Save").click();
    await flushPromises();

    expect(save.mock.calls[1][3]?.file).toBe(fileB);
    expect(canvasToFile).toHaveBeenCalledTimes(2);
    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  it("keeps a max width entered while saving after the submitted resize was replaced", async () => {
    const scaled = { width: 300, height: 225 } as HTMLCanvasElement;
    resizeCanvas.mockImplementation(() => scaled);
    let finish!: (result: MediaEditSaveResult) => void;
    const save = vi.fn<MediaEditSave>(
      () =>
        new Promise<MediaEditSaveResult>((resolve) => {
          finish = resolve;
        }),
    );
    const { wrapper } = mountEdit(createAsset(), { save });
    await nextTick();
    await loadImage(wrapper);
    await typeMaxWidth("300");

    buttonByText("Save").click();
    await nextTick();
    expect(resizeCanvas).toHaveBeenCalledWith(SOURCE_CANVAS, 300, undefined);
    expect(save.mock.calls[0][3]?.file).toBeInstanceOf(File);

    await typeMaxWidth("500");
    finish("replaced");
    await flushPromises();

    expect(
      document.querySelectorAll<HTMLInputElement>('input[type="number"]')[0]
        ?.value,
    ).toBe("500");

    save.mockImplementationOnce(async () => "saved");
    buttonByText("Save").click();
    await flushPromises();

    expect(resizeCanvas).toHaveBeenLastCalledWith(
      SOURCE_CANVAS,
      500,
      undefined,
    );
    expect(save.mock.calls[1][3]?.file).toBeInstanceOf(File);
    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  it("re-exports at full size when a submitted max width is cleared while saving", async () => {
    const scaled = { width: 300, height: 225 } as HTMLCanvasElement;
    resizeCanvas.mockImplementation((canvas, width) =>
      width === undefined ? canvas : scaled,
    );
    let finish!: (result: MediaEditSaveResult) => void;
    const save = vi.fn<MediaEditSave>(
      () =>
        new Promise<MediaEditSaveResult>((resolve) => {
          finish = resolve;
        }),
    );
    const { wrapper } = mountEdit(createAsset(), { save });
    await nextTick();
    await loadImage(wrapper);
    await typeMaxWidth("300");

    buttonByText("Save").click();
    await nextTick();
    expect(save.mock.calls[0][3]?.file).toBeInstanceOf(File);

    await typeMaxWidth("");
    finish("replaced");
    await flushPromises();

    save.mockImplementationOnce(async () => "saved");
    buttonByText("Save").click();
    await flushPromises();

    expect(resizeCanvas).toHaveBeenLastCalledWith(
      SOURCE_CANVAS,
      undefined,
      undefined,
    );
    expect(canvasToFile).toHaveBeenCalledTimes(2);
    expect(canvasToFile).toHaveBeenLastCalledWith(
      SOURCE_CANVAS,
      "hero.jpg",
      expect.objectContaining({ mimeType: "image/jpeg" }),
    );
    expect(save.mock.calls[1][3]?.file).toBeInstanceOf(File);
    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  it("clears a submitted resize after the dialog is reopened during a pending save", async () => {
    const scaled = { width: 300, height: 225 } as HTMLCanvasElement;
    resizeCanvas.mockImplementation(() => scaled);
    let finish!: (result: MediaEditSaveResult) => void;
    const save = vi.fn<MediaEditSave>(
      () =>
        new Promise<MediaEditSaveResult>((resolve) => {
          finish = resolve;
        }),
    );
    const { wrapper } = mountEdit(createAsset(), { save });
    await nextTick();
    await loadImage(wrapper);
    await typeMaxWidth("300");

    buttonByText("Save").click();
    await nextTick();
    expect(save.mock.calls[0][3]?.file).toBeInstanceOf(File);

    await wrapper.setProps({ visible: false });
    await wrapper.setProps({ visible: true });
    await typeMaxWidth("300");
    finish("replaced");
    await flushPromises();

    expect(
      document.querySelectorAll<HTMLInputElement>('input[type="number"]')[0]
        ?.value,
    ).toBe("");
    save.mockImplementationOnce(async () => "saved");
    buttonByText("Save").click();
    await flushPromises();
    expect(save.mock.calls[1][3]).toBeUndefined();
    expect(canvasToFile).toHaveBeenCalledTimes(1);
  });

  it("ignores Cancel, Escape and the backdrop while a save is in flight", async () => {
    let finish!: (result: MediaEditSaveResult) => void;
    const save = vi.fn<MediaEditSave>(
      () =>
        new Promise<MediaEditSaveResult>((resolve) => {
          finish = resolve;
        }),
    );
    const { wrapper } = mountEdit(createAsset(), { save });
    await nextTick();

    buttonByText("Save").click();
    await nextTick();

    const overlay = document.querySelector('[role="dialog"]')!.parentElement!;
    expect(buttonByText("Cancel").disabled).toBe(true);
    overlay.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    overlay.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await nextTick();
    expect(wrapper.emitted("close")).toBeUndefined();

    finish("saved");
    await flushPromises();
    expect(wrapper.emitted("close")).toHaveLength(1);
  });
});

describe("MediaEditModal fields", () => {
  it("omits alt for a non-image and refuses a blank filename", async () => {
    const { save } = mountEdit(
      createAsset({
        id: "doc",
        filename: "brief.pdf",
        mimeType: "application/pdf",
        url: "https://cdn.example.com/brief.pdf",
      }),
    );
    await nextTick();

    const filename = document.querySelector<HTMLInputElement>(
      "#tpl-media-filename",
    )!;
    filename.value = "   ";
    filename.dispatchEvent(new Event("input", { bubbles: true }));
    await nextTick();

    buttonByText("Save").click();
    await flushPromises();
    expect(save).not.toHaveBeenCalled();

    filename.value = "brief-final.pdf";
    filename.dispatchEvent(new Event("input", { bubbles: true }));
    await nextTick();
    buttonByText("Save").click();
    await flushPromises();

    expect(save.mock.calls).toEqual([
      ["doc", "brief-final.pdf", undefined, undefined],
    ]);
  });
});

describe("MediaEditModal keyboard and overlay", () => {
  it("saves on Enter and closes on Escape", async () => {
    const save = vi.fn<MediaEditSave>(async () => "failed");
    const { wrapper } = mountEdit(createAsset(), { save });
    await nextTick();

    const overlay = document.querySelector('[role="dialog"]')!.parentElement!;
    overlay.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
    );
    await flushPromises();
    expect(save).toHaveBeenCalledTimes(1);
    expect(wrapper.emitted("close")).toBeUndefined();

    overlay.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    await flushPromises();
    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  it("saves on Enter in the filename and alt fields", async () => {
    const save = vi.fn<MediaEditSave>(async () => "failed");
    mountEdit(createAsset(), { save });
    await nextTick();

    for (const id of ["#tpl-media-filename", "#tpl-media-alt"]) {
      const event = new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        cancelable: true,
      });
      document.querySelector(id)!.dispatchEvent(event);
      expect(event.defaultPrevented, id).toBe(true);
      await flushPromises();
    }
    expect(save.mock.calls).toEqual([
      ["hero", "hero.jpg", "Launch hero", undefined],
      ["hero", "hero.jpg", "Launch hero", undefined],
    ]);
  });

  it("does not steal Enter from Cancel or an aspect-ratio button", async () => {
    const save = vi.fn<MediaEditSave>(async () => "saved");
    const { wrapper } = mountEdit(createAsset(), { save });
    await nextTick();

    for (const label of ["Cancel", "1:1"]) {
      const event = new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        cancelable: true,
      });
      buttonByText(label).dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
    }
    await flushPromises();
    expect(save).not.toHaveBeenCalled();
    expect(wrapper.emitted("close")).toBeUndefined();

    buttonByText("1:1").click();
    await nextTick();
    expect(cropper(wrapper).props("stencilProps")).toEqual({
      aspectRatio: 1,
    });

    buttonByText("Cancel").click();
    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  it("closes from Cancel", async () => {
    const { wrapper } = mountEdit(createAsset());
    await nextTick();
    buttonByText("Cancel").click();
    expect(wrapper.emitted("close")).toHaveLength(1);
  });
});
