# Rules, evidence and confidence

Every check in `validateNID`, how sure we are about it, and what it does to the verdict.

| Check (`code`) | Applies to | Severity | Confidence / basis |
|---|---|---|---|
| `invalid_type`, `empty`, `non_digit`, `bad_length` | all | error → **invalid** | Certain. NID numbers are 10, 13 or 17 digits [1][2][3]. |
| `birth_year_mismatch` | 17-digit | warn → **suspicious** | High. The first four digits are the birth year in every description we found [3][4][8]. Real records can contain data-entry errors, which is why a mismatch is "suspicious", not "invalid". |
| `future_birth_year`, `implausible_birth_year` (before 1900) | 17-digit | warn → suspicious | Common-sense bound. |
| `dob_in_future` | any, with `dob` | warn → suspicious | Common sense. |
| `unknown_district` | 13, 17 | warn → suspicious | High. The district code is the BBS district geocode (e.g. Dhaka = 26) [3][4][5]. The 64 codes come from the Bangladesh Geo API dataset. |
| `unknown_rmo` | 13, 17 | warn → suspicious | Medium-high. Documented codes are 1 rural, 2 pourashava, 3 outside pourashava, 4 other, 5 cantonment, 9 city corporation [3][6]. |
| `unknown_upazila` | 13, 17 with RMO 1, 2 or 3 | warn → suspicious | Medium-high. The two digits after RMO are the upazila code, which matches the last two digits of the BBS upazila geocode within the district [3][5]. A worked example in a published thesis [4] is consistent with this (its upazila code resolves to the district's sadar upazila). |
| `upazila_unchecked` | 13, 17 with RMO 4, 5 or 9 | info | Low. City-corporation, cantonment and "other" areas can use thana or cantonment codes that are not upazilas, and the dataset has no thana table. We say so instead of guessing. |
| `legacy_13_digit`, `dob_not_checkable` | 13, 10 | info | A 13-digit number has no birth-year prefix. |
| `smartcard_no_geo` | 10 | info | The 10-digit smart-card number is 9 random digits plus a check digit; it encodes no birth year or place [1][2]. |
| `smartcard_leading_zero`, `smartcard_repeated_digit`, `smartcard_luhn_mismatch` | 10 | info (warn with `strict10: true`) | Unconfirmed. Sources describe a Luhn check digit, no leading 0 and no all-same-digit numbers [1][7], but we could not test them against issued numbers, so they are informational by default. |
| `placeholder_serial` | 13, 17 | info | Serial `000000` looks like a placeholder; the demo examples use it so they cannot be mistaken for real numbers. |

The verdict is **invalid** if any check is an error, otherwise **suspicious** if any is a warning, otherwise **valid_format**.
`valid_format` never means the NID exists.

## Geocode table

8 divisions, 64 districts and 495 upazilas, loaded from the [Bangladesh Geo API](https://github.com/imtiazcyou/bangladesh-geo-api)
by `scripts/build-geo.mjs` (BBS geocodes via UN OCHA COD-AB, CC BY-IGO). Upazilas created after those codes were published
are missing; a number whose upazila is new may be reported as suspicious until the table is updated. This is a known limitation.

## Sources

1. Cabinet Division, CRVS: *Uniquely identifying every citizen by integrating ID systems* (10-digit UID; 9 random digits + Luhn check digit; no leading 0; no all-same digits). http://crvs.gov.bd/assets/pdf/Keynote-paper-1.1_Mukut_Ashfaque_Formated.pdf
2. NID Wing Director General: *Service delivery through National Identity System in Bangladesh*, NDC Journal (13-digit layout; 10-digit number with a checksum digit). https://ndcjournal.ndc.gov.bd/ndcj/index.php/ndcj/article/download/226/203
3. Jagonews24: *জেনে নিন জাতীয় পরিচয়পত্রের নম্বরে আপনার কি তথ্য রয়েছে?* (17-digit layout, district code, RMO codes, Dhaka = 26). https://www.jagonews24.com/feature/article/415693
4. Daffodil International University: *Two-step verification system of National ID* (2013), section 2.2 (BYDDRTTUUSSSSSS structure). http://dspace.daffodilvarsity.edu.bd:8080/bitstream/handle/20.500.11948/908/Two%20-%20Step%20Verification%20System%20Of%20National%20Id.pdf?isAllowed=y&sequence=1
5. Bangladesh Geo API (BBS geocodes). https://github.com/imtiazcyou/bangladesh-geo-api
6. BBS Population and Housing Census 2011, World Bank microdata catalog (RMO codes 1, 2, 3, 5, 9). https://microdata.worldbank.org/index.php/catalog/1617/pdf-documentation
7. bdnews24: *Election Commission decides on 10-digit smart NID cards for Bangladesh nationals* (2015; last digit is a checksum; excluded patterns). https://bdnews24.com/bangladesh/election-commission-decides-on-10-digit-smart-nid-cards-for-bangladesh-nationals
8. TecHieASiF: *Details about National ID card Bangladesh* (2013) (17- and 13-digit layouts). https://techie-asif.blogspot.com/2013/12/national-id-card-bangladesh.html
