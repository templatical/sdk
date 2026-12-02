import { describe, expect, it } from "vitest";
import { formatClientGroups } from "../../src/compatibility/support";
import type { ClientSupport } from "../../src/types";

const clients: ClientSupport[] = [
  "gmail.webmail",
  "outlook.windows",
  "apple-mail.macos",
  "yahoo.webmail",
  "samsung-email.android",
  "aol.webmail",
].map((id) => ({
  id,
  name: id,
  support: "unsupported",
  notes: [],
  testedAt: "2026-01-01",
}));

describe("localized client summaries", () => {
  it.each([
    ["en-GB", "Gmail, Outlook, Apple Mail, Yahoo! Mail and 2 more"],
    ["de", "Gmail, Outlook, Apple Mail, Yahoo! Mail und 2 weitere"],
    ["pl-PL", "Gmail, Outlook, Apple Mail, Yahoo! Mail i 2 więcej"],
    ["ro-RO", "Gmail, Outlook, Apple Mail, Yahoo! Mail și încă 2"],
    ["ru-RU", "Gmail, Outlook, Apple Mail, Yahoo! Mail и ещё 2"],
    ["tr-TR", "Gmail, Outlook, Apple Mail, Yahoo! Mail ve 2 tane daha"],
  ])("uses the full locale and catalog summary in %s", (locale, expected) => {
    expect(formatClientGroups(clients, "unsupported", locale)).toBe(expected);
  });

  it("falls back to English for a malformed locale, even with one client", () => {
    expect(
      formatClientGroups(clients.slice(0, 1), "unsupported", "__proto__"),
    ).toBe("Gmail");
    expect(formatClientGroups(clients, "unsupported", "__proto__")).toBe(
      "Gmail, Outlook, Apple Mail, Yahoo! Mail, and 2 more",
    );
  });
});
