import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const read = (path: string) => readFileSync(resolve(root, path), "utf8");
const md = read("reference/upgrade.md");
const { evals } = JSON.parse(read("evals/evals.json")) as {
  evals: { id: number; prompt: string; expected_output: string }[];
};

// The playbook's procedure is agent behaviour no CLI test can reach; these
// pin the sentences that carry it.
describe("upgrade playbook", () => {
  it("takes the target from llms-meta.json and the entries from changelog.json", () => {
    expect(md).toContain("https://docs.templatical.com/llms-meta.json");
    expect(md).toContain("`sdkVersion`");
    expect(md).toContain("https://docs.templatical.com/changelog.json");
  });

  it("checks the skill's own pin against the latest release before anything else", () => {
    const target = md.slice(
      md.indexOf("## 2. Target version"),
      md.indexOf("## 3."),
    );
    expect(target).toContain("[cli.md](cli.md)");
    expect(target).toContain("npx skills update templatical");
  });

  it("prints the range after the installed version up to and including the target", () => {
    // Exclusive lower bound, inclusive upper bound: the installed release's
    // own entries are already in the app, and the target's are not.
    expect(md).toContain("cmp(v, from) <= 0 || cmp(v, to) > 0");
    expect(md).toContain("<installed> <target>");
  });

  it("names every changelog.json field the triage reads", () => {
    for (const field of [
      "version",
      "date",
      "changes[].level",
      "changes[].title",
      "changes[].body",
      "changes[].packages",
    ]) {
      expect(md).toContain(`\`versions[].${field}\``);
    }
  });

  it("reads every entry, with minor breaking below 1.0 and only major from 1.0", () => {
    expect(md).toMatch(/Below 1\.0, `minor` can break/);
    expect(md).toMatch(/From 1\.0, only\s+`major` breaks/);
    expect(md).toMatch(
      /A range that crosses 1\.0 applies each rule to its own side/,
    );
    expect(md).toMatch(/Read every entry in range/);
    expect(md).toMatch(/never filters an entry out/);
  });

  it("reads the migration guide's Markdown twin first on a 0.x to 1.x upgrade", () => {
    const guide = "https://docs.templatical.com/guide/migrating-to-1.md";
    expect(md).toContain(guide);
    // The guide comes before the changelog entries, which are the detail.
    expect(md.indexOf(guide)).toBeLessThan(
      md.indexOf("## 3. Changelog entries in range"),
    );
    expect(md).toMatch(
      /Then read the `changelog\.json` entries in range as per-change detail/,
    );
  });

  it("reads entries from changelog.json, never the docs changelog page", () => {
    // From 1.0 the docs page shows only the current major; earlier releases
    // move to archive pages, so a range that starts in 0.x would lose them.
    expect(md).toMatch(
      /Entries always come from `changelog\.json`, which holds every release/,
    );
    expect(md).toMatch(/Never\s+read them from the docs changelog page/);
    expect(md).not.toMatch(
      /https:\/\/docs\.templatical\.com\/changelog(?!\.json)/,
    );
    expect(md).not.toContain("](/changelog)");
  });

  it("warns that a 1.0 save migrates stored templates and orders editors before the backend", () => {
    const templates = md.slice(
      md.indexOf("## 6. Stored templates"),
      md.indexOf("## 7."),
    );
    expect(templates).toMatch(
      /back up stored templates and saved blocks before any 1\.0 code writes one,\s+and before any collaborative open/,
    );
    // A 1.0 backend reads a 0.x batch as version 0 and refuses more than
    // table patches; the bullet names every one.
    expect(templates).toMatch(
      /Backend first: a\s+1\.0 backend reads a 0\.x editor's batch as version 0 and refuses its patch to\s+a table, to a section's `hero` or to a countdown's `backgroundColor`, and\s+any language path through a wrapper's `children`/,
    );
  });

  it("reads a missing batch version as 0 during the window, never passing it on", () => {
    const templates = md.slice(
      md.indexOf("## 6. Stored templates"),
      md.indexOf("## 7."),
    );
    expect(templates).toContain("`req.body.schemaVersion ?? 0`");
    expect(templates).toContain('`req.body.origin ?? "edit"`');
    expect(templates).toMatch(
      /`applyOperations` reads an absent or `undefined` `schemaVersion` as the\s+current version/,
    );
  });

  it("refuses a 0.x saved-block content patch over an entry already at version 1", () => {
    const templates = md.slice(
      md.indexOf("## 6. Stored templates"),
      md.indexOf("## 7."),
    );
    expect(templates).toMatch(
      /stores it as version 0 only while the entry\s+is still at version 0, and refuses it when the entry is already at version\s+1/,
    );
  });

  it("separates an in-memory validate from the stored bytes", () => {
    const templates = md.slice(
      md.indexOf("## 6. Stored templates"),
      md.indexOf("## 7."),
    );
    expect(templates).toMatch(
      /checked the document after an\s+in-memory migration, not the bytes on disk/,
    );
    expect(templates).toMatch(
      /output of `migrateTemplate` or `templatical migrate --write`, which rewrites\s+table cells, `verticalAlign` and `digitBackgroundColor` together/,
    );
    expect(templates).toMatch(/Never store\s+hand-renamed fields/);
    const check = md.slice(md.indexOf("## 7. Self-check"), md.indexOf("## 8."));
    expect(check).toMatch(
      /Exit `0` with `data\.migratedFrom` set means the template is valid after an\s+in-memory migration/,
    );
  });

  it("reads a failed migrate --json from error.message, with no data", () => {
    const templates = md.slice(
      md.indexOf("## 6. Stored templates"),
      md.indexOf("## 7."),
    );
    expect(templates).toContain('"error": { "code": "invalid_input",');
    expect(templates).toMatch(/with no `data`: read `error\.message`/);
    expect(templates).toMatch(/needs the wrapping below/);
  });

  it("keeps entries filed under a package the consumer doesn't list", () => {
    // The default-on deliverability lint is filed under @templatical/quality
    // alone, which reaches an app through the editor's optional dependency.
    expect(md).toMatch(/Don't skip an entry because its `packages`/);
    expect(md).toContain("init({ lint })");
  });

  it("pins source reads to the target's tag, never main", () => {
    expect(md).toContain(
      "https://raw.githubusercontent.com/templatical/sdk/v<target>/<path>",
    );
    expect(md).toMatch(/Never read `main`/);
  });

  it("proposes and waits before editing", () => {
    const proposal = md.slice(
      md.indexOf("## 5. Proposal"),
      md.indexOf("## 6."),
    );
    expect(proposal).toMatch(/Before editing anything/);
    expect(proposal).toMatch(/wait for a go-ahead/);
  });

  it("restores a stored template with the runtime fallback, not a factory default", () => {
    const templates = md.slice(
      md.indexOf("## 6. Stored templates"),
      md.indexOf("## 7."),
    );
    expect(templates).toContain("must have required property '<field>'");
    expect(templates).toMatch(/not a factory default/);
    expect(templates).toMatch(/in bulk needs their go-ahead/);
  });

  it("migrates a template older than the target instead of hand-adding a required field", () => {
    const templates = md.slice(
      md.indexOf("## 6. Stored templates"),
      md.indexOf("## 7."),
    );
    const migrate = templates.search(
      /When the template has no `schemaVersion`, or one older than the target's,\s+run `migrate` on it/,
    );
    const recipe = templates.search(
      /For a template already at the target's `schemaVersion`, find the entry that\s+made the field required/,
    );
    expect(migrate).toBeGreaterThan(-1);
    expect(recipe).toBeGreaterThan(migrate);
    expect(templates).toMatch(/never add a field to it by\s+hand/);
  });

  it("searches provider code for schemaVersion persistence and stored-field URL contracts", () => {
    const triage = md.slice(
      md.indexOf("## 4. Triage"),
      md.indexOf("## 5. Proposal"),
    );
    expect(triage).toMatch(
      /provider code that stores saved blocks or templates/,
    );
    expect(triage).toMatch(
      /persist\s+`schemaVersion` and return it unchanged, and return `0`, never `null`,\s+for an entry stored before 1\.0/,
    );
    expect(triage).toMatch(
      /URL and query contracts derived from stored fields/,
    );
    expect(triage).toMatch(/keeps accepting the old key next to the new one/);
  });

  it("copies an export moved to /internal privately and never imports it", () => {
    expect(md).toMatch(
      /propose copying\s+the function into the consumer's own code and tell the user to raise it\s+upstream/,
    );
    expect(md).toMatch(/Never import from\s+`@templatical\/\*\/internal`/);
  });

  it("validates every stored template and compares rule ids with the installed version", () => {
    const check = md.slice(md.indexOf("## 7. Self-check"), md.indexOf("## 8."));
    expect(check).toMatch(/Validate every one of them, not a sample/);
    expect(check).toMatch(
      /run the\s+same files through the installed version's CLI and compare each error\s+finding by file, `ruleId` and `path` or `blockId`/,
    );
    expect(check).toMatch(/a shared `ruleId` alone is no match/);
  });

  it("self-checks with the consumer's build and the pinned validator under the exit-code contract", () => {
    const check = md.slice(md.indexOf("## 7. Self-check"), md.indexOf("## 8."));
    expect(check).toMatch(/typecheck and their build/);
    expect(check).toMatch(
      /npx -y @templatical\/template-tools@\S+ validate <file> --json/,
    );
    expect(check).toContain("[cli.md](cli.md)");
  });

  it.each([29, 30, 49])("eval %i exercises the upgrade route", (id) => {
    const entry = evals.find((e) => e.id === id);
    expect(entry, `missing eval ${id}`).toBeDefined();
    expect(entry?.expected_output).toContain("upgrade.md");
    expect(entry?.expected_output).toContain("changelog.json");
    expect(entry?.expected_output).toMatch(/must not/i);
  });

  it("eval 29 names the lint config the default-on categories change", () => {
    const expected = evals.find((e) => e.id === 29)?.expected_output ?? "";
    expect(expected).toContain("`deliverability: false`");
    expect(expected).toContain("`compatibility: false`");
    expect(expected).toContain("`lint: { disabled: true }`");
  });

  it("eval 49 crosses 1.0: guide first, changelog.json for detail, upgrade order for stored data", () => {
    const expected = evals.find((e) => e.id === 49)?.expected_output ?? "";
    expect(expected).toContain("migrating-to-1.md");
    expect(expected).toContain("`uiLocale`");
    expect(expected).toContain("`themeOverrides`");
    expect(expected).toContain("`lint: false`");
    expect(expected).toMatch(/back(s)? up/i);
    expect(expected).toMatch(/docs changelog page/);
  });

  it("covers code that reads stored template JSON without the SDK", () => {
    expect(md).toMatch(/reads stored template JSON without the SDK/);
    expect(md).toContain("`migrateTemplate(json).content`");
    for (const key of [
      "`schemaVersion`",
      "`verticalAlign`",
      "`backgroundColor`",
      "`borderRadius`",
    ])
      expect(md).toContain(key);
    expect(md).toMatch(
      /name\s+each\s+one\s+they\s+list\s+in\s+the\s+report\s+as\s+not\s+checked/,
    );
    // Triage (step 4) runs it, so a "what breaks?" request that stops there still does.
    const triage = md.slice(
      md.indexOf("## 4. Triage"),
      md.indexOf("## 5. Proposal"),
    );
    for (const phrase of [
      /When\s+the\s+range\s+crosses\s+1\.0,\s+or\s+a\s+1\.x\s+service/,
      /reads\s+stored\s+template\s+JSON\s+without\s+the\s+SDK/,
      /Search\s+the\s+consumer's\s+code\s+for\s+the\s+raw\s+keys/,
      /`migrateTemplate\(json\)\.content`/,
      /ask\s+which\s+other\s+services/,
      /name\s+each\s+one\s+they\s+list\s+in\s+the\s+report\s+as\s+not\s+checked/,
    ])
      expect(triage).toMatch(phrase);
  });

  it("eval 50 sends raw template readers through the guide and names what it can't search", () => {
    const expected = evals.find((e) => e.id === 50)?.expected_output ?? "";
    expect(expected).toContain("upgrade.md");
    expect(expected).toContain("`digitBackgroundColor`");
    expect(expected).toContain("`migrateTemplate(json).content`");
    expect(expected).toMatch(/not checked/);
    expect(expected).toMatch(/must not/i);
  });

  it("migrates and validates at the target even when the skill update is declined", () => {
    const target = md.slice(
      md.indexOf("## 2. Target version"),
      md.indexOf("## 3."),
    );
    expect(target).toMatch(
      /never\s+migrate, validate or export strings at its pin: in every `migrate`, `validate`\s+and `strings export` command of steps 6 and 7, replace the version after `@templatical\/template-tools@` with\s+the target/,
    );
  });

  it("stops triage when the target has no changelog entry", () => {
    expect(md).toContain(
      "No changelog entry for ${process.argv[2]}: stop triage.",
    );
    expect(md).toMatch(/no output is not "nothing changed"/);
  });

  it("searches endpoint colour validation and proposes the public parseColor from 1.1", () => {
    const triage = md.slice(
      md.indexOf("## 4. Triage"),
      md.indexOf("## 5. Proposal"),
    );
    expect(triage).toMatch(/colour validation on those URLs and endpoints/);
    expect(triage).toMatch(/`#rrggbb`, `rgba\(r, g, b, a\)` or `transparent`/);
    expect(triage).toMatch(
      /target is 1\.1 or newer and the code is JavaScript or TypeScript,\s+propose `parseColor` from\s+`@templatical\/types`/,
    );
    expect(triage).toMatch(/Otherwise propose copying its grammar/);
    expect(triage).toMatch(
      /`parseFontFamilies`, `formatFontFamilies`, `isGenericFontFamily`, `parseColor`\s+and `migrateBlocks` are public on `@templatical\/types` from 1\.1/,
    );
  });

  it("orders the collaboration backend and the AI routes in the rollout", () => {
    const templates = md.slice(
      md.indexOf("## 6. Stored templates"),
      md.indexOf("## 7."),
    );
    expect(templates).toMatch(
      /when `collaboration` is configured, deploy the backend's operations engine\s+and storage together with the editors/,
    );
    expect(templates).toMatch(/escapes its cells twice/);
    expect(templates).toMatch(
      /when `ai` or `translation` is configured, deploy the host's 1\.0 AI routes\s+together with the editor/,
    );
  });

  it("rewrites stored data only when storage needs it, dry-runs first and guards --write", () => {
    const templates = md.slice(
      md.indexOf("## 6. Stored templates"),
      md.indexOf("## 7."),
    );
    expect(templates).toMatch(
      /Rewrite stored data only when the storage itself needs it/,
    );
    expect(templates).toMatch(/so a rollback stays possible/);
    expect(templates).toMatch(
      /`migrateTemplate\(json\)\.content` before it validates/,
    );
    expect(templates).toMatch(/the CLI takes files, not a database/);
    const dryRun = templates.search(/migrate <file> --json/);
    const write = templates.search(/migrate <file> --write/);
    expect(dryRun).toBeGreaterThan(-1);
    expect(write).toBeGreaterThan(dryRun);
    const guard = templates.slice(dryRun, write);
    expect(guard).toMatch(/the user has authorized the write/);
    expect(guard).toMatch(/only once no 0\.x stack/);
  });

  it("points saved-block rows to the wrapped migration", () => {
    const templates = md.slice(
      md.indexOf("## 6. Stored templates"),
      md.indexOf("## 7."),
    );
    expect(templates).toContain(
      '`{ "schemaVersion": <stored>, "blocks": <content> }`',
    );
    expect(templates).toMatch(/refuses a bare `Block\[\]`/);
    expect(templates).toContain("backend/saved-blocks");
  });

  it("self-checks a round trip and strings export on a table, comparing 0.x errors across formats", () => {
    const check = md.slice(md.indexOf("## 7. Self-check"), md.indexOf("## 8."));
    expect(check).toMatch(
      /`errors: string\[\]`, where 1\.0 has `issues` with `ruleId` and `path`/,
    );
    expect(check).toMatch(/by `ruleId` only where both\s+sides have one/);
    expect(check).toMatch(
      /save it, reload it, then save one of its blocks as a saved block/,
    );
    expect(check).toMatch(/escaped once/);
    expect(check).toMatch(/strings export <file> --locale <tag> --json/);
    expect(check).toMatch(/table cell's entry has `format: "html"`/);
    expect(check).toMatch(
      /Run it at the target, like `migrate` and `validate`/,
    );
    expect(check).toMatch(
      /export and import a strings file\s+with the same version, and re-export after upgrading/,
    );
  });

  it("eval 30 never says 'upgrade', so it tests the router's discrimination", () => {
    expect(evals.find((e) => e.id === 30)?.prompt).not.toMatch(/upgrade/i);
  });
});
