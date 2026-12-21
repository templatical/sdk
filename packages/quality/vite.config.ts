import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { build, defineConfig } from "vite";

const banner =
  "/*! caniemail data © Rémi Parmentier, MIT — https://github.com/hteumeuleu/caniemail */";

/** Keep `@templatical/types` and its `./internal` subpath external. A string list does not match the subpath. */
function external(id: string): boolean {
  return (
    id === "htmlparser2" ||
    id.includes("node_modules/htmlparser2") ||
    id === "@templatical/types" ||
    id.startsWith("@templatical/types/") ||
    id.includes("/packages/types/")
  );
}

function libBuild(entryName: "index" | "internal") {
  return {
    target: "es2022" as const,
    sourcemap: true,
    emptyOutDir: entryName === "index",
    lib: {
      entry: resolve(import.meta.dirname, `src/${entryName}.ts`),
      fileName: entryName,
      formats: ["es"] as const,
    },
    rolldownOptions: {
      external,
      output: { banner },
    },
  };
}

export default defineConfig({
  build: libBuild("index"),
  plugins: [
    {
      name: "quality-internal-entry",
      apply: "build",
      async closeBundle() {
        await build({
          configFile: false,
          root: import.meta.dirname,
          build: libBuild("internal"),
        });
        const tsc = spawnSync("tsc", ["-p", "tsconfig.build.json"], {
          cwd: import.meta.dirname,
          stdio: "inherit",
        });
        if (tsc.status !== 0) {
          throw new Error(
            `tsc exited ${tsc.status} while emitting quality declarations`,
          );
        }
        const base = JSON.parse(
          readFileSync(resolve(import.meta.dirname, "api-extractor.json"), "utf8"),
        ) as {
          dtsRollup: { untrimmedFilePath: string };
        };
        // api-extractor finds package.json by walking up from the config file,
        // so the config has to live inside this package, not in the OS temp dir.
        const dir = join(import.meta.dirname, "node_modules/.cache");
        mkdirSync(dir, { recursive: true });
        const configPath = join(dir, "api-extractor.internal.json");
        try {
          writeFileSync(
            configPath,
            JSON.stringify(
              {
                ...base,
                projectFolder: import.meta.dirname,
                mainEntryPointFilePath:
                  "<projectFolder>/dist/types/internal.d.ts",
                dtsRollup: {
                  ...base.dtsRollup,
                  untrimmedFilePath: "<projectFolder>/dist/internal.d.ts",
                },
              },
              null,
              2,
            ),
          );
          const extractor = spawnSync(
            "api-extractor",
            ["run", "--local", "--config", configPath],
            { cwd: import.meta.dirname, stdio: "inherit" },
          );
          if (extractor.status !== 0) {
            throw new Error(
              `api-extractor exited ${extractor.status} for @templatical/quality/internal`,
            );
          }
        } finally {
          rmSync(configPath, { force: true });
        }
      },
    },
  ],
});
