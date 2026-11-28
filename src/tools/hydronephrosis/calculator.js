import { hydronephrosisDefinition } from './definition.js';

/**
 * Compute hydronephrosis grading data. Handles two modes:
 *
 *   1. Single-side (side = 'right' | 'left'):
 *      Uses formState.grade and formState.aprpd. Returns the existing
 *      flat shape with gradeLabel, gradeDescription, aprpdLabel, etc.
 *
 *   2. Bilateral (side = 'bilateral'):
 *      Uses formState.rightGrade / leftGrade and rightAprpd / leftAprpd.
 *      Returns combined strings for gradeLabel and aprpdLabel plus
 *      per-side fields (rightGradeLabel, leftGradeLabel, etc.) so
 *      templates can show either a merged one-line summary or per-side
 *      detail. Description is suppressed in bilateral mode because two
 *      long descriptions would overflow the report.
 */
/**
 * UTD 2014 (Nguyen HT et al. J Pediatr Urol 2014): the lowest grade an
 * APRPD measurement alone supports. Postnatal: <10 normal, 10-<15 P1,
 * >=15 P2. Antenatal: 16-27 wk <4 normal, 4-<7 A1, >=7 A2-3; >=28 wk <7
 * normal, 7-<10 A1, >=10 A2-3 (needs gestational age). Other features
 * (calyces, ureter, parenchyma, bladder) can raise the grade further.
 */
export function aprpdMinimumGrade(mode, aprpd, gaWeeks = null) {
  if (aprpd == null || aprpd < 0) return null;
  if (mode === 'utd-postnatal') return aprpd < 10 ? 'normal' : aprpd < 15 ? 'P1' : 'P2';
  if (mode === 'utd-antenatal') {
    if (gaWeeks == null || gaWeeks < 16) return null;
    const [a1, a23] = gaWeeks < 28 ? [4, 7] : [7, 10];
    return aprpd < a1 ? 'normal' : aprpd < a23 ? 'A1' : 'A2-3';
  }
  return null;
}

/** Note when the chosen grade is lower than the APRPD alone supports. */
function aprpdCheck(mode, grade, aprpd, gaWeeks, list) {
  const min = aprpdMinimumGrade(mode, aprpd, gaWeeks);
  if (!min || !grade) return '';
  const idx = (g) => list.findIndex((x) => x.id === g);
  if (idx(grade) === -1 || idx(grade) >= idx(min)) return '';
  const label = list[idx(min)].label;
  return `APRPD ${aprpd} mm meets at least ${label}.`;
}

export function calculateHydronephrosis(formState, mode) {
  const {
    grade, side, aprpd,
    rightGrade, leftGrade,
    rightAprpd, leftAprpd,
  } = formState;
  const def = hydronephrosisDefinition;

  const findGrade = (g) => {
    if (mode === 'utd-postnatal') return def.utdPostnatal.find((x) => x.id === g);
    if (mode === 'utd-antenatal') return def.utdAntenatal.find((x) => x.id === g);
    if (mode === 'sfu') return def.sfuGrades.find((x) => x.id === g);
    return null;
  };

  const sideLabels = { right: 'Right', left: 'Left', bilateral: 'Bilateral' };
  const modeLabels = { 'utd-postnatal': 'UTD (Postnatal)', 'utd-antenatal': 'UTD (Antenatal)', 'sfu': 'SFU' };
  const gradeLevel = (g) => !g ? 0 : (g === 'normal' || g === '0') ? 1 : (g === 'P1' || g === 'A1' || g === '1' || g === '2') ? 2 : 4;

  const gaWeeks = formState.gaWeeks ?? null;
  const gradeList = mode === 'utd-postnatal' ? def.utdPostnatal : mode === 'utd-antenatal' ? def.utdAntenatal : def.sfuGrades;

  if (side === 'bilateral') {
    const rNote = aprpdCheck(mode, rightGrade, rightAprpd, gaWeeks, gradeList);
    const lNote = aprpdCheck(mode, leftGrade, leftAprpd, gaWeeks, gradeList);
    const aprpdNote = [rNote && `Right: ${rNote}`, lNote && `Left: ${lNote}`].filter(Boolean).join(' ');
    const rInfo = findGrade(rightGrade);
    const lInfo = findGrade(leftGrade);
    const rLevel = gradeLevel(rightGrade);
    const lLevel = gradeLevel(leftGrade);

    const gradeParts = [];
    if (rInfo) gradeParts.push(`Right: ${rInfo.label}`);
    if (lInfo) gradeParts.push(`Left: ${lInfo.label}`);

    const aprpdParts = [];
    if (rightAprpd != null) aprpdParts.push(`Right ${rightAprpd} mm`);
    if (leftAprpd != null) aprpdParts.push(`Left ${leftAprpd} mm`);

    // Management from the more severe side so the report reflects the
    // dominant clinical concern. Rank by position in the mode's grade list
    // (ordered least to most severe); the display level groups P2 and P3.
    const list = mode === 'utd-postnatal' ? def.utdPostnatal : mode === 'utd-antenatal' ? def.utdAntenatal : def.sfuGrades;
    const rank = (info) => (info ? list.indexOf(info) : -1);
    const primaryInfo = rank(rInfo) >= rank(lInfo) ? rInfo : lInfo;

    return {
      gradeLabel: gradeParts.length ? gradeParts.join(', ') : '--',
      gradeDescription: '',
      management: primaryInfo?.management || '',
      gradeProvided: !!rightGrade || !!leftGrade,
      managementProvided: !!primaryInfo?.management,
      modeLabel: modeLabels[mode] || '',
      sideLabel: 'Bilateral',
      sideProvided: true,
      aprpd: null,
      aprpdLabel: aprpdParts.join(', '),
      aprpdProvided: aprpdParts.length > 0,
      // Per-side detail (for templates that want granular rendering)
      rightGradeLabel: rInfo?.label || '--',
      rightGradeDescription: rInfo?.description || '',
      rightGradeProvided: !!rightGrade,
      rightAprpdLabel: rightAprpd != null ? `${rightAprpd} mm` : '',
      rightAprpdProvided: rightAprpd != null,
      leftGradeLabel: lInfo?.label || '--',
      leftGradeDescription: lInfo?.description || '',
      leftGradeProvided: !!leftGrade,
      leftAprpdLabel: leftAprpd != null ? `${leftAprpd} mm` : '',
      leftAprpdProvided: leftAprpd != null,
      bilateral: true,
      aprpdNote,
      aprpdNoteProvided: !!aprpdNote,
      gaLabel: gaWeeks != null ? `${gaWeeks} weeks` : '',
      gaProvided: mode === 'utd-antenatal' && gaWeeks != null,
      level: Math.max(rLevel, lLevel),
    };
  }

  // Single side (right / left / unset)
  const gradeInfo = findGrade(grade);

  return {
    gradeLabel: gradeInfo?.label || '--',
    gradeDescription: gradeInfo?.description || '',
    management: gradeInfo?.management || '',
    gradeProvided: !!grade,
    managementProvided: !!gradeInfo?.management,
    modeLabel: modeLabels[mode] || '',
    sideLabel: sideLabels[side] || '',
    sideProvided: !!side,
    aprpd: aprpd != null ? aprpd : null,
    aprpdLabel: aprpd != null ? `${aprpd} mm` : '',
    aprpdProvided: aprpd != null,
    bilateral: false,
    aprpdNote: aprpdCheck(mode, grade, aprpd, gaWeeks, gradeList),
    aprpdNoteProvided: !!aprpdCheck(mode, grade, aprpd, gaWeeks, gradeList),
    gaLabel: gaWeeks != null ? `${gaWeeks} weeks` : '',
    gaProvided: mode === 'utd-antenatal' && gaWeeks != null,
    level: gradeLevel(grade),
  };
}
