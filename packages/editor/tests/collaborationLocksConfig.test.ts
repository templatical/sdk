// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { init } from "../src/index";

function provider(extra: Record<string, unknown>) {
  return {
    join: vi.fn(),
    submit: vi.fn(),
    operationsAfter: vi.fn(),
    ...extra,
  };
}

const methods = () => ({
  acquire: vi.fn(),
  renew: vi.fn(),
  release: vi.fn(),
});

describe("init({ collaboration }) locks", () => {
  it.each([
    [
      "an unmigrated provider with acquireLock, renewLock and releaseLock",
      provider({
        acquireLock: vi.fn(),
        renewLock: vi.fn(),
        releaseLock: vi.fn(),
      }),
      "[Templatical] Collaboration: the provider needs `locks`: an object with acquire, renew and release, or `false` for no block locks.",
    ],
    [
      "a locks object without renew",
      provider({ locks: { acquire: vi.fn(), release: vi.fn() } }),
      "[Templatical] Collaboration: `locks.renew` must be a function. Pass `locks: false` for no block locks.",
    ],
    [
      "a locks member that isn't a function",
      provider({ locks: { ...methods(), release: true } }),
      "[Templatical] Collaboration: `locks.release` must be a function. Pass `locks: false` for no block locks.",
    ],
  ])("rejects %s before mounting", async (_name, collaboration, message) => {
    const container = document.createElement("div");
    await expect(
      init({ container, collaboration } as any),
    ).rejects.toMatchObject({ name: "SdkError", code: "invalid_config", message });
    expect(container.childElementCount).toBe(0);
    await nextTick();
  });
});
