/**
 * ISO 8601 date recognition, done by hand rather than with Date.parse.
 *
 * Why not Date.parse: its results depend on the browser and the viewer's
 * timezone (for example "2024-01-01" is read as UTC but "2024-01-01T00:00"
 * as local time), and it accepts many loose formats. Profiles must be
 * deterministic, so only these shapes are accepted:
 *
 *   YYYY-MM-DD                 2024-01-31
 *   YYYY/MM/DD                 2024/01/31
 *   date + [T or space] HH:MM  2024-01-31T10:20
 *   ... + :SS                  2024-01-31 10:20:30
 *   ... + .fraction (1-9 dig.) 2024-01-31T10:20:30.123
 *   ... + Z or ±HH:MM          2024-01-31T10:20:30Z, ...+02:00
 *
 * Rules:
 * - Fields must be zero-padded (2024-1-5 is not a date).
 * - The calendar is validated (2024-02-30 and 2023-02-29 are rejected).
 * - Hours 00-23, minutes and seconds 00-59 (no 24:00, no leap second).
 * - A timezone is only allowed after a time.
 * - Times without a timezone are read as UTC, so results never depend on
 *   where the user is.
 * - Fractions beyond milliseconds are truncated.
 * - Ambiguous day/month forms such as 01/02/2024 are NOT dates.
 *
 * Input is expected to be trimmed already.
 */

const ISO_PATTERN =
  /^(\d{4})([-/])(\d{2})\2(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-]\d{2}:\d{2})?)?$/;

export interface ParsedDate {
  /** Milliseconds since the Unix epoch, UTC. */
  ms: number;
  /** Whether the value included a time of day. */
  hasTime: boolean;
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function parseIsoDate(value: string): ParsedDate | null {
  const m = ISO_PATTERN.exec(value);
  if (!m) return null;

  const year = Number(m[1]);
  const month = Number(m[3]);
  const day = Number(m[4]);
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;

  const hasTime = m[5] !== undefined;
  const hour = hasTime ? Number(m[5]) : 0;
  const minute = hasTime ? Number(m[6]) : 0;
  const second = m[7] !== undefined ? Number(m[7]) : 0;
  const millis = m[8] !== undefined ? Number(m[8].slice(0, 3).padEnd(3, "0")) : 0;
  if (hour > 23 || minute > 59 || second > 59) return null;

  let offsetMinutes = 0;
  const zone = m[9];
  if (zone !== undefined && zone !== "Z") {
    const offHours = Number(zone.slice(1, 3));
    const offMins = Number(zone.slice(4, 6));
    if (offHours > 23 || offMins > 59) return null;
    offsetMinutes = (zone[0] === "-" ? -1 : 1) * (offHours * 60 + offMins);
  }

  // Plain arithmetic instead of a Date object: no allocation per value, and
  // no Date.UTC quirk that maps years 0-99 to 1900-1999.
  const ms =
    daysFromCivil(year, month, day) * 86_400_000 +
    hour * 3_600_000 +
    minute * 60_000 +
    second * 1_000 +
    millis -
    offsetMinutes * 60_000;
  return { ms, hasTime };
}

/**
 * Days since 1970-01-01 for a proleptic Gregorian date (Howard Hinnant's
 * days_from_civil algorithm). Valid for any year, including 0-99.
 */
function daysFromCivil(year: number, month: number, day: number): number {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yearOfEra = y - era * 400;
  const dayOfYear = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  const dayOfEra = yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear;
  return era * 146_097 + dayOfEra - 719_468;
}

/**
 * Format a UTC timestamp for the profile: `YYYY-MM-DD` for date-only
 * columns, full ISO (`YYYY-MM-DDTHH:MM:SS.sssZ`) when times are present.
 */
export function formatIsoDate(ms: number, withTime: boolean): string {
  const iso = new Date(ms).toISOString();
  return withTime ? iso : iso.slice(0, 10);
}
