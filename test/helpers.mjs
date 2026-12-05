// Test fixtures. Every number below is SYNTHETIC: assembled from the documented layout with an
// all-zero (placeholder) serial. None of them belongs to a real person.
export const nid17 = ({ year = 1990, district = '26', rmo = '1', upazila = '14', union = '05', serial = '000000' } = {}) =>
  `${year}${district}${rmo}${upazila}${union}${serial}`;

export const nid13 = (o = {}) => nid17(o).slice(4);

/** Append a Luhn check digit to a 9-digit base. */
export const nid10 = (base9) => {
  for (let c = 0; c < 10; c++) {
    const full = base9 + c;
    let sum = 0;
    let dbl = false;
    for (let i = full.length - 1; i >= 0; i--) {
      let n = +full[i];
      if (dbl) { n *= 2; if (n > 9) n -= 9; }
      sum += n;
      dbl = !dbl;
    }
    if (sum % 10 === 0) return full;
  }
};

export const toBengaliDigits = (s) => s.replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
