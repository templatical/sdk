import { describe, expect, it } from "vitest";
import { translateFields, SdkError } from "../src/server";
import type { TranslationRequest, TranslationResult } from "@templatical/types";
import type { AiModelAdapter } from "../src/server";
import { rejectingStream, scriptedModel } from "./helpers/scripted-model";

const request: TranslationRequest = {
  templateId: null,
  sourceLocale: "en",
  targetLocale: "de",
  fields: [
    {
      id: "p/content",
      format: "html",
      text: '<p>Hi <x id="1"/> <a href="__x2__">Shop</a></p>',
    },
    { id: "i/alt", format: "text", text: 'Hello <x id="1"/>' },
  ],
};
const answer = (fields: TranslationResult["fields"]) => [
  { type: "text" as const, text: JSON.stringify({ fields }) },
];
const good = {
  id: "p/content",
  text: '<p>Hallo <x id="1"/> <a href="__x2__">Kaufen</a></p>',
};
const alt = { id: "i/alt", text: 'Hallo <x id="1"/>' };
// The model sees the fields as f1 and f2, so it answers under those aliases.
const f1 = { ...good, id: "f1" };
const f2 = { ...alt, id: "f2" };

describe("translateFields", () => {
  it("collects streaming JSON with no tools and prompts with languages and field formats", async () => {
    const text = JSON.stringify({ fields: [f1, f2] });
    const model = scriptedModel([
      [
        { type: "text", text: text.slice(0, 12) },
        { type: "usage", inputTokens: 1, outputTokens: 2 },
        { type: "text", text: text.slice(12) },
      ],
    ]);
    expect(await translateFields({ request, model })).toEqual({
      fields: [good, alt],
    });
    expect(model.calls).toHaveLength(1);
    expect(model.calls[0].tools).toEqual([]);
    const prompt = model.calls[0].messages[0].content;
    expect(model.calls[0].system).toContain('<x id="n"/>');
    expect(prompt).toContain("English");
    expect(prompt).toContain("German");
    expect(prompt.split("Fields:\n")[1]).toBe(
      JSON.stringify([
        { id: "f1", format: "html", text: request.fields[0].text },
        { id: "f2", format: "text", text: request.fields[1].text },
      ]),
    );
    expect(prompt).not.toContain("p/content");
    expect(prompt).not.toContain("i/alt");
  });
  it("tells the model to reply with the JSON object alone", async () => {
    const model = scriptedModel([answer([f1, f2])]);
    await translateFields({ request, model });
    expect(model.calls[0].system).toContain(
      "Reply with the JSON object alone, with no code fence and no other text.",
    );
  });
  it.each(["```json\n", "```\n", "```JSON\n"])(
    "accepts an answer wrapped in a code fence on the first attempt: %j",
    async (fence) => {
      const text = JSON.stringify({ fields: [f1, f2] });
      const model = scriptedModel([
        [{ type: "text", text: fence + text + "\n```\n" }],
      ]);
      expect(await translateFields({ request, model })).toEqual({
        fields: [good, alt],
      });
      expect(model.calls).toHaveLength(1);
    },
  );
  it("repairs prose around JSON, since only a surrounding code fence is dropped", async () => {
    const text = JSON.stringify({ fields: [f1, f2] });
    const model = scriptedModel([
      [{ type: "text", text: `Here is the translation:\n${text}` }],
      answer([f1, f2]),
    ]);
    expect((await translateFields({ request, model })).fields).toHaveLength(2);
    expect(model.calls).toHaveLength(2);
  });
  it.each([
    "Hallo",
    'Hallo <x id="1"/><x id="1"/>',
    'Hallo <x id="2"/>',
    "Hallo __x1____x2__",
  ])("repairs a bad placeholder multiset: %s", async (text) => {
    const model = scriptedModel([answer([f1, { ...f2, text }]), answer([f2])]);
    expect(await translateFields({ request, model })).toEqual({
      fields: [good, alt],
    });
    expect(model.calls).toHaveLength(2);
    const repair = model.calls[1].messages.at(-1)?.content;
    expect(repair).toContain('for these failed ids only: ["f2"]');
    expect(repair).not.toContain("f1");
    expect(repair).not.toContain("i/alt");
    expect(repair).not.toContain("p/content");
  });
  it("keeps valid fields across one repair, ignores unknown and rejects duplicate aliases", async () => {
    const model = scriptedModel([
      answer([
        f1,
        { id: "f2", text: 'A <x id="1"/>' },
        { id: "f2", text: 'B <x id="1"/>' },
        { id: "unknown", text: "x" },
      ]),
      answer([{ id: "f2", text: "lost tag" }]),
    ]);
    expect(await translateFields({ request, model })).toEqual({
      fields: [good],
    });
    expect(model.calls).toHaveLength(2);
  });
  it("repairs missing fields and accepts a partial result", async () => {
    const model = scriptedModel([answer([f1]), answer([])]);
    expect(await translateFields({ request, model })).toEqual({
      fields: [good],
    });
    expect(model.calls[1].messages.at(-1)?.content).toContain('["f2"]');
  });
  it("maps an answer keyed by aliases back to the field ids, in request order", async () => {
    const model = scriptedModel([answer([f2, f1])]);
    expect(await translateFields({ request, model })).toEqual({
      fields: [good, alt],
    });
    expect(model.calls).toHaveLength(1);
  });
  it("does not match a real field id, since the model was only shown aliases", async () => {
    const model = scriptedModel([answer([good, f2]), answer([f1])]);
    expect(await translateFields({ request, model })).toEqual({
      fields: [good, alt],
    });
    expect(model.calls).toHaveLength(2);
    const repair = model.calls[1].messages.at(-1)?.content;
    expect(repair).toContain('for these failed ids only: ["f1"]');
    expect(repair).not.toContain("p/content");
  });
  it("fails a field whose alias appears twice and repairs it by alias", async () => {
    const model = scriptedModel([
      answer([f1, f2, { id: "f2", text: 'B <x id="1"/>' }]),
      answer([f2]),
    ]);
    expect(await translateFields({ request, model })).toEqual({
      fields: [good, alt],
    });
    expect(model.calls[1].messages.at(-1)?.content).toContain(
      'for these failed ids only: ["f2"]',
    );
  });
  it.each([
    '{"fields":[',
    "I cannot translate this.",
    "garbage",
    '{"fields":null}',
  ])("repairs incomplete or unusable JSON: %s", async (text) => {
    const model = scriptedModel([[{ type: "text", text }], answer([f1, f2])]);
    expect((await translateFields({ request, model })).fields).toHaveLength(2);
    expect(model.calls).toHaveLength(2);
  });
  it.each(['{"fields":[', "I refuse.", '{"fields":[]}'])(
    "rejects after one unusable repair: %s",
    async (text) => {
      const model = scriptedModel([
        [{ type: "text", text }],
        [{ type: "text", text }],
      ]);
      await expect(translateFields({ request, model })).rejects.toMatchObject({
        code: "translation_failed",
        statusCode: 502,
      });
      expect(model.calls).toHaveLength(2);
    },
  );
  it("preserves prior valid fields when repair is cut off", async () => {
    expect(
      await translateFields({
        request,
        model: scriptedModel([answer([f1]), [{ type: "text", text: "{" }]]),
      }),
    ).toEqual({ fields: [good] });
  });
  it("propagates AbortError unchanged without repair", async () => {
    const error = new DOMException("Stopped", "AbortError");
    const model: AiModelAdapter = {
      stream: () => rejectingStream(error),
    };
    await expect(translateFields({ request, model })).rejects.toBe(error);
  });
  it("checks an aborted signal before invoking the model", async () => {
    const stop = new AbortController();
    stop.abort();
    const model = scriptedModel([]);
    await expect(
      translateFields({ request, model, signal: stop.signal }),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(model.calls).toHaveLength(0);
  });
  it("checks abort while collecting model text", async () => {
    const stop = new AbortController();
    const model: AiModelAdapter = {
      async *stream() {
        yield { type: "text", text: "{" };
        stop.abort();
        yield { type: "text", text: "}" };
      },
    };
    await expect(
      translateFields({ request, model, signal: stop.signal }),
    ).rejects.toMatchObject({ name: "AbortError" });
  });
  it("rejects oversized direct requests before calling the model", async () => {
    const model = scriptedModel([]);
    await expect(
      translateFields({
        request: {
          ...request,
          fields: [{ id: "a", format: "text", text: "x".repeat(20_001) }],
        },
        model,
      }),
    ).rejects.toMatchObject({ code: "content_too_large" });
    expect(model.calls).toHaveLength(0);
  });
});

it.each(["ai_provider_error", "invalid_ai_output"])(
  "repairs adapter refusal or cut-off %s and rejects with translation_failed",
  async (code) => {
    let calls = 0;
    const model: AiModelAdapter = {
      stream() {
        calls++;
        return rejectingStream(
          new SdkError("Unusable response", { statusCode: 502, code: code }),
        );
      },
    };
    await expect(translateFields({ request, model })).rejects.toMatchObject({
      code: "translation_failed",
      statusCode: 502,
    });
    expect(calls).toBe(2);
  },
);

it("normalizes a plain model error and preserves recognized translation errors", async () => {
  const rejectingModel = (error: unknown): AiModelAdapter => ({
    stream: () => rejectingStream(error),
  });
  await expect(
    translateFields({
      request,
      model: rejectingModel(new Error("Model unavailable")),
    }),
  ).rejects.toMatchObject({
    name: "SdkError",
    code: "translation_failed",
    statusCode: 502,
  });
  for (const error of [
    new SdkError("Rate limited", { statusCode: 429, code: "rate_limited" }),
    new SdkError("Allowance used", { statusCode: 403, code: "limit_reached" }),
    new SdkError("Smaller batch", {
      statusCode: 413,
      code: "content_too_large",
    }),
    new SdkError("Translation failed", {
      statusCode: 502,
      code: "translation_failed",
    }),
    Object.assign(new Error("Provider limit"), { code: "rate_limited" }),
  ]) {
    await expect(
      translateFields({ request, model: rejectingModel(error) }),
    ).rejects.toBe(error);
  }
});
