export type AnalysisErrorCode =
  | "too_large"
  | "unsupported_format"
  | "empty_file"
  | "invalid_json"
  | "not_array_of_objects"
  | "parse_failed"
  | "internal";

/**
 * An expected failure the user should see. The message is plain language
 * and must never contain cell values from the file.
 */
export class AnalysisError extends Error {
  readonly code: AnalysisErrorCode;

  constructor(code: AnalysisErrorCode, message: string) {
    super(message);
    this.name = "AnalysisError";
    this.code = code;
  }
}
