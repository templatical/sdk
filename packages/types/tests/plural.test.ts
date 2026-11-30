import { describe, expect, it } from "vitest";
import { isPluralString, plural } from "../src/plural";

describe("plural", () => {
  const polish = {
    one: "{count} plik",
    few: "{count} pliki",
    many: "{count} plików",
    other: "{count} pliku",
  };

  it.each([
    [1, "1 plik"],
    [2, "2 pliki"],
    [5, "5 plików"],
    [22, "22 pliki"],
    [25, "25 plików"],
    [1.5, "1.5 pliku"],
  ])("selects the Polish form for %s", (count, expected) => {
    expect(plural(polish, count, "pl")).toBe(expected);
  });

  const russian = {
    one: "{count} файл",
    few: "{count} файла",
    many: "{count} файлов",
    other: "{count} файла",
  };
  it.each([
    [1, "1 файл"],
    [21, "21 файл"],
    [3, "3 файла"],
    [11, "11 файлов"],
    [5, "5 файлов"],
  ])("selects the Russian form for %s", (count, expected) => {
    expect(plural(russian, count, "ru")).toBe(expected);
  });

  const romanian = {
    one: "{count} fișier",
    few: "{count} fișiere",
    other: "{count} fișiere",
  };
  it.each([
    [1, "1 fișier"],
    [2, "2 fișiere"],
    [20, "20 fișiere"],
  ])("selects the Romanian form for %s", (count, expected) => {
    expect(plural(romanian, count, "ro")).toBe(expected);
  });

  it("uses French one for zero and English other for zero", () => {
    const entry = { one: "{count} réponse", other: "{count} réponses" };
    expect(plural(entry, 0, "fr")).toBe("0 réponse");
    expect(plural(entry, 0, "en")).toBe("0 réponses");
  });

  it("falls back to other for missing few and to English for a malformed locale", () => {
    expect(plural({ one: "one", other: "other" }, 2, "pl")).toBe("other");
    expect(plural({ one: "one", other: "other" }, 1, "!!")).toBe("one");
  });

  it("substitutes params and leaves unknown placeholders visible", () => {
    expect(
      plural({ one: "{who}: {count} {missing}", other: "other" }, 1, "en", {
        who: "Ada",
      }),
    ).toBe("Ada: 1 {missing}");
  });

  it("leaves inherited object property names as unknown placeholders", () => {
    expect(plural({ one: "one", other: "{toString} {count}" }, 2, "en")).toBe(
      "{toString} 2",
    );
  });
});

describe("isPluralString", () => {
  it("accepts optional forms and rejects invalid forms or extra keys", () => {
    expect(
      isPluralString({ one: "one", few: "few", many: "many", other: "other" }),
    ).toBe(true);
    expect(isPluralString({ one: "one", other: "other", extra: "extra" })).toBe(
      false,
    );
    expect(isPluralString({ one: "one", few: 2, other: "other" })).toBe(false);
    expect(isPluralString({ one: "one", few: undefined, other: "other" })).toBe(
      false,
    );
    expect(isPluralString("one")).toBe(false);
  });
});
