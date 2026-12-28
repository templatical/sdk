import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

const packagesDir = resolve(import.meta.dirname, "../../packages");

function exact(spec: string, file: string) {
  return {
    find: new RegExp(`^${spec.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`),
    replacement: resolve(packagesDir, file),
  };
}

export default defineConfig({
  resolve: {
    alias: [
      // Exact: a string alias for `@templatical/types` is a prefix and resolves
      // `@templatical/types/internal` to `index.ts/internal`.
      exact("@templatical/types/internal", "types/src/internal.ts"),
      exact("@templatical/types", "types/src/index.ts"),
      exact("@templatical/quality/internal", "quality/src/internal.ts"),
      exact("@templatical/quality", "quality/src/index.ts"),
      // Workspace packages export dist/; tests run without a prior build.
      exact("@templatical/ai-kit/client", "ai-kit/src/client/index.ts"),
      exact("@templatical/ai-kit/testing", "ai-kit/src/testing/index.ts"),
      exact("@templatical/ai-kit", "ai-kit/src/index.ts"),
      exact("@templatical/core", "core/src/index.ts"),
      exact("@templatical/import-unlayer", "import-unlayer/src/index.ts"),
      exact("@templatical/import-beefree", "import-beefree/src/index.ts"),
      exact("@templatical/import-html", "import-html/src/index.ts"),
      exact("@templatical/import-mjml", "import-mjml/src/index.ts"),
      exact("@templatical/import-topol", "import-topol/src/index.ts"),
      exact("@templatical/import-stripo", "import-stripo/src/index.ts"),
      exact("@templatical/import-chamaileon", "import-chamaileon/src/index.ts"),
      exact(
        "@templatical/import-easy-email-pro",
        "import-easy-email-pro/src/index.ts",
      ),
    ],
  },
  test: {
    include: ["tests/**/*.test.ts"],
  },
});
