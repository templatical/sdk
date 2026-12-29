import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

const skillDir = resolve(import.meta.dirname, "..");
const router = readFileSync(resolve(skillDir, "SKILL.md"), "utf8");
const outOfScope = router.slice(router.indexOf("## Out of scope")).replace(/\s+/g, " ");

// Agent behaviour no CLI test can reach: these pin the sentences that carry it.
describe("system boundary", () => {
  it("keeps files and packages inside the user's project", () => {
    expect(outOfScope).toContain(
      "**Never changes the user's system.** Write files only inside their project, or at a path they name, " +
        "and add packages only as that project's dependencies. No `sudo`, no global installs, no edits to shell " +
        "profiles, startup scripts or system settings. If something seems to need one, say what and why, and " +
        "leave it to the user. The one change outside the project is updating this skill, and only when they " +
        "accept the offer.",
    );
  });

  it("waits for a go-ahead before changing application code or dependencies", () => {
    expect(outOfScope).toContain(
      "**Never changes application code or dependencies unannounced.** Say what will change and wait for a go-ahead.",
    );
  });

  it("gives no playbook a command that breaks the rule", () => {
    const forbidden = /\bsudo\b|(?:npm|pnpm|yarn|bun)(?=\s)[^\n`]*(?:\s-g\b|--global\b|\bglobal add\b)|\bbrew install\b/;
    expect("npm install -g mjml").toMatch(forbidden);
    expect("npm -g install mjml").toMatch(forbidden);
    expect("pnpm add --global mjml").toMatch(forbidden);
    const reference = resolve(skillDir, "reference");
    const offenders = readdirSync(reference)
      .filter((file) => file.endsWith(".md"))
      .filter((file) => forbidden.test(readFileSync(resolve(reference, file), "utf8")));
    expect(offenders).toEqual([]);
  });
});
