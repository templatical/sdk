import type { LintIssue } from "@templatical/quality";
import type { EditorLintOptions } from "../index";

/** The URL behind an issue's "Learn more" link, or `null` for no link. */
export type LintReferenceResolver = (issue: LintIssue) => string | null;

/**
 * Turn `lint.references` into the Issues panel's link resolver.
 *
 * A host function that throws hides the link instead of falling back to the
 * issue's own `reference`: a host that replaces the links doesn't want that one shown.
 * It runs on every render, so each rule's failure is reported once.
 */
export function createLintReferenceResolver(
  references: EditorLintOptions["references"],
  onError?: (error: Error) => void,
): LintReferenceResolver {
  if (references === undefined) return (issue) => issue.reference;
  if (references === false) return () => null;
  const reported = new Set<string>();
  return (issue) => {
    try {
      // Typed as a string or null, but the value comes from host code.
      const url: unknown = references(issue);
      return typeof url === "string" && url.trim() !== "" ? url : null;
    } catch (error) {
      if (!reported.has(issue.ruleId)) {
        reported.add(issue.ruleId);
        onError?.(error instanceof Error ? error : new Error(String(error)));
      }
      return null;
    }
  };
}
