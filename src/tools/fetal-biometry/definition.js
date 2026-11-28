/**
 * Fetal Brain Biometry (MRI) — definition.
 *
 * Cerebellum (transverse/transcerebellar diameter): Dovjak GO et al. Ultrasound
 *   Obstet Gynecol 2021;58:254-263 (doi 10.1002/uog.22162), fetal MRI coronal
 *   TCD centiles, size = GA x k + d, 14-40 weeks, GA rounded up (14+0 to 14+6
 *   weeks is 15).
 * BPD: approximate means from published MRI normative data (Tilea B et al.
 *   Ultrasound Obstet Gynecol 2009;33:173-181 covers 26-40 weeks with 3rd-97th
 *   centiles; its tables were not available, so BPD stays approximate and is
 *   labelled so in the report).
 *
 * Cisterna magna: normal 2-10 mm AP, GA-independent.
 */

// BPD mean (mm) by GA week — approximate from published MRI normative data
export const BPD_MEANS = {
  20: 48, 21: 51, 22: 54, 23: 57, 24: 60, 25: 63, 26: 66, 27: 69,
  28: 72, 29: 74, 30: 77, 31: 79, 32: 81, 33: 83, 34: 85, 35: 87,
  36: 89, 37: 90, 38: 91, 39: 92, 40: 93,
};

// Dovjak 2021 TCD coefficients [k, d] (Table 1).
const DOVJAK_TCD = { p5: [1.52, -12.48], p50: [1.66, -13.60], p95: [1.85, -15.23] };

/** TCD centiles (mm) for GA in completed weeks (rounded up per Dovjak). */
export function dovjakTcdCentiles(gaWeeks) {
  if (gaWeeks == null || gaWeeks < 14 || gaWeeks > 40) return null;
  const w = Math.min(40, Math.floor(gaWeeks) + 1);
  const at = ([k, d]) => Math.round((w * k + d) * 10) / 10;
  return { p5: at(DOVJAK_TCD.p5), p50: at(DOVJAK_TCD.p50), p95: at(DOVJAK_TCD.p95) };
}

// Legacy approximate cerebellar means (no longer used for interpretation).
export const CEREBELLUM_MEANS = {
  20: 21, 21: 23, 22: 24, 23: 26, 24: 28, 25: 30, 26: 32, 27: 33,
  28: 35, 29: 37, 30: 38, 31: 40, 32: 41, 33: 43, 34: 44, 35: 46,
  36: 47, 37: 48, 38: 49, 39: 50, 40: 51,
};

export const fetalBiometryDefinition = {
  id: 'fetal-biometry',
  name: 'Fetal Brain Biometry',

  measurements: [
    { id: 'bpd', label: 'Biparietal Diameter (BPD)', unit: 'mm' },
    { id: 'cerebellum', label: 'Cerebellar Transverse Diameter', unit: 'mm' },
    { id: 'cisternaMagna', label: 'Cisterna Magna AP', unit: 'mm' },
  ],

  parseRules: {},
};
