/**
 * Limits and thresholds used by the analysis engine. Change them here only;
 * they are echoed into the profile so exports record what was applied.
 */

/** Largest file we accept: 50 MiB. Larger files get a clear message instead. */
export const MAX_FILE_BYTES = 50 * 1024 * 1024;

/**
 * Share of a column's non-missing values that must match a kind for the
 * column to get that type. Exactly 95% passes.
 */
export const TYPE_THRESHOLD = 0.95;

/** A string column is categorical only with at most this many distinct values... */
export const CATEGORICAL_MAX_DISTINCT = 50;
/** ...and only if distinct values are at most this share of non-missing values. */
export const CATEGORICAL_MAX_DISTINCT_RATIO = 0.5;

/** Full value counts are kept for columns with at most this many distinct values. */
export const VALUE_COUNTS_MAX_DISTINCT = 50;

/** Number of most frequent values shown for categorical and boolean columns. */
export const TOP_VALUES_LIMIT = 5;

/** Number of example values kept per column. */
export const EXAMPLES_LIMIT = 5;

/** Number of non-conforming example values kept per column. */
export const NON_CONFORMING_EXAMPLES_LIMIT = 5;

/** Example and top values longer than this are truncated for display. */
export const DISPLAY_VALUE_MAX_CHARS = 100;

/** Number of affected row numbers listed in a parse issue. */
export const ISSUE_SAMPLE_ROWS_LIMIT = 5;
