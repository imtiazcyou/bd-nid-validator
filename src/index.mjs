// bd-nid-validator: offline FORMAT / PLAUSIBILITY checks for Bangladesh NID numbers.
//
// This module never touches the network and never contacts the Election Commission or any
// verification service. It looks only at the structure of the number. It cannot say whether an
// NID is genuine, registered or active, and it never claims to.
import { GEO } from './geo.mjs';

export const DISCLAIMER = Object.freeze({
  en: 'Format check only. This result says nothing about whether an NID is genuine, registered or active. Only institutions authorized by the Bangladesh Election Commission can confirm that.',
  bn: 'এটি শুধুই ফরম্যাট যাচাই। কোনো এনআইডি আসল, নিবন্ধিত বা সক্রিয় কিনা, এই ফলাফল তা জানায় না। সেটি নিশ্চিত করতে পারে শুধু বাংলাদেশ নির্বাচন কমিশন কর্তৃক অনুমোদিত প্রতিষ্ঠান।',
});

export const VERDICTS = Object.freeze({
  valid_format: Object.freeze({ en: 'Valid format', bn: 'ফরম্যাট সঠিক' }),
  suspicious: Object.freeze({ en: 'Suspicious', bn: 'সন্দেহজনক' }),
  invalid: Object.freeze({ en: 'Invalid', bn: 'অবৈধ ফরম্যাট' }),
});

export const GEO_SOURCE = Object.freeze({ ...GEO.source });

// ---- lookup tables (built once) -------------------------------------------------------------
const DIVISIONS = new Map(GEO.divisions.map(([code, en, bn]) => [code, { code, en, bn }]));
const DISTRICTS = new Map(GEO.districts.map(([code, divisionCode, en, bn]) => [code, { code, divisionCode, en, bn }]));
const UPAZILAS = new Map(GEO.upazilas.map(([d, code, en, bn]) => [d + code, { districtCode: d, code, en, bn }]));

// RMO = Rural / Municipality / Other: the single digit after the district code.
const RMO = {
  1: { en: 'Rural area', bn: 'পল্লী এলাকা' },
  2: { en: 'Pourashava (municipality)', bn: 'পৌরসভা' },
  3: { en: 'Outside pourashava (upazila area)', bn: 'পৌরসভার বাইরের এলাকা' },
  4: { en: 'Other', bn: 'অন্যান্য' },
  5: { en: 'Cantonment', bn: 'সেনানিবাস' },
  9: { en: 'City corporation', bn: 'সিটি কর্পোরেশন' },
};

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
const toBn = (v) => String(v).replace(/\d/g, (d) => BN_DIGITS[d]);

/** Normalize an NID string: Bengali / Arabic-Indic digits to ASCII; strip spaces, hyphens, zero-width marks. */
export function normalizeNID(input) {
  if (typeof input !== 'string') return '';
  return input
    .normalize('NFKC')
    .replace(/[\u09E6-\u09EF]/g, (c) => String(c.charCodeAt(0) - 0x09e6))
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .replace(/[\s\-\u200B-\u200D\u2060\uFEFF]/g, '');
}

/** Standard Luhn (mod 10) check over all digits, last digit being the check digit. */
export function luhnCheck(digits) {
  if (!/^\d+$/.test(digits)) return false;
  let sum = 0;
  let dbl = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48;
    if (dbl) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

/** Parse a date of birth: Date, "YYYY-MM-DD", "DD/MM/YYYY", "DD-MM-YYYY", Bengali digits, or a bare year. */
export function parseDob(value) {
  if (value === undefined || value === null || value === '') return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return { error: true };
    return { year: value.getFullYear(), month: value.getMonth() + 1, day: value.getDate() };
  }
  if (typeof value !== 'string') return { error: true };
  // Convert digits only; keep the separators so the date shape can be recognised.
  const s = value.normalize('NFKC').trim()
    .replace(/[\u09E6-\u09EF]/g, (c) => String(c.charCodeAt(0) - 0x09e6))
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660));
  if (/^\d{4}$/.test(s)) return { year: +s };
  let y, mo, d, m;
  if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s))) { d = +m[1]; mo = +m[2]; y = +m[3]; }
  else return { error: true };
  const t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return { error: true };
  return { year: y, month: mo, day: d };
}

const msg = (en, bn) => ({ en, bn });

/**
 * Validate the FORMAT / PLAUSIBILITY of a Bangladesh NID number. Pure and offline.
 *
 * @param {string} number  The NID as text (10, 13 or 17 digits; Bengali digits, spaces and hyphens are fine).
 * @param {object} [options]
 * @param {string|Date} [options.dob]     Date of birth to compare with the birth year of a 17-digit number.
 * @param {Date}        [options.now]     "Today", for deterministic tests.
 * @param {boolean}     [options.strict10] Treat the unverified 10-digit heuristics (leading zero, repeated digit, Luhn) as 'suspicious'.
 */
export function validateNID(number, options = {}) {
  const { dob, now = new Date(), strict10 = false } = options || {};
  const checks = [];
  const add = (code, severity, message, extra) => checks.push({ code, severity, message, ...(extra || {}) });

  const result = (normalized, decoded) => {
    const hasError = checks.some((c) => c.severity === 'error');
    const hasWarn = checks.some((c) => c.severity === 'warn');
    const verdict = hasError ? 'invalid' : hasWarn ? 'suspicious' : 'valid_format';
    return {
      input: typeof number === 'string' ? number : String(number),
      normalized,
      length: normalized.length,
      formatValid: !hasError,
      verdict,
      verdictLabel: VERDICTS[verdict],
      decoded: hasError ? null : decoded,
      flags: checks.filter((c) => c.severity !== 'pass'),
      checks,
      disclaimer: DISCLAIMER,
    };
  };

  if (typeof number !== 'string') {
    add('invalid_type', 'error', msg('Pass the NID as a string. JavaScript numbers lose digits and leading zeros.', 'এনআইডি স্ট্রিং (টেক্সট) হিসেবে দিন। সংখ্যা হিসেবে দিলে অঙ্ক বা শুরুর শূন্য হারিয়ে যেতে পারে।'));
    return result('', null);
  }
  const normalized = normalizeNID(number);
  if (normalized === '') {
    add('empty', 'error', msg('No number was entered.', 'কোনো নম্বর দেওয়া হয়নি।'));
    return result(normalized, null);
  }
  if (!/^\d+$/.test(normalized)) {
    add('non_digit', 'error', msg('An NID contains only digits (0-9 or ০-৯). Spaces and hyphens are ignored.', 'এনআইডিতে শুধু অঙ্ক (0-9 বা ০-৯) থাকে। স্পেস ও হাইফেন বাদ দেওয়া হয়।'));
    return result(normalized, null);
  }
  const len = normalized.length;
  if (len !== 10 && len !== 13 && len !== 17) {
    add('bad_length', 'error', msg(`The number has ${len} digits. Accepted lengths are 10, 13 and 17.`, `নম্বরটিতে ${toBn(len)}টি অঙ্ক আছে। গ্রহণযোগ্য দৈর্ঘ্য ১০, ১৩ বা ১৭।`));
    return result(normalized, null);
  }
  add('length_ok', 'pass', msg(`${len} digits: a known NID length.`, `${toBn(len)} অঙ্ক: পরিচিত এনআইডি দৈর্ঘ্য।`));

  // ---- DOB handling ------------------------------------------------------------------------
  const parsedDob = parseDob(dob);
  const nowYear = now.getFullYear();
  if (parsedDob && parsedDob.error) {
    add('dob_unreadable', 'info', msg('The date of birth could not be read (use YYYY-MM-DD or DD/MM/YYYY). It was not compared.', 'জন্মতারিখ পড়া যায়নি (YYYY-MM-DD বা DD/MM/YYYY ব্যবহার করুন)। তাই তুলনা করা হয়নি।'));
  }
  const dobYear = parsedDob && !parsedDob.error ? parsedDob.year : null;
  if (dobYear !== null) {
    const future = parsedDob.month
      ? new Date(parsedDob.year, parsedDob.month - 1, parsedDob.day) > now
      : parsedDob.year > nowYear;
    if (future) add('dob_in_future', 'warn', msg('The date of birth is in the future.', 'জন্মতারিখ ভবিষ্যতের।'));
  }

  // ---- 10-digit smart-card number ------------------------------------------------------------
  if (len === 10) {
    const decoded = {
      format: '10-digit',
      birthYear: null,
      checkDigit: normalized[9],
      segments: [
        { key: 'random', digits: normalized.slice(0, 9) },
        { key: 'checkDigit', digits: normalized[9] },
      ],
    };
    add('smartcard_no_geo', 'info', msg('10-digit smart-card numbers carry no birth year or location, so only length, leading digit and check digit can be examined.', '১০ অঙ্কের স্মার্ট কার্ড নম্বরে জন্মসাল বা এলাকার তথ্য থাকে না। তাই শুধু দৈর্ঘ্য, প্রথম অঙ্ক ও চেক ডিজিট দেখা যায়।'));
    if (parsedDob && !parsedDob.error) {
      add('dob_not_checkable', 'info', msg('A 10-digit number holds no birth year, so the date of birth could not be compared.', '১০ অঙ্কের নম্বরে জন্মসাল থাকে না, তাই জন্মতারিখ মেলানো যায়নি।'));
    }
    const heuristic = strict10 ? 'warn' : 'info';
    if (normalized[0] === '0') {
      add('smartcard_leading_zero', heuristic, msg('Smart-card numbers are reported not to start with 0 (informational: this rule is not checked against issued numbers).', 'স্মার্ট কার্ড নম্বর ০ দিয়ে শুরু হয় না বলে জানা যায় (তথ্যমূলক: ইস্যু করা নম্বরের সাথে এই নিয়ম মিলিয়ে দেখা হয়নি)।'));
    }
    if (/^(\d)\1{9}$/.test(normalized)) {
      add('smartcard_repeated_digit', heuristic, msg('All ten digits are identical, which the number scheme is reported to exclude (informational: unconfirmed).', 'দশটি অঙ্কই এক, যা নম্বর পদ্ধতিতে বাদ দেওয়া হয় বলে জানা যায় (তথ্যমূলক: নিশ্চিত করা হয়নি)।'));
    }
    if (luhnCheck(normalized)) {
      add('smartcard_luhn_ok', 'pass', msg('The last digit is consistent with a Luhn check digit (informational: not checked against issued numbers).', 'শেষ অঙ্কটি লুন (Luhn) চেক ডিজিটের সাথে সামঞ্জস্যপূর্ণ (তথ্যমূলক: ইস্যু করা নম্বরের সাথে মিলিয়ে দেখা হয়নি)।'));
    } else {
      add('smartcard_luhn_mismatch', heuristic, msg('The last digit does not match a Luhn check digit. Published sources describe the last digit as a checksum (Luhn), but this was not checked against issued numbers, so it is informational by default.', 'শেষ অঙ্কটি লুন (Luhn) চেক ডিজিটের সাথে মেলে না। প্রকাশিত সূত্রে শেষ অঙ্ককে চেকসাম (Luhn) বলা হয়েছে, কিন্তু ইস্যু করা নম্বরের সাথে মিলিয়ে দেখা হয়নি, তাই ডিফল্টভাবে এটি তথ্যমূলক।'));
    }
    return result(normalized, decoded);
  }

  // ---- 13- and 17-digit numbers --------------------------------------------------------------
  const has17 = len === 17;
  const year = has17 ? normalized.slice(0, 4) : null;
  const body = has17 ? normalized.slice(4) : normalized;
  const districtCode = body.slice(0, 2);
  const rmoCode = body[2];
  const upazilaCode = body.slice(3, 5);
  const unionCode = body.slice(5, 7);
  const serial = body.slice(7, 13);

  const segments = [];
  if (has17) segments.push({ key: 'birthYear', digits: year });
  segments.push(
    { key: 'district', digits: districtCode },
    { key: 'rmo', digits: rmoCode },
    { key: 'upazila', digits: upazilaCode },
    { key: 'union', digits: unionCode },
    { key: 'serial', digits: serial },
  );

  const decoded = {
    format: has17 ? '17-digit' : '13-digit',
    birthYear: has17 ? +year : null,
    districtCode,
    district: null,
    division: null,
    rmoCode,
    rmo: null,
    upazilaCode,
    upazila: null,
    unionCode,
    serial,
    segments,
  };

  // Birth year (17-digit only).
  if (has17) {
    const y = +year;
    if (y > nowYear) {
      add('future_birth_year', 'warn', msg(`The encoded birth year ${y} is in the future.`, `নম্বরে থাকা জন্মসাল ${toBn(y)} ভবিষ্যতের।`));
    } else if (y < 1900) {
      add('implausible_birth_year', 'warn', msg(`The encoded birth year ${y} is implausibly early.`, `নম্বরে থাকা জন্মসাল ${toBn(y)} অসম্ভব রকম পুরনো।`));
    } else if (dobYear === null && !(parsedDob && parsedDob.error)) {
      add('birth_year_decoded', 'info', msg(`Encoded birth year: ${y}. Enter a date of birth to compare it.`, `নম্বরে থাকা জন্মসাল: ${toBn(y)}। মেলাতে জন্মতারিখ দিন।`));
    }
    if (dobYear !== null) {
      if (dobYear !== y) {
        add('birth_year_mismatch', 'warn', msg(`The number encodes birth year ${y}, but the date of birth given is in ${dobYear}.`, `নম্বরে জন্মসাল ${toBn(y)}, কিন্তু দেওয়া জন্মতারিখের সাল ${toBn(dobYear)}।`));
      } else {
        add('birth_year_match', 'pass', msg(`The encoded birth year (${y}) matches the date of birth given.`, `নম্বরে থাকা জন্মসাল (${toBn(y)}) দেওয়া জন্মতারিখের সাথে মিলেছে।`));
      }
    }
  } else {
    add('legacy_13_digit', 'info', msg('A 13-digit number is the older layout without the 4-digit birth-year prefix, so the birth year cannot be checked.', '১৩ অঙ্কের নম্বর হলো পুরনো ধরন, যাতে ৪ অঙ্কের জন্মসাল থাকে না। তাই জন্মসাল মেলানো যায় না।'));
    if (parsedDob && !parsedDob.error) {
      add('dob_not_checkable', 'info', msg('A 13-digit number holds no birth year, so the date of birth could not be compared.', '১৩ অঙ্কের নম্বরে জন্মসাল থাকে না, তাই জন্মতারিখ মেলানো যায়নি।'));
    }
  }

  // District (BBS code) and division.
  const district = DISTRICTS.get(districtCode);
  if (district) {
    decoded.district = { code: district.code, en: district.en, bn: district.bn };
    const division = DIVISIONS.get(district.divisionCode);
    if (division) decoded.division = { code: division.code, en: division.en, bn: division.bn };
    add('district_ok', 'pass', msg(`District code ${districtCode} is a valid BBS district code: ${district.en}.`, `জেলা কোড ${toBn(districtCode)} একটি বৈধ বিবিএস জেলা কোড: ${district.bn}।`));
  } else {
    add('unknown_district', 'warn', msg(`District code ${districtCode} does not match any BBS district code.`, `জেলা কোড ${toBn(districtCode)} কোনো বিবিএস জেলা কোডের সাথে মেলে না।`));
  }

  // RMO digit.
  const rmo = RMO[rmoCode];
  if (rmo) {
    decoded.rmo = { code: rmoCode, en: rmo.en, bn: rmo.bn };
    add('rmo_ok', 'pass', msg(`Area-type digit ${rmoCode} is a known RMO code: ${rmo.en}.`, `এলাকার ধরনের অঙ্ক ${toBn(rmoCode)} একটি পরিচিত আরএমও কোড: ${rmo.bn}।`));
  } else {
    add('unknown_rmo', 'warn', msg(`Area-type (RMO) digit ${rmoCode} is not one of the documented codes (1, 2, 3, 4, 5, 9).`, `এলাকার ধরনের (আরএমও) অঙ্ক ${toBn(rmoCode)} নথিভুক্ত কোডগুলোর (১, ২, ৩, ৪, ৫, ৯) মধ্যে নেই।`));
  }

  // Upazila (only meaningful once the district is known).
  if (district) {
    const upazila = UPAZILAS.get(districtCode + upazilaCode);
    if (upazila) {
      decoded.upazila = { code: upazila.code, en: upazila.en, bn: upazila.bn };
      add('upazila_ok', 'pass', msg(`Upazila code ${upazilaCode} exists in ${district.en}: ${upazila.en}.`, `উপজেলা কোড ${toBn(upazilaCode)} ${district.bn} জেলায় আছে: ${upazila.bn}।`));
    } else if (rmoCode === '1' || rmoCode === '2' || rmoCode === '3') {
      add('unknown_upazila', 'warn', msg(`No upazila with code ${upazilaCode} exists in ${district.en}.`, `${district.bn} জেলায় ${toBn(upazilaCode)} কোডের কোনো উপজেলা নেই।`));
    } else {
      add('upazila_unchecked', 'info', msg(`Area type ${rmoCode} (${rmo ? rmo.en : 'unknown'}) can use thana or cantonment codes that are not in the upazila dataset, so code ${upazilaCode} was not matched.`, `এলাকার ধরন ${toBn(rmoCode)} (${rmo ? rmo.bn : 'অজানা'}) থানা বা সেনানিবাস কোড ব্যবহার করতে পারে, যা উপজেলা ডেটাসেটে নেই। তাই কোড ${toBn(upazilaCode)} মেলানো হয়নি।`));
    }
  }

  if (serial === '000000') {
    add('placeholder_serial', 'info', msg('The serial part is 000000, which looks like a placeholder.', 'সিরিয়াল অংশ ০০০০০০, যা প্লেসহোল্ডারের মতো দেখায়।'));
  }

  return result(normalized, decoded);
}

export default validateNID;
