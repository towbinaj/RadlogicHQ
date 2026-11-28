import { gmhDefinition } from './definition.js';

const levelOf = (g) => (!g || g === 'none' ? 0 : g === 'I' || g === 'II' ? 2 : g === 'III' ? 3 : 5);

/** Bilateral mode: each germinal matrix graded separately ('none' = no hemorrhage). */
function calculateBilateral(rightGrade, leftGrade) {
  const find = (g) => gmhDefinition.grades.find((x) => x.id === g);
  const r = find(rightGrade);
  const l = find(leftGrade);
  const parts = [];
  if (r) parts.push(`Right: ${r.label}`);
  if (l) parts.push(`Left: ${l.label}`);
  let impressionText = 'Not yet graded.';
  if (r && l) impressionText = `Bilateral germinal matrix hemorrhage: right ${r.label}, left ${l.label}.`;
  else if (r || l) {
    const [side, info, other, otherGrade] = r ? ['Right', r, 'left', leftGrade] : ['Left', l, 'right', rightGrade];
    impressionText = `${side} germinal matrix hemorrhage, ${info.label}.${otherGrade === 'none' ? ` No ${other} germinal matrix hemorrhage.` : ''}`;
  } else if (rightGrade === 'none' && leftGrade === 'none') {
    impressionText = 'No germinal matrix hemorrhage.';
  }
  const worst = [r, l].filter(Boolean).sort((a, b) => levelOf(b.id) - levelOf(a.id))[0];
  return {
    grade: r && l ? `R:${r.id} L:${l.id}` : (r || l)?.id || '--',
    gradeLabel: parts.length ? parts.join(', ') : '--',
    description: '',
    prognosis: worst?.prognosis || '',
    gradeProvided: parts.length > 0,
    prognosisProvided: !!worst?.prognosis,
    rightGradeLabel: r ? `${r.label}: ${r.description}` : rightGrade === 'none' ? 'No hemorrhage' : '',
    rightProvided: !!r || rightGrade === 'none',
    leftGradeLabel: l ? `${l.label}: ${l.description}` : leftGrade === 'none' ? 'No hemorrhage' : '',
    leftProvided: !!l || leftGrade === 'none',
    sideLabel: 'Bilateral',
    sideProvided: true,
    bilateral: true,
    level: Math.max(levelOf(rightGrade), levelOf(leftGrade)),
    impressionText,
  };
}

export function calculateGmh(formState) {
  const { grade, side } = formState;
  if (side === 'bilateral') return calculateBilateral(formState.rightGrade, formState.leftGrade);
  const info = gmhDefinition.grades.find((g) => g.id === grade);
  const sideLabels = { right: 'Right', left: 'Left', bilateral: 'Bilateral' };
  const level = !grade ? 0 : grade === 'I' || grade === 'II' ? 2 : grade === 'III' ? 3 : 5;

  return {
    grade: grade || '--', gradeLabel: info?.label || '--', description: info?.description || '',
    prognosis: info?.prognosis || '', gradeProvided: !!grade, singleGradeProvided: !!grade, prognosisProvided: !!info?.prognosis,
    sideLabel: sideLabels[side] || '', sideProvided: !!side, level,
    // Never assert hemorrhage before a grade is chosen.
    impressionText: info
      ? `${side ? `${sideLabels[side]} germinal matrix` : 'Germinal matrix'} hemorrhage, ${info.label}.`
      : 'Not yet graded.',
  };
}
