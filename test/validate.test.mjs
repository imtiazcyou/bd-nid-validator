import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { validateNID, normalizeNID, luhnCheck, parseDob, DISCLAIMER, VERDICTS } from '../dist/index.mjs';
import * as esm from '../dist/index.mjs';
import { nid17, nid13, nid10, toBengaliDigits } from './helpers.mjs';

const require = createRequire(import.meta.url);
const cjs = require('../dist/index.cjs');
const NOW = new Date('2026-12-06T12:00:00Z');
const codes = (r) => r.flags.map((f) => f.code);

// ---------------------------------------------------------------- valid format
test('17-digit number with matching date of birth: valid format and decoded names', () => {
  const r = validateNID(nid17(), { dob: '1990-05-17', now: NOW });
  assert.equal(r.verdict, 'valid_format');
  assert.equal(r.formatValid, true);
  assert.equal(r.length, 17);
  assert.equal(r.decoded.format, '17-digit');
  assert.equal(r.decoded.birthYear, 1990);
  assert.deepEqual(r.decoded.district, { code: '26', en: 'Dhaka', bn: 'ঢাকা' });
  assert.deepEqual(r.decoded.division, { code: '30', en: 'Dhaka', bn: 'ঢাকা' });
  assert.deepEqual(r.decoded.upazila, { code: '14', en: 'Dhamrai', bn: 'ধামরাই' });
  assert.equal(r.decoded.rmo.en, 'Rural area');
  assert.equal(r.decoded.unionCode, '05');
  assert.ok(r.checks.some((c) => c.code === 'birth_year_match' && c.severity === 'pass'));
  assert.ok(!codes(r).includes('birth_year_mismatch'));
});

test('segments cover the whole number in order', () => {
  const r = validateNID(nid17(), { now: NOW });
  assert.equal(r.decoded.segments.map((s) => s.digits).join(''), nid17());
  assert.deepEqual(r.decoded.segments.map((s) => s.key), ['birthYear', 'district', 'rmo', 'upazila', 'union', 'serial']);
});

test('another district resolves (Jashore Sadar, Khulna division)', () => {
  const r = validateNID(nid17({ year: 1985, district: '41', rmo: '2', upazila: '47' }), { now: NOW });
  assert.equal(r.verdict, 'valid_format');
  assert.equal(r.decoded.district.en, 'Jashore');
  assert.equal(r.decoded.division.en, 'Khulna');
  assert.equal(r.decoded.upazila.en, 'Jashore Sadar');
});

test('without a date of birth the birth year is only reported (informational)', () => {
  const r = validateNID(nid17(), { now: NOW });
  assert.equal(r.verdict, 'valid_format');
  assert.ok(codes(r).includes('birth_year_decoded'));
});

// ---------------------------------------------------------------- year mismatch
test('birth year differs from date of birth: suspicious', () => {
  const r = validateNID(nid17({ year: 1990 }), { dob: '1994-01-02', now: NOW });
  assert.equal(r.verdict, 'suspicious');
  assert.equal(r.formatValid, true);
  assert.ok(codes(r).includes('birth_year_mismatch'));
  const f = r.flags.find((x) => x.code === 'birth_year_mismatch');
  assert.match(f.message.en, /1990/);
  assert.match(f.message.en, /1994/);
  assert.match(f.message.bn, /১৯৯০/);
});

// ---------------------------------------------------------------- geocode
test('unknown district code: suspicious', () => {
  for (const district of ['00', '02', '99']) {
    const r = validateNID(nid17({ district }), { now: NOW });
    assert.equal(r.verdict, 'suspicious', district);
    assert.ok(codes(r).includes('unknown_district'), district);
    assert.equal(r.decoded.district, null);
    assert.equal(r.decoded.division, null);
  }
});

test('unknown upazila in a real district (rural area): suspicious', () => {
  const r = validateNID(nid17({ district: '26', rmo: '1', upazila: '99' }), { now: NOW });
  assert.equal(r.verdict, 'suspicious');
  assert.ok(codes(r).includes('unknown_upazila'));
  assert.equal(r.decoded.district.en, 'Dhaka');
  assert.equal(r.decoded.upazila, null);
});

test('city-corporation numbers use thana codes: upazila match is informational only', () => {
  const r = validateNID(nid17({ district: '26', rmo: '9', upazila: '99' }), { now: NOW });
  assert.equal(r.verdict, 'valid_format');
  assert.ok(codes(r).includes('upazila_unchecked'));
  assert.ok(!codes(r).includes('unknown_upazila'));
  assert.equal(r.decoded.rmo.en, 'City corporation');
});

test('unknown RMO digit: suspicious', () => {
  const r = validateNID(nid17({ rmo: '7' }), { now: NOW });
  assert.equal(r.verdict, 'suspicious');
  assert.ok(codes(r).includes('unknown_rmo'));
});

test('implausible birth years: suspicious', () => {
  assert.ok(codes(validateNID(nid17({ year: 2031 }), { now: NOW })).includes('future_birth_year'));
  assert.equal(validateNID(nid17({ year: 2031 }), { now: NOW }).verdict, 'suspicious');
  assert.ok(codes(validateNID(nid17({ year: 1850 }), { now: NOW })).includes('implausible_birth_year'));
});

test('date of birth in the future: suspicious', () => {
  const r = validateNID(nid17({ year: 2030 }), { dob: '2030-01-01', now: NOW });
  assert.ok(codes(r).includes('dob_in_future'));
  assert.equal(r.verdict, 'suspicious');
});

// ---------------------------------------------------------------- invalid
test('wrong lengths are invalid and decode nothing', () => {
  for (const n of ['1', '123456789', '12345678901', '123456789012', '12345678901234', '1990261140500000', '199026114050000000']) {
    const r = validateNID(n, { now: NOW });
    assert.equal(r.verdict, 'invalid', n);
    assert.equal(r.formatValid, false, n);
    assert.equal(r.decoded, null, n);
    assert.ok(codes(r).includes('bad_length'), n);
  }
});

test('non-digits and empty input are invalid', () => {
  assert.ok(codes(validateNID('1990261140500000A', { now: NOW })).includes('non_digit'));
  assert.equal(validateNID('1990261140500000A', { now: NOW }).verdict, 'invalid');
  assert.equal(validateNID('', { now: NOW }).verdict, 'invalid');
  assert.ok(codes(validateNID('   ', { now: NOW })).includes('empty'));
});

test('non-string input is invalid (numbers lose digits)', () => {
  const r = validateNID(19902611405000000, { now: NOW });
  assert.equal(r.verdict, 'invalid');
  assert.ok(codes(r).includes('invalid_type'));
  assert.equal(validateNID(null).verdict, 'invalid');
});

// ---------------------------------------------------------------- normalisation
test('Bengali digits, spaces and hyphens are normalised', () => {
  const bn = toBengaliDigits(nid17());
  const r = validateNID(bn, { dob: toBengaliDigits('1990-05-17'), now: NOW });
  assert.equal(r.normalized, nid17());
  assert.equal(r.input, bn);
  assert.equal(r.verdict, 'valid_format');
  const spaced = validateNID('1990 26 1 14 05 000000', { now: NOW });
  assert.equal(spaced.normalized, nid17());
  assert.equal(validateNID('1990-2611-4050-00000'.replace(/-/g, ' - '), { now: NOW }).normalized, nid17());
  assert.equal(normalizeNID(' ০১২ ৩৪৫-৬৭৮৯ '), '0123456789');
});

test('Bengali digit year mismatch still detected', () => {
  const r = validateNID(toBengaliDigits(nid17({ year: 1988 })), { dob: '১৯৯২-০৩-০৪', now: NOW });
  assert.ok(codes(r).includes('birth_year_mismatch'));
});

// ---------------------------------------------------------------- 13 digit
test('13-digit legacy number: decoded without birth year; dob cannot be compared', () => {
  const r = validateNID(nid13(), { dob: '1990-05-17', now: NOW });
  assert.equal(r.length, 13);
  assert.equal(r.verdict, 'valid_format');
  assert.equal(r.decoded.format, '13-digit');
  assert.equal(r.decoded.birthYear, null);
  assert.equal(r.decoded.district.en, 'Dhaka');
  assert.equal(r.decoded.upazila.en, 'Dhamrai');
  assert.ok(codes(r).includes('legacy_13_digit'));
  assert.ok(codes(r).includes('dob_not_checkable'));
  assert.ok(!codes(r).includes('birth_year_mismatch'));
});

test('13-digit number with an unknown district is suspicious', () => {
  assert.equal(validateNID(nid13({ district: '99' }), { now: NOW }).verdict, 'suspicious');
});

// ---------------------------------------------------------------- 10 digit
test('10-digit number: valid format, no geocode, Luhn recorded', () => {
  const n = nid10('123456789');
  assert.ok(luhnCheck(n));
  const r = validateNID(n, { dob: '1990-05-17', now: NOW });
  assert.equal(r.verdict, 'valid_format');
  assert.equal(r.decoded.format, '10-digit');
  assert.equal(r.decoded.birthYear, null);
  assert.equal(r.decoded.checkDigit, n[9]);
  assert.ok(codes(r).includes('smartcard_no_geo'));
  assert.ok(codes(r).includes('dob_not_checkable'));
  assert.ok(r.checks.some((c) => c.code === 'smartcard_luhn_ok'));
});

test('10-digit Luhn mismatch is informational by default, suspicious with strict10', () => {
  const good = nid10('123456789');
  const bad = good.slice(0, 9) + ((+good[9] + 1) % 10);
  const lenient = validateNID(bad, { now: NOW });
  assert.equal(lenient.verdict, 'valid_format');
  assert.ok(lenient.flags.some((f) => f.code === 'smartcard_luhn_mismatch' && f.severity === 'info'));
  const strict = validateNID(bad, { now: NOW, strict10: true });
  assert.equal(strict.verdict, 'suspicious');
  assert.equal(validateNID('0123456789', { now: NOW, strict10: true }).verdict, 'suspicious');
  assert.ok(codes(validateNID('0123456789', { now: NOW })).includes('smartcard_leading_zero'));
  assert.ok(codes(validateNID('2222222222', { now: NOW })).includes('smartcard_repeated_digit'));
});

// ---------------------------------------------------------------- dob parsing
test('parseDob accepts common shapes and rejects impossible dates', () => {
  assert.deepEqual(parseDob('1990-05-17'), { year: 1990, month: 5, day: 17 });
  assert.deepEqual(parseDob('17/05/1990'), { year: 1990, month: 5, day: 17 });
  assert.deepEqual(parseDob('17-5-1990'), { year: 1990, month: 5, day: 17 });
  assert.deepEqual(parseDob('১৭/০৫/১৯৯০'), { year: 1990, month: 5, day: 17 });
  assert.deepEqual(parseDob('1990'), { year: 1990 });
  assert.deepEqual(parseDob(new Date(1990, 4, 17)), { year: 1990, month: 5, day: 17 });
  assert.equal(parseDob(''), null);
  assert.equal(parseDob(undefined), null);
  assert.deepEqual(parseDob('1990-02-30'), { error: true });
  assert.deepEqual(parseDob('hello'), { error: true });
  const r = validateNID(nid17(), { dob: '1990-02-30', now: NOW });
  assert.ok(codes(r).includes('dob_unreadable'));
  assert.equal(r.verdict, 'valid_format');
});

// ---------------------------------------------------------------- ethics guardrails
test('the disclaimer is on every result and bilingual', () => {
  for (const n of [nid17(), nid13(), nid10('123456789'), '123', 'abc', '']) {
    const r = validateNID(n, { now: NOW });
    assert.equal(r.disclaimer, DISCLAIMER);
    assert.match(r.disclaimer.en, /Election Commission/);
    assert.match(r.disclaimer.bn, /নির্বাচন কমিশন/);
  }
});

test('verdicts are limited to valid_format / suspicious / invalid', () => {
  assert.deepEqual(Object.keys(VERDICTS).sort(), ['invalid', 'suspicious', 'valid_format']);
  assert.equal(VERDICTS.valid_format.en, 'Valid format');
});

test('no message or label ever claims genuine / real / registered / active / authentic', () => {
  const sample = [
    nid17(), nid17({ district: '99', rmo: '7' }), nid17({ upazila: '99' }), nid13(), nid10('123456789'),
    '0123456789', '12', 'xyz',
  ];
  const banned = /\b(genuine|real|registered|active|authentic|verified|legit)\b/i;
  for (const n of sample) {
    const r = validateNID(n, { dob: '1950-01-01', now: NOW, strict10: true });
    const text = [...r.checks.map((c) => c.message.en), ...Object.values(r.verdictLabel)].join('\n');
    assert.doesNotMatch(text, banned, n);
  }
});

test('the library is offline: no network or process APIs in the shipped code', () => {
  for (const file of ['../dist/index.mjs', '../dist/index.cjs', '../src/index.mjs']) {
    const src = readFileSync(fileURLToPath(new URL(file, import.meta.url)), 'utf8');
    assert.doesNotMatch(src, /\bfetch\s*\(|XMLHttpRequest|WebSocket|node:(http|https|net|dgram|dns|child_process|tls)|require\(['"](http|https|net|child_process)/, file);
  }
});

// ---------------------------------------------------------------- packaging / data
test('ESM and CommonJS builds behave identically', () => {
  assert.deepEqual(Object.keys(cjs).filter((k) => k !== 'default' && k !== '__esModule').sort(), Object.keys(esm).filter((k) => k !== 'default').sort());
  for (const n of [nid17(), nid13(), nid10('123456789'), 'bad', nid17({ district: '99' })]) {
    assert.deepEqual(cjs.validateNID(n, { dob: '1990-01-01', now: NOW }), esm.validateNID(n, { dob: '1990-01-01', now: NOW }));
  }
  assert.equal(cjs.default, cjs.validateNID);
});

test('geo data is complete: 8 divisions, 64 districts, 495 upazilas, all linked', () => {
  const geo = JSON.parse(readFileSync(fileURLToPath(new URL('../data/geo.json', import.meta.url)), 'utf8'));
  assert.equal(geo.divisions.length, 8);
  assert.equal(geo.districts.length, 64);
  assert.equal(geo.upazilas.length, 495);
  const dv = new Set(geo.divisions.map((d) => d[0]));
  const ds = new Set(geo.districts.map((d) => d[0]));
  assert.ok(geo.districts.every((d) => dv.has(d[1])));
  assert.ok(geo.upazilas.every((u) => ds.has(u[0]) && /^\d\d$/.test(u[1])));
  // every real upazila code resolves through the validator
  for (const [d, u] of geo.upazilas) {
    const r = validateNID(nid17({ district: d, rmo: '1', upazila: u }), { now: NOW });
    assert.ok(r.decoded.upazila, `${d}${u}`);
  }
});

test('luhnCheck basics', () => {
  assert.equal(luhnCheck('79927398713'), true);
  assert.equal(luhnCheck('79927398710'), false);
  assert.equal(luhnCheck('12a'), false);
});

test('type declarations ship with the build', () => {
  const dts = readFileSync(fileURLToPath(new URL('../dist/index.d.ts', import.meta.url)), 'utf8');
  assert.match(dts, /export function validateNID/);
  assert.match(dts, /'valid_format' \| 'suspicious' \| 'invalid'/);
});
