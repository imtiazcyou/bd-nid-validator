import { validateNID, DISCLAIMER, GEO_SOURCE } from './nid-validator.mjs';

const $ = (s) => document.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'class') n.className = v; else n.setAttribute(k, v); }
  for (const k of kids) n.append(k);
  return n;
};

const T = {
  en: {
    nav_demo: 'Live demo', nav_how: 'How it works', nav_lib: 'Library',
    notice_title: 'Format check only.',
    notice_body: 'This tool looks at the structure of a number, entirely inside your browser. It does not contact the Election Commission or any ID service, and it cannot tell you whether an NID is genuine, registered or active. Only institutions authorized by the Bangladesh Election Commission can confirm that.',
    h1: 'Check whether a Bangladesh NID number is well-formed',
    lead: "For developers and form builders: catch typos and impossible numbers early. The result is one of three verdicts about the number's structure: valid format, suspicious, or invalid.",
    demo_h: 'Live demo', demo_sub: 'Results update as you type. Nothing is sent anywhere or stored.',
    l_nid: 'NID number (10, 13 or 17 digits)', ph_nid: 'e.g. 1990 26 1 14 05 000000', h_nid: 'Bengali digits (০-৯), spaces and hyphens are fine.',
    l_dob: 'Date of birth (optional)', h_dob: 'Only 17-digit numbers contain a birth year to compare with.',
    ex_title: 'Synthetic examples', ex_note: 'These numbers are built from the documented layout with a placeholder serial. They do not belong to anyone.', clear: 'Clear',
    how_h: 'How the checks work', how_sub: 'Each rule is marked by how confident we are in it. Rules we could not confirm are informational and never make a number “suspicious” by default.',
    t_check: 'Check', t_applies: 'Applies to', t_effect: 'Effect', t_src: 'Basis',
    layout_h: 'Number layout (17 digits)', layout_note: 'A 13-digit number is the same without the leading birth year. A 10-digit smart-card number has no such structure.',
    src_h: 'Sources', lib_h: 'Use it as a library', lib_sub: 'Zero dependencies, ESM + CommonJS + TypeScript types. The geocode table is bundled, so it works offline.',
    foot1: 'MIT licensed. Geocodes from Bangladesh Geo API (BBS codes via UN OCHA, CC BY-IGO). Not affiliated with the Bangladesh Election Commission or any government body.',
    foot2: 'Please use this tool only to validate and screen input on forms you operate. Never use a number that is not yours.',
    empty: 'Enter a number on the left to see its format check.',
    v_valid_format: 'Valid format', v_suspicious: 'Suspicious', v_invalid: 'Invalid',
    vs_valid_format: 'The structure matches the known NID layout. This does not mean the NID is genuine or active.',
    vs_suspicious: 'The structure is readable, but something does not add up. See the reasons below.',
    vs_invalid: 'This is not a well-formed NID number.',
    breakdown: 'Breakdown', decoded: 'Decoded', reasons: 'Checks and reasons',
    k_type: 'Type', k_year: 'Birth year', k_div: 'Division', k_dis: 'District', k_area: 'Area type', k_upa: 'Upazila', k_union: 'Union / ward code', k_serial: 'Serial',
    unresolved: 'not resolved', none: 'not encoded',
    seg_birthYear: 'Birth year', seg_district: 'District', seg_rmo: 'Area type', seg_upazila: 'Upazila', seg_union: 'Union / ward', seg_serial: 'Serial', seg_random: 'Random digits', seg_checkDigit: 'Check digit',
    ex1: 'Valid format', ex2: 'Birth-year mismatch', ex3: 'Unknown district', ex4: '13-digit', ex5: '10-digit', ex6: 'Bengali digits', ex7: 'Wrong length',
    eff_sus: 'Suspicious', eff_inf: 'Info only', eff_inv: 'Invalid',
    typeLabel: { '17-digit': '17-digit (with birth year)', '13-digit': '13-digit (legacy, no birth year)', '10-digit': '10-digit (smart card)' },
  },
  bn: {
    nav_demo: 'লাইভ ডেমো', nav_how: 'কীভাবে কাজ করে', nav_lib: 'লাইব্রেরি',
    notice_title: 'শুধুই ফরম্যাট যাচাই।',
    notice_body: 'এই টুল নম্বরের গঠন দেখে, পুরোটাই আপনার ব্রাউজারের ভেতরে। এটি নির্বাচন কমিশন বা কোনো আইডি সেবার সাথে যোগাযোগ করে না, আর কোনো এনআইডি আসল, নিবন্ধিত বা সক্রিয় কিনা তা বলতে পারে না। সেটি নিশ্চিত করতে পারে শুধু বাংলাদেশ নির্বাচন কমিশন কর্তৃক অনুমোদিত প্রতিষ্ঠান।',
    h1: 'বাংলাদেশি এনআইডি নম্বরের গঠন ঠিক আছে কিনা দেখুন',
    lead: 'ডেভেলপার ও ফর্ম নির্মাতাদের জন্য: ভুল টাইপ আর অসম্ভব নম্বর শুরুতেই ধরুন। ফলাফল নম্বরের গঠন সম্পর্কে তিনটির একটি: ফরম্যাট সঠিক, সন্দেহজনক বা অবৈধ।',
    demo_h: 'লাইভ ডেমো', demo_sub: 'টাইপ করার সাথে সাথে ফলাফল বদলায়। কিছুই কোথাও পাঠানো বা সংরক্ষণ করা হয় না।',
    l_nid: 'এনআইডি নম্বর (১০, ১৩ বা ১৭ অঙ্ক)', ph_nid: 'যেমন ১৯৯০ ২৬ ১ ১৪ ০৫ ০০০০০০', h_nid: 'বাংলা অঙ্ক (০-৯), স্পেস ও হাইফেন চলবে।',
    l_dob: 'জন্মতারিখ (ঐচ্ছিক)', h_dob: 'শুধু ১৭ অঙ্কের নম্বরে মেলানোর মতো জন্মসাল থাকে।',
    ex_title: 'কৃত্রিম উদাহরণ', ex_note: 'এই নম্বরগুলো নথিভুক্ত গঠন অনুযায়ী প্লেসহোল্ডার সিরিয়াল দিয়ে বানানো। এগুলো কারও নয়।', clear: 'মুছুন',
    how_h: 'যাচাই কীভাবে কাজ করে', how_sub: 'প্রতিটি নিয়মে লেখা আছে আমরা তাতে কতটা নিশ্চিত। যে নিয়ম নিশ্চিত করা যায়নি, সেগুলো শুধু তথ্যমূলক; ডিফল্টভাবে এগুলো নম্বরকে “সন্দেহজনক” করে না।',
    t_check: 'যাচাই', t_applies: 'প্রযোজ্য', t_effect: 'ফল', t_src: 'ভিত্তি',
    layout_h: 'নম্বরের গঠন (১৭ অঙ্ক)', layout_note: '১৩ অঙ্কের নম্বর একই, শুধু শুরুর জন্মসাল নেই। ১০ অঙ্কের স্মার্ট কার্ড নম্বরে এমন গঠন নেই।',
    src_h: 'সূত্র', lib_h: 'লাইব্রেরি হিসেবে ব্যবহার', lib_sub: 'কোনো ডিপেন্ডেন্সি নেই; ESM, CommonJS ও TypeScript টাইপ সহ। জিওকোড তালিকা ভেতরেই আছে, তাই অফলাইনে চলে।',
    foot1: 'MIT লাইসেন্স। জিওকোড এসেছে Bangladesh Geo API থেকে (ইউএন ওসিএইচএ-র মাধ্যমে বিবিএস কোড, CC BY-IGO)। বাংলাদেশ নির্বাচন কমিশন বা কোনো সরকারি সংস্থার সাথে সম্পর্কিত নয়।',
    foot2: 'আপনার পরিচালিত ফর্মের ইনপুট যাচাই ও বাছাইয়ের জন্যই শুধু এই টুল ব্যবহার করুন। যে নম্বর আপনার নয়, তা কখনো ব্যবহার করবেন না।',
    empty: 'বাঁ দিকে একটি নম্বর লিখলে এর ফরম্যাট যাচাইয়ের ফল দেখাবে।',
    v_valid_format: 'ফরম্যাট সঠিক', v_suspicious: 'সন্দেহজনক', v_invalid: 'অবৈধ ফরম্যাট',
    vs_valid_format: 'গঠনটি পরিচিত এনআইডি গঠনের সাথে মেলে। এর মানে এই নয় যে এনআইডিটি আসল বা সক্রিয়।',
    vs_suspicious: 'গঠনটি পড়া যায়, কিন্তু কিছু মিলছে না। নিচে কারণগুলো দেখুন।',
    vs_invalid: 'এটি একটি সঠিক গঠনের এনআইডি নম্বর নয়।',
    breakdown: 'বিভাজন', decoded: 'ডিকোড করা তথ্য', reasons: 'যাচাই ও কারণ',
    k_type: 'ধরন', k_year: 'জন্মসাল', k_div: 'বিভাগ', k_dis: 'জেলা', k_area: 'এলাকার ধরন', k_upa: 'উপজেলা', k_union: 'ইউনিয়ন / ওয়ার্ড কোড', k_serial: 'সিরিয়াল',
    unresolved: 'পাওয়া যায়নি', none: 'নম্বরে নেই',
    seg_birthYear: 'জন্মসাল', seg_district: 'জেলা', seg_rmo: 'এলাকার ধরন', seg_upazila: 'উপজেলা', seg_union: 'ইউনিয়ন / ওয়ার্ড', seg_serial: 'সিরিয়াল', seg_random: 'এলোমেলো অঙ্ক', seg_checkDigit: 'চেক ডিজিট',
    ex1: 'ফরম্যাট সঠিক', ex2: 'জন্মসাল অমিল', ex3: 'অজানা জেলা', ex4: '১৩ অঙ্ক', ex5: '১০ অঙ্ক', ex6: 'বাংলা অঙ্ক', ex7: 'ভুল দৈর্ঘ্য',
    eff_sus: 'সন্দেহজনক', eff_inf: 'শুধু তথ্য', eff_inv: 'অবৈধ',
    typeLabel: { '17-digit': '১৭ অঙ্ক (জন্মসাল সহ)', '13-digit': '১৩ অঙ্ক (পুরনো, জন্মসাল নেই)', '10-digit': '১০ অঙ্ক (স্মার্ট কার্ড)' },
  },
};

const toBn = (s) => String(s).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);

// Synthetic examples: documented layout + placeholder serial 000000. Not anyone's number.
const EXAMPLES = [
  { k: 'ex1', nid: '19902611405000000', dob: '1990-05-17' },
  { k: 'ex2', nid: '19902611405000000', dob: '1994-01-02' },
  { k: 'ex3', nid: '19909911405000000', dob: '1990-05-17' },
  { k: 'ex4', nid: '2611405000000', dob: '' },
  { k: 'ex5', nid: '1234567897', dob: '' },
  { k: 'ex6', nid: '১৯৯০২৬১১৪০৫০০০০০০', dob: '1990-05-17' },
  { k: 'ex7', nid: '199026114050000', dob: '' },
];

const RULES = [
  { en: 'Length 10, 13 or 17; digits only (Bengali digits, spaces, hyphens normalised)', bn: 'দৈর্ঘ্য ১০, ১৩ বা ১৭; শুধু অঙ্ক (বাংলা অঙ্ক, স্পেস, হাইফেন স্বাভাবিক করা হয়)', a: 'all', e: 'inv', src: 'Published descriptions of the 10-digit and legacy 13/17-digit numbering [1][2][3]' },
  { en: 'First 4 digits equal the birth year; compare with the date of birth given', bn: 'প্রথম ৪ অঙ্ক জন্মসাল; দেওয়া জন্মতারিখের সাথে তুলনা', a: '17', e: 'sus', src: 'Multiple independent descriptions agree [2][3][4]' },
  { en: 'Encoded birth year not in the future and not before 1900', bn: 'নম্বরের জন্মসাল ভবিষ্যতের নয় এবং ১৯০০-এর আগের নয়', a: '17', e: 'sus', src: 'Common-sense bound' },
  { en: 'District code is one of the 64 BBS district codes (64 codes)', bn: 'জেলা কোড বিবিএসের ৬৪টি জেলা কোডের একটি', a: '13 · 17', e: 'sus', src: 'District code = BBS geocode; Dhaka = 26 [3][4][5]' },
  { en: 'RMO digit is one of 1, 2, 3, 4, 5, 9', bn: 'আরএমও অঙ্ক ১, ২, ৩, ৪, ৫, ৯-এর একটি', a: '13 · 17', e: 'sus', src: 'RMO list [3][6]' },
  { en: 'Upazila code exists in that district (rural, pourashava and outside-pourashava areas)', bn: 'ওই জেলায় উপজেলা কোডটি আছে (পল্লী, পৌরসভা, পৌরসভার বাইরের এলাকা)', a: '13 · 17', e: 'sus', src: 'BBS geocodes [5]; consistent with the worked example in [4]' },
  { en: 'Upazila code for city-corporation, cantonment and “other” areas', bn: 'সিটি কর্পোরেশন, সেনানিবাস ও “অন্যান্য” এলাকার উপজেলা কোড', a: '13 · 17', e: 'inf', src: 'These may use thana codes that the dataset does not contain' },
  { en: 'Birth year cannot be checked', bn: 'জন্মসাল মেলানো যায় না', a: '13 · 10', e: 'inf', src: 'Layout has no birth-year prefix' },
  { en: 'Leading zero, repeated digits and Luhn check digit', bn: 'শুরুতে শূন্য, একই অঙ্ক এবং লুন চেক ডিজিট', a: '10', e: 'inf', src: 'Described in [1][7], not checked against issued numbers; opt-in strict10 makes them suspicious' },
];

const SOURCES = [
  ['[1]', 'Cabinet Division (CRVS), “Uniquely identifying every citizen by integrating ID systems”: 10-digit UID, 9 random digits + Luhn check digit, no leading 0, no all-same digits', 'http://crvs.gov.bd/assets/pdf/Keynote-paper-1.1_Mukut_Ashfaque_Formated.pdf'],
  ['[2]', 'NID Wing DG, “Service delivery through National Identity System in Bangladesh” (NDC Journal): 13-digit layout and the 10-digit smart-card number', 'https://ndcjournal.ndc.gov.bd/ndcj/index.php/ndcj/article/download/226/203'],
  ['[3]', 'Jagonews24, “জেনে নিন জাতীয় পরিচয়পত্রের নম্বরে আপনার কি তথ্য রয়েছে?”: 17-digit layout, Dhaka = 26, RMO codes', 'https://www.jagonews24.com/feature/article/415693'],
  ['[4]', 'Daffodil International University, “Two-step verification system of National ID” (2013): BYDDRTTUUSSSSSS structure', 'http://dspace.daffodilvarsity.edu.bd:8080/bitstream/handle/20.500.11948/908/Two%20-%20Step%20Verification%20System%20Of%20National%20Id.pdf?isAllowed=y&sequence=1'],
  ['[5]', 'Bangladesh Geo API (BBS geocodes via UN OCHA COD-AB, CC BY-IGO): the 8 / 64 / 495 divisions, districts and upazilas used here', 'https://github.com/imtiazcyou/bangladesh-geo-api'],
  ['[6]', 'BBS Population and Housing Census 2011 (World Bank microdata catalog): RMO code 1 rural, 2 pourashava, 3 upazila HQ, 5 cantonment, 9 city corporation', 'https://microdata.worldbank.org/index.php/catalog/1617/pdf-documentation'],
  ['[7]', 'bdnews24, “Election Commission decides on 10-digit smart NID cards” (2015): last digit is a checksum; excluded patterns', 'https://bdnews24.com/bangladesh/election-commission-decides-on-10-digit-smart-nid-cards-for-bangladesh-nationals'],
];

let lang = 'en';
try { const saved = localStorage.getItem('lang'); if (saved === 'en' || saved === 'bn') lang = saved; } catch { /* storage unavailable */ }
const t = (k) => T[lang][k] ?? T.en[k];

function applyStatic() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((n) => { n.textContent = t(n.dataset.i18n); });
  document.querySelectorAll('[data-i18n-ph]').forEach((n) => { n.placeholder = t(n.dataset.i18nPh); });
  $('#lang-en').setAttribute('aria-pressed', String(lang === 'en'));
  $('#lang-bn').setAttribute('aria-pressed', String(lang === 'bn'));
  // examples
  const row = $('#examples'); row.replaceChildren();
  EXAMPLES.forEach((ex) => {
    const b = el('button', { type: 'button', class: 'chip' }, t(ex.k));
    b.addEventListener('click', () => { $('#nid').value = ex.nid; $('#dob').value = ex.dob; render(); });
    row.append(b);
  });
  // rules table
  const body = $('#rules'); body.replaceChildren();
  RULES.forEach((r) => {
    const cls = { sus: 'sus', inf: 'inf', inv: 'inv' }[r.e];
    const eff = { sus: t('eff_sus'), inf: t('eff_inf'), inv: t('eff_inv') }[r.e];
    body.append(el('tr', {}, el('td', {}, r[lang]), el('td', {}, r.a === 'all' ? '10 · 13 · 17' : r.a), el('td', {}, el('span', { class: `pill ${cls}` }, eff)), el('td', {}, r.src)));
  });
  const ul = $('#sources'); ul.replaceChildren();
  SOURCES.forEach(([n, text, href]) => ul.append(el('li', {}, `${n} `, el('a', { href, rel: 'noopener' }, text))));
  render();
}

function fmt(s) { return lang === 'bn' ? toBn(s) : s; }

function render() {
  const out = $('#result'); out.replaceChildren();
  const nid = $('#nid').value; const dob = $('#dob').value;
  if (nid.trim() === '') { out.append(el('p', { class: 'empty' }, t('empty'))); return; }
  const r = validateNID(nid, { dob: dob || undefined });
  out.append(el('div', { class: `verdict v-${r.verdict}` }, el('div', {}, el('h3', {}, t(`v_${r.verdict}`)), el('p', {}, t(`vs_${r.verdict}`)))));

  if (r.decoded) {
    out.append(el('div', { class: 'sectitle' }, t('breakdown')));
    const dg = el('div', { class: 'digits' });
    r.decoded.segments.forEach((s) => dg.append(el('div', { class: `dg s-${s.key}` }, el('b', {}, fmt(s.digits)), el('span', {}, t(`seg_${s.key}`)))));
    out.append(dg);

    const d = r.decoded;
    const pair = (o) => (o ? el('span', {}, o[lang], el('span', { class: 'bn' }, o[lang === 'bn' ? 'en' : 'bn'])) : el('span', { class: 'bn' }, t('unresolved')));
    const kv = el('dl', { class: 'kv' });
    const row = (k, v) => { kv.append(el('dt', {}, t(k)), el('dd', {}, v)); };
    row('k_type', t('typeLabel')[d.format]);
    row('k_year', d.birthYear ? fmt(String(d.birthYear)) : t('none'));
    if (d.format !== '10-digit') {
      row('k_div', pair(d.division)); row('k_dis', pair(d.district));
      row('k_area', d.rmo ? pair(d.rmo) : el('span', { class: 'bn' }, t('unresolved')));
      row('k_upa', pair(d.upazila)); row('k_union', fmt(d.unionCode)); row('k_serial', fmt(d.serial));
    }
    out.append(el('div', { class: 'sectitle' }, t('decoded')), kv);
  }

  out.append(el('div', { class: 'sectitle' }, t('reasons')));
  const ul = el('ul', { class: 'reasons' });
  const icon = { pass: '·', info: 'i', warn: '!', error: '×' };
  r.checks.forEach((c) => ul.append(el('li', { class: c.severity }, el('span', { class: `tag t-${c.severity}` }, icon[c.severity]), el('span', {}, c.message[lang]))));
  out.append(ul);
  out.append(el('div', { class: 'disc' }, DISCLAIMER[lang]));
}

$('#nid').addEventListener('input', render);
$('#dob').addEventListener('input', render);
$('#clear').addEventListener('click', () => { $('#nid').value = ''; $('#dob').value = ''; render(); $('#nid').focus(); });
$('#lang-en').addEventListener('click', () => { lang = 'en'; try { localStorage.setItem('lang', 'en'); } catch { /* ignore */ } applyStatic(); });
$('#lang-bn').addEventListener('click', () => { lang = 'bn'; try { localStorage.setItem('lang', 'bn'); } catch { /* ignore */ } applyStatic(); });
window.__geoSource = GEO_SOURCE;
applyStatic();
