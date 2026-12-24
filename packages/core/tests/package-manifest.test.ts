import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const pkg = JSON.parse(
  readFileSync(join(import.meta.dirname, "..", "package.json"), "utf8"),
) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  peerDependenciesMeta?: Record<string, { optional?: boolean }>;
};

describe("@templatical/core package manifest", () => {
  it("declares @vue/reactivity as a required peer, a workspace devDependency, and not a runtime dependency", () => {
    expect(pkg.peerDependencies?.["@vue/reactivity"]).toBe("^3.5.0");
    expect(pkg.peerDependenciesMeta?.["@vue/reactivity"]).toBeUndefined();
    // Renovate moves the dev range; only its major is part of the contract.
    expect(pkg.devDependencies?.["@vue/reactivity"]).toMatch(/^\^3\./);
    expect(pkg.dependencies?.["@vue/reactivity"]).toBeUndefined();
  });

  it("imports no module from vue in its source, so the published dist needs only the @vue/reactivity peer", () => {
    const srcDir = join(import.meta.dirname, "..", "src");
    const offenders = readdirSync(srcDir, { recursive: true })
      .map(String)
      .filter((file) => file.endsWith(".ts"))
      .filter((file) =>
        /from\s+["']vue["']/.test(readFileSync(join(srcDir, file), "utf8")),
      );
    expect(offenders).toEqual([]);
  });
});
