import { describe, expect, it } from "vitest";
import { SdkError } from "../src/config";

describe("SdkError", () => {
  it("maps options to fields, preserves cause, and omits empty details", () => {
    const cause = new Error("origin");
    const error = new SdkError("Refused", {
      code: "invalid_config",
      statusCode: 422,
      details: { field: "translation" },
      cause,
    });
    expect(error.code).toBe("invalid_config");
    expect(error.statusCode).toBe(422);
    expect(error.details).toEqual({ field: "translation" });
    expect(error.cause).toBe(cause);
    expect("details" in new SdkError("Empty", { details: {} })).toBe(false);
  });

  it("does not expose the removed status getters", () => {
    const error = new SdkError("Missing", { statusCode: 404 });
    expect("isNotFound" in error).toBe(false);
    expect("isUnauthorized" in error).toBe(false);
    expect("isServerError" in error).toBe(false);
    expect(error.statusCode).toBe(404);
  });
  describe("constructor", () => {
    it("sets message and statusCode", () => {
      const error = new SdkError("Not found", { statusCode: 404 });
      expect(error.message).toBe("Not found");
      expect(error.statusCode).toBe(404);
    });

    it("defaults statusCode to undefined when not provided", () => {
      const error = new SdkError("Something failed");
      expect(error.message).toBe("Something failed");
      expect(error.statusCode).toBeUndefined();
    });

    it("sets code from options", () => {
      const error = new SdkError("Storage is full.", {
        statusCode: 403,
        code: "limit_reached",
      });
      expect(error.code).toBe("limit_reached");
      expect(error.statusCode).toBe(403);
    });

    it("keeps a code the known list does not name", () => {
      const error = new SdkError("Later.", {
        statusCode: 403,
        code: "provider_custom_refusal",
      });
      expect(error.code).toBe("provider_custom_refusal");
    });

    it("defaults code to undefined when not provided", () => {
      expect(
        new SdkError("Invalid.", { statusCode: 422 }).code,
      ).toBeUndefined();
    });

    it('sets name to "SdkError"', () => {
      const error = new SdkError("test");
      expect(error.name).toBe("SdkError");
    });

    it("is instanceof Error", () => {
      const error = new SdkError("test", { statusCode: 500 });
      expect(error).toBeInstanceOf(Error);
    });

    it("has a stack trace", () => {
      const error = new SdkError("test");
      expect(error.stack).toBeDefined();
      expect(error.stack).toContain("SdkError");
    });
  });

  it("uses statusCode for HTTP classification", () => {
    expect(
      new SdkError("Missing", { statusCode: 404 }).statusCode === 404,
    ).toBe(true);
    expect(
      new SdkError("Unauthorized", { statusCode: 401 }).statusCode === 401,
    ).toBe(true);
    expect(
      (new SdkError("Server", { statusCode: 503 }).statusCode ?? 0) >= 500,
    ).toBe(true);
    expect(
      (new SdkError("Client", { statusCode: 499 }).statusCode ?? 0) >= 500,
    ).toBe(false);
  });
});
