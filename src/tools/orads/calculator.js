/**
 * O-RADS US v2022 classification logic.
 *
 * Reference: Andreotti RF et al. Radiology 2020;294(1):168-185; v2022 update
 * Strachowski LM et al. Radiology 2023;308(3):e230685.
 *
 * v2022 morphology rows as reproduced in Front Oncol 2024 (doi
 * 10.3389/fonc.2024.1369900, Table 3): bilocular cysts, cysts with solid
 * components (papillary projections / color score), shadowing for smooth
 * solid lesions, extraovarian classic lesions at any size. Menopausal
 * status decides O-RADS 1 (normal premenopausal follicle <=3 cm) vs 2;
 * menopause-specific follow-up intervals are not modelled.
 *
 * Classification:
 *   0 — Incomplete / cannot be classified
 *   1 — Physiologic (normal follicle ≤3 cm in premenopausal)
 *   2 — Almost certainly benign (<1% malignancy risk)
 *   3 — Low risk (1-10%)
 *   4 — Intermediate risk (10-50%)
 *   5 — High risk (>50%)
 */

const EXTRAOVARIAN = new Set(['paraovarian', 'hydrosalpinx', 'peritonealInclusion']);

const CATEGORY_INFO = {
  0: { level: 0, label: 'Incomplete',                management: 'Additional imaging needed.' },
  1: { level: 1, label: 'Normal / Physiologic',      management: 'No follow-up needed.' },
  2: { level: 2, label: 'Almost Certainly Benign',    management: '<1% malignancy risk. Follow-up may be considered based on lesion type.' },
  3: { level: 3, label: 'Low Risk',                   management: '1-10% malignancy risk. Follow-up ultrasound recommended.' },
  4: { level: 4, label: 'Intermediate Risk',          management: '10-50% malignancy risk. Surgical evaluation or MRI recommended.' },
  5: { level: 5, label: 'High Risk',                  management: '>50% malignancy risk. Surgical management recommended.' },
};

/**
 * @param {Object} formState
 * @returns {Object}
 */
export function calculateOrads(formState) {
  const { classicBenign, morphology, colorScore, ascites, peritoneal } = formState;
  const sizeMm = formState.size;

  // Ascites and/or peritoneal nodules -> O-RADS 5
  if (peritoneal === 'present') {
    return buildResult(5, formState, 'Peritoneal nodularity');
  }
  if (ascites === 'present') {
    return buildResult(5, formState, 'Ascites');
  }

  // Classic (typical) benign lesions: O-RADS 2 if <10 cm, 3 if >=10 cm
  if (classicBenign && classicBenign !== 'no') {
    // Simple cyst <=3 cm: physiologic follicle (O-RADS 1) only before menopause.
    if (classicBenign === 'simpleCyst' && sizeMm != null && sizeMm <= 30) {
      if (formState.menopause === 'pre') return buildResult(1, formState, 'Simple cyst <=3 cm, premenopausal (physiologic follicle)');
      if (formState.menopause === 'post') return buildResult(2, formState, 'Simple cyst <=3 cm, postmenopausal');
      return buildResult(null, formState, 'Select menopausal status (simple cyst <=3 cm)');
    }
    // Typical benign extraovarian lesions are O-RADS 2 at any size.
    if (EXTRAOVARIAN.has(classicBenign)) return buildResult(2, formState, 'Typical benign extraovarian lesion (any size)');
    if (sizeMm != null && sizeMm >= 100) {
      return buildResult(3, formState, 'Typical benign ovarian lesion >=10 cm');
    }
    return buildResult(2, formState, 'Typical benign ovarian lesion <10 cm');
  }

  if (!morphology) {
    return buildResult(null, formState, 'Select morphology or classic benign descriptor');
  }

  const cs = colorScore ? parseInt(colorScore) : null;
  const big = sizeMm != null && sizeMm >= 100;

  // Cystic lesions without a solid component are graded by morphology and
  // size; color score matters only for multilocular CS4 and solid lesions.
  if (morphology === 'unilocularSmooth') {
    if (sizeMm == null) return buildResult(null, formState, 'Enter size');
    return big
      ? buildResult(3, formState, 'Unilocular smooth, >=10 cm')
      : buildResult(2, formState, 'Unilocular smooth, <10 cm');
  }

  if (morphology === 'bilocularSmooth') {
    if (sizeMm == null) return buildResult(null, formState, 'Enter size');
    return big
      ? buildResult(3, formState, 'Bilocular smooth, >=10 cm')
      : buildResult(2, formState, 'Bilocular smooth, <10 cm');
  }
  if (morphology === 'bilocularIrregular') {
    return buildResult(4, formState, 'Bilocular, irregular, no solid component');
  }

  // Cysts with a solid component
  if (morphology === 'unilocularSolid') {
    if (formState.papillary === 'ge4') return buildResult(5, formState, 'Unilocular cyst with >=4 papillary projections');
    if (formState.papillary === 'lt4') return buildResult(4, formState, 'Unilocular cyst with <4 papillary projections or a solid component that is not a papillary projection');
    return buildResult(null, formState, 'Select papillary projections');
  }
  if (morphology === 'multilocularSolid') {
    if (cs == null) return buildResult(null, formState, 'Select color score');
    return cs >= 3
      ? buildResult(5, formState, 'Bi- or multilocular cyst with solid component, color score 3-4')
      : buildResult(4, formState, 'Bi- or multilocular cyst with solid component, color score 1-2');
  }

  if (morphology === 'unilocularIrregular') {
    return buildResult(3, formState, 'Unilocular, irregular inner wall, no solid component');
  }

  if (morphology === 'multilocularSmooth') {
    if (cs === 4) return buildResult(4, formState, 'Multilocular smooth, color score 4');
    if (cs == null) return buildResult(null, formState, 'Select color score');
    if (sizeMm == null) return buildResult(null, formState, 'Enter size');
    return big
      ? buildResult(4, formState, 'Multilocular smooth, >=10 cm, color score 1-3')
      : buildResult(3, formState, 'Multilocular smooth, <10 cm, color score 1-3');
  }

  if (morphology === 'multilocularIrregular') {
    return buildResult(4, formState, 'Multilocular, irregular inner wall and/or septation, no solid component');
  }

  // Solid smooth: CS1 -> 3; CS2-3 -> 3 with acoustic shadowing, 4 without;
  // CS4 -> 5.
  if (morphology === 'solidSmooth') {
    if (cs === 1) return buildResult(3, formState, 'Solid smooth, color score 1');
    if (cs === 2 || cs === 3) {
      if (formState.shadowing === 'yes') return buildResult(3, formState, 'Solid smooth with acoustic shadowing, color score 2-3');
      if (formState.shadowing === 'no') return buildResult(4, formState, 'Solid smooth without shadowing, color score 2-3');
      return buildResult(null, formState, 'Select acoustic shadowing');
    }
    if (cs === 4) return buildResult(5, formState, 'Solid smooth, color score 4');
    return buildResult(null, formState, 'Select color score');
  }

  if (morphology === 'solidIrregular') {
    return buildResult(5, formState, 'Solid irregular morphology');
  }

  return buildResult(null, formState, 'Incomplete inputs');
}

function buildResult(category, formState, reason) {
  const info = category != null ? CATEGORY_INFO[category] : null;
  const sizeMm = formState.size;

  const classicLabels = {
    no: '', simpleCyst: 'Simple cyst', hemorrhagicCyst: 'Hemorrhagic cyst',
    dermoid: 'Dermoid', endometrioma: 'Endometrioma', paraovarian: 'Paraovarian cyst',
    hydrosalpinx: 'Hydrosalpinx', peritonealInclusion: 'Peritoneal inclusion cyst',
  };

  const morphLabels = {
    unilocularSmooth: 'Unilocular, smooth', unilocularIrregular: 'Unilocular, irregular inner wall',
    multilocularSmooth: 'Multilocular, smooth', multilocularIrregular: 'Multilocular, irregular',
    solidSmooth: 'Solid, smooth', solidIrregular: 'Solid, irregular',
    bilocularSmooth: 'Bilocular, smooth', bilocularIrregular: 'Bilocular, irregular',
    unilocularSolid: 'Unilocular with solid component', multilocularSolid: 'Bi- or multilocular with solid component',
  };

  const csLabels = { '1': '1 — No flow', '2': '2 — Minimal', '3': '3 — Moderate', '4': '4 — Abundant' };

  return {
    category: category != null ? `O-RADS ${category}` : '--',
    categoryShort: category != null ? String(category) : '--',
    categoryLabel: info?.label || 'Incomplete',
    categoryFullLabel: category != null ? `O-RADS ${category} - ${info.label}` : '--',
    categoryLevel: info?.level ?? 0,
    management: info?.management || '',
    reason,
    classicBenignLabel: classicLabels[formState.classicBenign] || 'None',
    morphologyLabel: morphLabels[formState.morphology] || 'Not assessed',
    colorScoreLabel: csLabels[formState.colorScore] || 'Not assessed',
    ascitesLabel: formState.ascites === 'present' ? 'Present' : formState.ascites === 'absent' ? 'Absent' : 'Not assessed',
    peritonealLabel: formState.peritoneal === 'present' ? 'Present' : formState.peritoneal === 'absent' ? 'Absent' : 'Not assessed',
    menopauseLabel: formState.menopause === 'pre' ? 'Premenopausal' : formState.menopause === 'post' ? 'Postmenopausal' : '',
    menopauseProvided: !!formState.menopause,
    papillaryLabel: formState.papillary === 'ge4' ? '4 or more' : formState.papillary === 'lt4' ? 'Fewer than 4 / non-papillary solid component' : '',
    papillaryProvided: formState.morphology === 'unilocularSolid' && !!formState.papillary,
    shadowingLabel: formState.shadowing === 'yes' ? 'Present' : formState.shadowing === 'no' ? 'Absent' : '',
    shadowingProvided: formState.morphology === 'solidSmooth' && !!formState.shadowing,
    classicBenignProvided: !!formState.classicBenign,
    morphologyProvided: !!formState.morphology,
    colorScoreProvided: !!formState.colorScore,
    ascitesProvided: !!formState.ascites,
    peritonealProvided: !!formState.peritoneal,
    sizeMm,
    sizeProvided: sizeMm != null,
    sizeCm: sizeMm != null ? (sizeMm / 10).toFixed(1) : null,
    locationProvided: !!formState.location,
    location: formState.location || '',
  };
}
