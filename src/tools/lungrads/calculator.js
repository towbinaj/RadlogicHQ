/**
 * Lung-RADS v2022 classification logic.
 *
 * Reference: ACR Lung-RADS v2022.
 *
 * Categories:
 *   0 — Incomplete
 *   1 — Negative (no nodules, or definitely benign)
 *   2 — Benign appearance or behavior
 *   3 — Probably benign
 *   4A — Suspicious
 *   4B — Very suspicious
 *   4X — Category 3 or 4 with additional suspicious features
 *   S — Other clinically significant finding
 *
 * Solid nodules (baseline, no prior):
 *   <6mm → 2
 *   6-<8mm → 3
 *   8-<15mm → 4A
 *   ≥15mm → 4B
 *
 * Part-solid nodules (by solid component):
 *   Total <6mm → 2
 *   Total ≥6mm, solid <6mm → 3
 *   Total ≥6mm, solid 6-<8mm → 4A
 *   Total ≥6mm, solid ≥8mm → 4B
 *
 * Ground glass nodules:
 *   <30mm → 2
 *   ≥30mm → 3
 *
 * New / growing: v2022 table (solid new 4-<6 = 3, 6-<8 = 4A, >=8 = 4B;
 *   solid growing <8 = 4A, >=8 = 4B; part-solid new/growing <6 total = 3,
 *   solid component <4 = 4A, >=4 = 4B; GGN <30 stays 2)
 * Additional suspicious features → append X
 */

const CATEGORY_INFO = {
  '0':  { level: 2, label: 'Incomplete',          management: '' },
  '1':  { level: 1, label: 'Negative',            management: 'Continue annual screening with LDCT in 12 months.' },
  '2':  { level: 2, label: 'Benign Appearance',   management: 'Continue annual screening with LDCT in 12 months.' },
  '3':  { level: 3, label: 'Probably Benign',     management: 'LDCT in 6 months.' },
  '4A': { level: 4, label: 'Suspicious',          management: 'LDCT in 3 months; PET/CT may be used.' },
  '4B': { level: 5, label: 'Very Suspicious',     management: 'Chest CT with or without contrast, PET/CT, and/or tissue sampling.' },
  '4X': { level: 5, label: 'Suspicious with Additional Features', management: 'Chest CT with or without contrast, PET/CT, and/or tissue sampling.' },
};

/**
 * @param {Object} formState
 * @returns {Object}
 */
export function calculateLungrads(formState) {
  const { noduleType, priorComparison, suspicious } = formState;
  const sizeMm = formState.size;
  const solidSizeMm = formState.solidSize;

  if (!noduleType) return buildResult(null, formState, 'Select nodule type');

  // --- Finding types decided without a size ---
  if (noduleType === 'none') return buildResult('1', formState, 'No lung nodules');
  if (noduleType === 'benign') return buildResult('1', formState, 'Nodule with benign calcification or fat');
  if (noduleType === 'airway') {
    // Airway (endobronchial) nodule: subsegmental -> 2; segmental or more
    // proximal: baseline/new -> 4A, stable/growing (incl. at 3-month
    // follow-up) -> 4B. The 4A step-down does not apply to airway nodules.
    if (!formState.airwayLevel) return buildResult(null, formState, 'Select airway level');
    if (formState.airwayLevel === 'subsegmental') return buildResult('2', formState, 'Subsegmental airway nodule');
    const persistent = ['stable', 'growing', 'slowGrowing', 'stepDown4A'].includes(priorComparison);
    const r = buildResult(persistent ? '4B' : '4A', formState, `Segmental or more proximal airway nodule${persistent ? ', persistent' : ''}`);
    // Airway nodules: 3-month LDCT; if persistent, bronchoscopy.
    r.management = persistent ? 'Bronchoscopy recommended.' : 'LDCT in 3 months.';
    return r;
  }
  if (noduleType === 'cyst') {
    const CYST = {
      thickGrowingComponent: ['3', 'Growing cystic component of a thick-walled cyst'],
      thickWall: ['4A', 'Thick-walled (>=2 mm) cyst'],
      multilocular: ['4A', 'Multilocular cyst, or cyst that became multilocular'],
      thickGrowingWall: ['4B', 'Thick-walled cyst with growing wall thickness or nodularity'],
      multilocularProgressing: ['4B', 'Growing multilocular cyst, increased loculation, or new/increased opacity'],
    };
    const hit = CYST[formState.cystType];
    if (!hit) return buildResult(null, formState, 'Select cyst features');
    let cat = hit[0];
    if (suspicious === 'present') cat = '4X';
    return buildResult(cat, formState, `Atypical pulmonary cyst: ${hit[1]}`);
  }

  if (sizeMm == null) return buildResult(null, formState, 'Enter nodule size');

  // Juxtapleural (perifissural, costal pleural, perimediastinal,
  // peridiaphragmatic) solid nodule with smooth margins and oval, lentiform
  // or triangular shape: <10 mm at baseline or new -> 2; otherwise solid rules.
  if (noduleType === 'juxtapleural' && sizeMm < 10 && (!priorComparison || priorComparison === 'none' || priorComparison === 'new' || priorComparison === 'stable')) {
    return buildResult('2', formState, `Juxtapleural nodule ${sizeMm} mm (<10 mm)`);
  }

  // A category 4A nodule that is stable or smaller at the 3-month follow-up
  // is reassigned category 3.
  if (priorComparison === 'stepDown4A') {
    let cat = '3';
    if (suspicious === 'present') cat = '4X';
    return buildResult(cat, formState, 'Category 4A nodule stable or decreased at 3-month follow-up');
  }

  let category;

  const solidLike = noduleType === 'solid' || noduleType === 'juxtapleural';
  if (solidLike) {
    if (sizeMm < 6) category = '2';
    else if (sizeMm < 8) category = '3';
    else if (sizeMm < 15) category = '4A';
    else category = '4B';
  } else if (noduleType === 'groundGlass') {
    if (sizeMm < 30) category = '2';
    else category = '3';
  } else if (noduleType === 'partSolid') {
    if (sizeMm < 6) {
      category = '2';
    } else {
      // A part-solid nodule >=6 mm cannot be categorized without its solid
      // component size (do not silently treat a missing value as 0 mm).
      if (solidSizeMm == null) return buildResult(null, formState, 'Enter solid component size');
      const ss = solidSizeMm;
      if (ss < 6) category = '3';
      else if (ss < 8) category = '4A';
      else category = '4B';
    }
  }

  // New / growing nodules: ACR Lung-RADS v2022 table (growth = >1.5 mm
  // increase in mean diameter within 12 months). These replace the
  // baseline category rather than stepping it up.
  const newOrGrowing = priorComparison === 'new' || priorComparison === 'growing';
  if (solidLike && newOrGrowing) {
    if (priorComparison === 'new') {
      if (sizeMm < 4) category = '2';
      else if (sizeMm < 6) category = '3';
      else if (sizeMm < 8) category = '4A';
      else category = '4B';
    } else {
      category = sizeMm < 8 ? '4A' : '4B';
    }
  } else if (noduleType === 'partSolid' && newOrGrowing) {
    if (sizeMm < 6) category = '3';
    else if (solidSizeMm < 4) category = '4A';
    else category = '4B';
  } else if (noduleType === 'groundGlass' && newOrGrowing) {
    // GGN: <30 mm is category 2 even if new or growing; >=30 mm new is 3.
    category = sizeMm < 30 ? '2' : '3';
  }

  // v2022: GGN >=30 mm that is stable or slowly growing is category 2; a
  // slowly growing solid or part-solid nodule (growth over multiple
  // screening exams) is category 4B.
  if (noduleType === 'groundGlass' && (priorComparison === 'stable' || priorComparison === 'slowGrowing')) {
    category = '2';
  } else if ((solidLike || noduleType === 'partSolid') && priorComparison === 'slowGrowing') {
    category = '4B';
  }

  // Suspicious features → append X
  if (suspicious === 'present' && (category === '3' || category === '4A' || category === '4B')) {
    category = '4X';
  }

  const reason = buildReason(formState, sizeMm, solidSizeMm);
  return buildResult(category, formState, reason);
}

function buildReason(formState, sizeMm, solidSizeMm) {
  const parts = [];
  if (formState.noduleType === 'solid') parts.push('Solid');
  else if (formState.noduleType === 'groundGlass') parts.push('Ground glass');
  else if (formState.noduleType === 'partSolid') parts.push('Part-solid');

  parts.push(`${sizeMm} mm`);

  if (formState.noduleType === 'partSolid' && solidSizeMm != null) {
    parts.push(`solid component ${solidSizeMm} mm`);
  }

  if (formState.priorComparison && formState.priorComparison !== 'none') {
    parts.push(formState.priorComparison);
  }

  return parts.join(', ');
}

function buildResult(category, formState, reason) {
  const info = category ? CATEGORY_INFO[category] : null;
  const sizeMm = formState.size;

  const typeLabels = { solid: 'Solid', groundGlass: 'Ground glass', partSolid: 'Part-solid', juxtapleural: 'Juxtapleural solid', airway: 'Airway', cyst: 'Atypical cyst', benign: 'Benign (calcified/fat)', none: '' };
  const priorLabels = { none: 'No prior', new: 'New nodule', stable: 'Stable', growing: 'Growing', slowGrowing: 'Slowly growing', stepDown4A: 'Prior 4A, stable or smaller at 3-month follow-up' };

  return {
    category: category || '--',
    categoryLabel: info?.label || 'Incomplete',
    categoryFullLabel: category ? `Lung-RADS ${category} - ${info.label}` : '--',
    categoryLevel: info?.level || 0,
    management: info?.management || '',
    reason,
    noduleType: formState.noduleType || '',
    noduleTypeLabel: typeLabels[formState.noduleType] || '',
    priorComparisonLabel: priorLabels[formState.priorComparison] || 'Not assessed',
    solidSize: formState.solidSize ?? null,
    solidSizeProvided: formState.solidSize != null,
    suspiciousLabel: formState.suspicious === 'present' ? 'Present' : formState.suspicious === 'none' ? 'None' : 'Not assessed',
    suspiciousProvided: !!formState.suspicious,
    priorProvided: !!formState.priorComparison,
    sizeMm,
    sizeProvided: sizeMm != null,
    sizeCm: sizeMm != null ? (sizeMm / 10).toFixed(1) : null,
    locationProvided: !!formState.location,
    location: formState.location || '',
  };
}

const EXAM_ORDER = ['0', '1', '2', '3', '4A', '4B', '4X'];

/** Exam-level Lung-RADS category: the most suspicious nodule's category. */
export function lungradsExamCategory(categories) {
  let best = null;
  for (const c of categories) {
    const i = EXAM_ORDER.indexOf(c);
    if (i !== -1 && (best == null || i > EXAM_ORDER.indexOf(best))) best = c;
  }
  return best;
}

/**
 * Exam-level Lung-RADS: the most suspicious finding's category, category 0
 * when the exam is incomplete, and the S modifier for a clinically
 * significant or potentially significant non-lung-cancer finding.
 */
export function lungradsExam(categories, { incomplete = null, sModifier = false } = {}) {
  const INCOMPLETE = {
    priorPending: 'Prior chest CT being located for comparison: comparison to prior chest CT.',
    inflammatory: 'Findings suggestive of an inflammatory or infectious process: 1-3 month LDCT.',
  };
  if (INCOMPLETE[incomplete]) {
    return { category: '0', label: `0${sModifier ? 'S' : ''}`, management: INCOMPLETE[incomplete] };
  }
  const best = lungradsExamCategory(categories);
  if (!best) return { category: null, label: '', management: '' };
  return { category: best, label: `${best}${sModifier ? 'S' : ''}`, management: CATEGORY_INFO[best]?.management || '' };
}
