<p align="center"><img src="assets/banner.png" alt="BD NID Validator: offline format checks for 10, 13 and 17 digit Bangladesh NID numbers" width="100%"></p>

<p align="center">
  <a href="https://github.com/imtiazcyou/bd-nid-validator/actions/workflows/ci-pages.yml"><img alt="CI" src="https://github.com/imtiazcyou/bd-nid-validator/actions/workflows/ci-pages.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue.svg"></a>
  <img alt="Zero dependencies" src="https://img.shields.io/badge/dependencies-0-brightgreen.svg">
  <img alt="Node 18+" src="https://img.shields.io/badge/node-%E2%89%A518-339933.svg">
  <img alt="ESM + CJS + types" src="https://img.shields.io/badge/ESM%20%C2%B7%20CJS%20%C2%B7%20types-included-informational.svg">
  <a href="https://imtiazcyou.github.io/bd-nid-validator/"><img alt="Live demo" src="https://img.shields.io/badge/demo-live-4da3ff.svg"></a>
</p>

# BD NID Validator

**An offline format and plausibility check for Bangladesh National ID numbers (10, 13 and 17 digits), in Bengali and English.**
Zero dependencies. ESM, CommonJS and TypeScript types. [Live demo →](https://imtiazcyou.github.io/bd-nid-validator/)

> ## ⚠️ Read this first: what this tool is not
>
> - It is a **format check only**. It looks at the structure of the number itself and nothing else.
> - It **never contacts** the Bangladesh Election Commission, the NID server, Porichoy or any other identity or verification service. The library contains **no network calls at all** (a test enforces this).
> - It **cannot** tell you whether an NID is genuine, registered or active, and it never says so. Its only verdicts are **`valid_format`**, **`suspicious`** and **`invalid`**.
> - Only institutions authorized by the Bangladesh Election Commission can confirm that an NID is genuine. If you need that, use their official channels.
> - A `valid_format` result is not proof of anything: anyone can write a number with a valid structure.
>
> The tool exists to help developers validate form input and screen for obvious typos and impossible numbers. Do not use it to impersonate anyone, and never use a number that is not yours.

## Why

Sign-up, KYC-lite and delivery forms in Bangladesh all ask for an NID number, and a lot of bad input gets through: a missing digit, a number from another field, Bengali digits that fail a naive `\d{10}` regex, or a birth year that contradicts the date of birth in the same form. This package catches those cases offline, in the browser or on the server, and explains *why* in both languages so you can show a useful message.

## Quick start

```bash
npm install bd-nid-validator
```

> The package is npm-ready but **not yet published to npm**. Until then install from GitHub:
> `npm install github:imtiazcyou/bd-nid-validator`

```js
import { validateNID } from 'bd-nid-validator';          // ESM
// const { validateNID } = require('bd-nid-validator');   // CommonJS

const r = validateNID('১৯৯০২৬১১৪০৫০০০০০০', { dob: '1990-05-17' });

r.verdict;              // 'valid_format'
r.normalized;           // '19902611405000000'
r.decoded.birthYear;    // 1990
r.decoded.district;     // { code: '26', en: 'Dhaka', bn: 'ঢাকা' }
r.decoded.upazila;      // { code: '14', en: 'Dhamrai', bn: 'ধামরাই' }
r.disclaimer.en;        // always show this to your users
```

(The number above is synthetic, built from the documented layout with a placeholder serial. It does not belong to anyone.)

## Usage

### Result shape

```ts
validateNID(number: string, options?: { dob?: string | Date; now?: Date; strict10?: boolean }): {
  input: string;            // exactly what you passed
  normalized: string;       // ASCII digits only
  length: number;
  formatValid: boolean;     // false only when verdict === 'invalid'
  verdict: 'valid_format' | 'suspicious' | 'invalid';
  verdictLabel: { en: string; bn: string };
  decoded: Decoded | null;  // birth year, district/division/upazila (bn + en), RMO, union, serial, digit segments
  flags: Check[];           // everything that is not a plain pass: errors, warnings, info notes
  checks: Check[];          // every check that ran, including passes
  disclaimer: { en: string; bn: string };
}
// Check = { code: string; severity: 'error' | 'warn' | 'info' | 'pass'; message: { en: string; bn: string } }
```

`error` makes a number **invalid**, `warn` makes it **suspicious**, `info` is a note, `pass` is a check that succeeded.

### Examples

```js
// Birth year does not match the date of birth: suspicious
validateNID('19902611405000000', { dob: '1994-01-02' });
// verdict: 'suspicious'
// flags[0]: { code: 'birth_year_mismatch', severity: 'warn',
//             message: { en: 'The number encodes birth year 1990, but the date of birth given is in 1994.', bn: '…' } }

// District code that is not a BBS district: suspicious
validateNID('19909911405000000'); // flags include { code: 'unknown_district', severity: 'warn', … }

// Wrong length: invalid
validateNID('12345');             // verdict: 'invalid', flags[0].code === 'bad_length', decoded === null

// 13-digit legacy number: no birth year to compare, said so explicitly
validateNID('2611405000000', { dob: '1990-05-17' }); // verdict 'valid_format', flags: legacy_13_digit, dob_not_checkable

// Bengali digits, spaces and hyphens are normalised
validateNID('১৯৯০ ২৬ ১ ১৪ ০৫ ০০০০০০').normalized; // '19902611405000000'
```

Also exported: `normalizeNID`, `luhnCheck`, `parseDob`, `DISCLAIMER`, `VERDICTS`, `GEO_SOURCE`. Full types are in [`dist/index.d.ts`](src/index.d.ts).

### Options

| Option | Meaning |
|---|---|
| `dob` | Date of birth (`'YYYY-MM-DD'`, `'DD/MM/YYYY'`, Bengali digits, a `Date`, or a bare year) to compare with a 17-digit number's birth year. |
| `now` | Override "today" (for tests). |
| `strict10` | Make the unconfirmed 10-digit heuristics (leading zero, repeated digit, Luhn) count as `suspicious`. Default `false`, see below. |

## How the checks work

The layout of the older NID numbers is public. A 17-digit number is:

```
YYYY  DD  R  UU  WW  SSSSSS
 │     │   │  │   │   └─ serial number
 │     │   │  │   └───── union / ward code
 │     │   │  └───────── upazila (or thana) code
 │     │   └──────────── RMO area type: 1 rural, 2 pourashava, 3 outside pourashava,
 │     │                               4 other, 5 cantonment, 9 city corporation
 │     └──────────────── district code (BBS geocode, e.g. Dhaka = 26)
 └────────────────────── birth year
```

A 13-digit number is the same without the leading `YYYY`. The 10-digit smart-card number is nine random digits plus a check digit and encodes nothing about birth year or place.

| Check | Applies to | Effect | Confidence |
|---|---|---|---|
| Length 10 / 13 / 17, digits only | all | **invalid** | certain |
| Birth year = year of the date of birth you give | 17 | **suspicious** | high |
| Birth year not in the future, not before 1900 | 17 | **suspicious** | common sense |
| District code is one of the 64 BBS district codes | 13, 17 | **suspicious** | high |
| RMO digit is 1, 2, 3, 4, 5 or 9 | 13, 17 | **suspicious** | medium-high |
| Upazila code exists in that district (rural / pourashava / outside-pourashava areas) | 13, 17 | **suspicious** | medium-high |
| Upazila code in city-corporation, cantonment or "other" areas | 13, 17 | info only | low: these areas can use thana codes we do not have |
| Leading zero, all-same digits, Luhn check digit | 10 | info only (`strict10` → suspicious) | unconfirmed: described in published sources but not tested against issued numbers |

**Verified vs. informational.** The structure of the 13/17-digit numbers (birth-year prefix, BBS district code, RMO digit, upazila code) is described consistently by several independent sources and is the basis for the `suspicious` flags. The 10-digit smart-card rules come from government papers describing the design of the number scheme, but I could not confirm them against issued numbers, so they are informational unless you opt in. Where a rule might not hold for every real number (city areas, new upazilas), the tool says so instead of hard-failing.

The full table with sources and caveats is in [docs/RULES.md](docs/RULES.md). Main sources:

1. Cabinet Division (CRVS), [*Uniquely identifying every citizen by integrating ID systems*](http://crvs.gov.bd/assets/pdf/Keynote-paper-1.1_Mukut_Ashfaque_Formated.pdf): 10-digit UID, 9 random digits + Luhn check digit.
2. NID Wing DG, [*Service delivery through National Identity System in Bangladesh*](https://ndcjournal.ndc.gov.bd/ndcj/index.php/ndcj/article/download/226/203), NDC Journal: 13-digit layout and the 10-digit number.
3. Jagonews24, [*জেনে নিন জাতীয় পরিচয়পত্রের নম্বরে আপনার কি তথ্য রয়েছে?*](https://www.jagonews24.com/feature/article/415693): 17-digit layout, district codes, RMO codes.
4. Daffodil International University, [*Two-step verification system of National ID*](http://dspace.daffodilvarsity.edu.bd:8080/bitstream/handle/20.500.11948/908/Two%20-%20Step%20Verification%20System%20Of%20National%20Id.pdf?isAllowed=y&sequence=1) (2013).
5. [Bangladesh Geo API](https://github.com/imtiazcyou/bangladesh-geo-api): the 8 / 64 / 495 divisions, districts and upazilas (BBS geocodes via UN OCHA, CC BY-IGO).

### Known limitations

- Upazilas created after the BBS codes used here (for example the five approved in May 2026) are not in the table, so a number from one of them may be flagged `suspicious`.
- City-corporation and cantonment numbers use thana-style codes, so their upazila part is not matched.
- A well-formed number can still be made up, and a real number can look odd because of a data-entry quirk. Treat `suspicious` as "look closer", not as a conclusion.

## Live demo

**https://imtiazcyou.github.io/bd-nid-validator/**: NID and date-of-birth inputs, instant verdict, colour-coded digit breakdown, decoded names, the reasons, an English / বাংলা toggle and a permanent disclaimer. Everything runs in your browser; nothing is sent or stored. The demo's example buttons use synthetic numbers.

<p align="center"><img src="assets/demo-screenshot.png" alt="Screenshot of the live demo showing a Suspicious verdict for a birth-year mismatch" width="820"></p>

## Development

```bash
npm run build   # dist/ (ESM + CJS + types) and _site/ (the demo)
npm test        # node --test, nothing to install
npm run build:geo   # maintainers: refresh the geocode table from Bangladesh Geo API
```

CI runs the tests on Node 18, 20 and 22, then deploys the demo to GitHub Pages ([workflow](.github/workflows/ci-pages.yml)). The banner is generated by [`scripts/make-banner.py`](scripts/make-banner.py).

## Contributing

Issues and pull requests are welcome, within the scope boundaries in [CONTRIBUTING.md](CONTRIBUTING.md): offline only, format and plausibility only, no fraud tooling, and rules need sources. **Never paste a real person's NID** anywhere in this repository.

## License

[MIT](LICENSE) © 2026 Md Imtiaz. Geocode data attribution in [NOTICE.md](NOTICE.md). Not affiliated with the Bangladesh Election Commission or any government body.
