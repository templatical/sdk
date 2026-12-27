import { describe, expect, it } from "vitest";
import { SdkError } from "../src";
import { assertCollaborationLocks } from "../src/internal";

const noop = async () => {};

function thrown(provider: unknown): SdkError {
  try {
    assertCollaborationLocks(provider as never);
  } catch (error) {
    return error as SdkError;
  }
  throw new Error("expected assertCollaborationLocks to throw");
}

describe("assertCollaborationLocks", () => {
  it("accepts locks: false", () => {
    expect(assertCollaborationLocks({ locks: false })).toBeUndefined();
  });

  it("accepts an object with acquire, renew and release", () => {
    expect(
      assertCollaborationLocks({
        locks: { acquire: noop, renew: noop, release: noop } as never,
      }),
    ).toBeUndefined();
  });

  it.each([
    ["missing", {}],
    ["null", { locks: null }],
    ["a string", { locks: "yes" }],
    ["true", { locks: true }],
  ])("refuses locks that is %s with invalid_config", (_label, provider) => {
    const error = thrown(provider);
    expect(error).toBeInstanceOf(SdkError);
    expect(error.code).toBe("invalid_config");
    expect(error.message).toBe(
      "[Templatical] Collaboration: the provider needs `locks`: an object with acquire, renew and release, or `false` for no block locks.",
    );
  });

  it.each(["acquire", "renew", "release"])(
    "refuses a locks object whose %s is not a function",
    (method) => {
      const locks: Record<string, unknown> = {
        acquire: noop,
        renew: noop,
        release: noop,
      };
      locks[method] = "nope";
      const error = thrown({ locks });
      expect(error.code).toBe("invalid_config");
      expect(error.message).toBe(
        `[Templatical] Collaboration: \`locks.${method}\` must be a function. Pass \`locks: false\` for no block locks.`,
      );
    },
  );

  it("refuses the unmigrated acquireLock/renewLock/releaseLock shape", () => {
    const error = thrown({
      acquireLock: noop,
      renewLock: noop,
      releaseLock: noop,
    });
    expect(error.code).toBe("invalid_config");
  });
});
