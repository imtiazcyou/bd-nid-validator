export type Verdict = 'valid_format' | 'suspicious' | 'invalid';
export type Severity = 'error' | 'warn' | 'info' | 'pass';

export interface Bilingual { en: string; bn: string }
export interface Named { code: string; en: string; bn: string }

export interface Check {
  /** Stable machine-readable id, e.g. `birth_year_mismatch`. */
  code: string;
  /** `error` => invalid, `warn` => suspicious, `info` => note only, `pass` => check succeeded. */
  severity: Severity;
  message: Bilingual;
}

export interface Segment {
  key: 'birthYear' | 'district' | 'rmo' | 'upazila' | 'union' | 'serial' | 'random' | 'checkDigit';
  digits: string;
}

export interface Decoded {
  format: '10-digit' | '13-digit' | '17-digit';
  /** Birth year encoded in a 17-digit number; `null` for 10- and 13-digit numbers. */
  birthYear: number | null;
  districtCode?: string;
  district?: Named | null;
  division?: Named | null;
  rmoCode?: string;
  rmo?: Named | null;
  upazilaCode?: string;
  upazila?: Named | null;
  unionCode?: string;
  serial?: string;
  /** 10-digit numbers only. */
  checkDigit?: string;
  /** The number split into its parts, in order, for display. */
  segments: Segment[];
}

export interface ValidationResult {
  input: string;
  /** ASCII digits only (Bengali digits converted; spaces and hyphens removed). */
  normalized: string;
  length: number;
  /** `false` only when the number is `invalid` (wrong length, non-digits, ...). */
  formatValid: boolean;
  verdict: Verdict;
  verdictLabel: Bilingual;
  /** `null` when the verdict is `invalid`. */
  decoded: Decoded | null;
  /** Everything that is not a plain pass: errors, warnings and informational notes. */
  flags: Check[];
  /** Every check that ran, including passes. */
  checks: Check[];
  /** Always present. Show it to your users. */
  disclaimer: Bilingual;
}

export interface ValidateOptions {
  /** Date of birth: `Date`, `YYYY-MM-DD`, `DD/MM/YYYY` (Bengali digits ok) or a bare year. */
  dob?: string | Date;
  /** Override "today" (for tests). */
  now?: Date;
  /** Treat the unverified 10-digit heuristics (leading zero, repeated digit, Luhn) as `suspicious`. Default false. */
  strict10?: boolean;
}

export function validateNID(number: string, options?: ValidateOptions): ValidationResult;
export function normalizeNID(input: string): string;
export function luhnCheck(digits: string): boolean;
export function parseDob(value: string | Date | null | undefined):
  | null
  | { error: true }
  | { year: number; month?: number; day?: number };

export const DISCLAIMER: Readonly<Bilingual>;
export const VERDICTS: Readonly<Record<Verdict, Bilingual>>;
export const GEO_SOURCE: Readonly<{ name: string; url: string; upstream: string; counts: { divisions: number; districts: number; upazilas: number } }>;

export default validateNID;
