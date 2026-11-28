import { describe, it, expect } from 'vitest';
import { calculateLungrads } from './calculator.js';

// Retroactive coverage for Phase 2 multi-item parse rollout.
// See docs/test.md section 9.

describe('calculateLungrads — incomplete inputs', () => {
  it('no noduleType returns incomplete', () => {
    const r = calculateLungrads({ size: 8 });
    expect(r.category).toBe('--');
    expect(r.categoryLabel).toBe('Incomplete');
  });

  it('no size returns incomplete', () => {
    const r = calculateLungrads({ noduleType: 'solid' });
    expect(r.category).toBe('--');
    expect(r.sizeProvided).toBe(false);
  });
});

describe('calculateLungrads — solid nodule size boundaries', () => {
  it.each([
    [5.9, '2'],
    [6,   '3'],
    [7.9, '3'],
    [8,   '4A'],
    [14.9, '4A'],
    [15,  '4B'],
    [25,  '4B'],
  ])('solid %d mm → category %s', (size, expected) => {
    const r = calculateLungrads({ noduleType: 'solid', size });
    expect(r.category).toBe(expected);
  });
});

describe('calculateLungrads — ground glass size boundary', () => {
  it('GGN <30 mm → category 2', () => {
    const r = calculateLungrads({ noduleType: 'groundGlass', size: 25 });
    expect(r.category).toBe('2');
  });

  it('GGN exactly 30 mm → category 3 (boundary)', () => {
    const r = calculateLungrads({ noduleType: 'groundGlass', size: 30 });
    expect(r.category).toBe('3');
  });
});

describe('calculateLungrads — part-solid nodule', () => {
  it('total <6 mm → category 2 (solid component irrelevant)', () => {
    const r = calculateLungrads({
      noduleType: 'partSolid', size: 5, solidSize: 4,
    });
    expect(r.category).toBe('2');
  });

  it('total ≥6 mm, solid <6 mm → category 3', () => {
    const r = calculateLungrads({
      noduleType: 'partSolid', size: 10, solidSize: 4,
    });
    expect(r.category).toBe('3');
  });

  it('total ≥6 mm, solid 6-<8 mm → category 4A', () => {
    const r = calculateLungrads({
      noduleType: 'partSolid', size: 12, solidSize: 7,
    });
    expect(r.category).toBe('4A');
  });

  it('total ≥6 mm, solid ≥8 mm → category 4B', () => {
    const r = calculateLungrads({
      noduleType: 'partSolid', size: 12, solidSize: 10,
    });
    expect(r.category).toBe('4B');
  });

  it('part-solid >=6 mm with missing solidSize is incomplete (not silently 0 mm)', () => {
    const r = calculateLungrads({
      noduleType: 'partSolid', size: 10,
    });
    expect(r.category).toBe('--');
  });
});

describe('calculateLungrads — growth adjustments', () => {
  it('new solid ≥6 mm → upgraded to 4A', () => {
    const r = calculateLungrads({
      noduleType: 'solid', size: 7, priorComparison: 'new',
    });
    // Base 7 mm solid = 3, but "new" upgrades to 4A.
    expect(r.category).toBe('4A');
  });

  it('new solid 4-5 mm → upgraded from 2 to 3', () => {
    const r = calculateLungrads({
      noduleType: 'solid', size: 5, priorComparison: 'new',
    });
    expect(r.category).toBe('3');
  });

  it('new solid <4 mm stays at 2', () => {
    const r = calculateLungrads({
      noduleType: 'solid', size: 3, priorComparison: 'new',
    });
    expect(r.category).toBe('2');
  });

  it('growing solid <8 mm → 4A (v2022), not one-step upgrade to 3', () => {
    const r = calculateLungrads({
      noduleType: 'solid', size: 5, priorComparison: 'growing',
    });
    expect(r.category).toBe('4A');
  });

  it('growing upgrades 3 → 4A', () => {
    const r = calculateLungrads({
      noduleType: 'solid', size: 7, priorComparison: 'growing',
    });
    expect(r.category).toBe('4A');
  });

  it('growing upgrades 4A → 4B', () => {
    const r = calculateLungrads({
      noduleType: 'solid', size: 10, priorComparison: 'growing',
    });
    expect(r.category).toBe('4B');
  });
});

describe('calculateLungrads — suspicious features (X modifier)', () => {
  it('suspicious on category 3 → 4X', () => {
    const r = calculateLungrads({
      noduleType: 'solid', size: 7, suspicious: 'present',
    });
    expect(r.category).toBe('4X');
  });

  it('suspicious on category 4A → 4X', () => {
    const r = calculateLungrads({
      noduleType: 'solid', size: 10, suspicious: 'present',
    });
    expect(r.category).toBe('4X');
  });

  it('suspicious on category 2 does NOT upgrade', () => {
    const r = calculateLungrads({
      noduleType: 'solid', size: 5, suspicious: 'present',
    });
    expect(r.category).toBe('2');
  });
});

describe('calculateLungrads — metadata', () => {
  it('populates sizeCm and noduleTypeLabel', () => {
    const r = calculateLungrads({
      noduleType: 'groundGlass', size: 25,
    });
    expect(r.sizeCm).toBe('2.5');
    expect(r.noduleTypeLabel).toBe('Ground glass');
  });

  it('reason string describes the inputs', () => {
    const r = calculateLungrads({
      noduleType: 'partSolid', size: 12, solidSize: 7,
      priorComparison: 'growing',
    });
    expect(r.reason).toContain('Part-solid');
    expect(r.reason).toContain('12 mm');
    expect(r.reason).toContain('solid component 7 mm');
    expect(r.reason).toContain('growing');
  });

  it('category 4B carries Very Suspicious management', () => {
    const r = calculateLungrads({ noduleType: 'solid', size: 20 });
    expect(r.management).toMatch(/tissue sampling/i);
    expect(r.categoryLevel).toBe(5);
  });
});

// --- Audit fix: ACR Lung-RADS v2022 new / growing rules ---
describe('calculateLungrads — v2022 new and growing nodules', () => {
  const c = (fs) => calculateLungrads(fs).category;

  it.each([
    // solid, new
    [{ noduleType: 'solid', size: 3, priorComparison: 'new' }, '2'],
    [{ noduleType: 'solid', size: 5, priorComparison: 'new' }, '3'],
    [{ noduleType: 'solid', size: 7, priorComparison: 'new' }, '4A'],
    [{ noduleType: 'solid', size: 8, priorComparison: 'new' }, '4B'],
    [{ noduleType: 'solid', size: 20, priorComparison: 'new' }, '4B'],
    // solid, growing
    [{ noduleType: 'solid', size: 7.9, priorComparison: 'growing' }, '4A'],
    [{ noduleType: 'solid', size: 8, priorComparison: 'growing' }, '4B'],
    // part-solid, new / growing
    [{ noduleType: 'partSolid', size: 5, priorComparison: 'new' }, '3'],
    [{ noduleType: 'partSolid', size: 5, priorComparison: 'growing' }, '3'],
    [{ noduleType: 'partSolid', size: 10, solidSize: 3, priorComparison: 'new' }, '4A'],
    [{ noduleType: 'partSolid', size: 10, solidSize: 4, priorComparison: 'new' }, '4B'],
    [{ noduleType: 'partSolid', size: 10, solidSize: 5, priorComparison: 'growing' }, '4B'],
    // ground glass, growing <30 mm stays 2
    [{ noduleType: 'groundGlass', size: 20, priorComparison: 'growing' }, '2'],
    [{ noduleType: 'groundGlass', size: 30, priorComparison: 'new' }, '3'],
  ])('%j -> %s', (fs, cat) => {
    expect(c(fs)).toBe(cat);
  });

  it('baseline categories unchanged', () => {
    expect(c({ noduleType: 'solid', size: 20 })).toBe('4B');
    expect(c({ noduleType: 'solid', size: 10 })).toBe('4A');
    expect(c({ noduleType: 'partSolid', size: 10, solidSize: 7 })).toBe('4A');
  });

  it('part-solid >=6 mm without a solid component size is incomplete', () => {
    const r = calculateLungrads({ noduleType: 'partSolid', size: 10 });
    expect(r.category).toBe('--');
  });
});

describe('Lung-RADS v2022 stable and slowly growing (audit 2026-11-28)', () => {
  it('GGN >=30 mm stable or slowly growing -> 2; baseline/new -> 3', () => {
    expect(calculateLungrads({ noduleType: 'groundGlass', size: 32, priorComparison: 'stable' }).category).toBe('2');
    expect(calculateLungrads({ noduleType: 'groundGlass', size: 32, priorComparison: 'slowGrowing' }).category).toBe('2');
    expect(calculateLungrads({ noduleType: 'groundGlass', size: 32, priorComparison: 'none' }).category).toBe('3');
    expect(calculateLungrads({ noduleType: 'groundGlass', size: 32, priorComparison: 'new' }).category).toBe('3');
  });
  it('slowly growing solid or part-solid nodule -> 4B', () => {
    expect(calculateLungrads({ noduleType: 'solid', size: 7, priorComparison: 'slowGrowing' }).category).toBe('4B');
    expect(calculateLungrads({ noduleType: 'partSolid', size: 10, solidSize: 3, priorComparison: 'slowGrowing' }).category).toBe('4B');
  });
});

import { lungradsExamCategory } from './calculator.js';

describe('Lung-RADS exam category = most suspicious nodule (audit 2026-11-28)', () => {
  it('picks the highest category', () => {
    expect(lungradsExamCategory(['2', '4A', '3'])).toBe('4A');
    expect(lungradsExamCategory(['4B', '4X'])).toBe('4X');
    expect(lungradsExamCategory(['--', '2'])).toBe('2');
    expect(lungradsExamCategory([])).toBe(null);
  });
});

import { lungradsExam } from './calculator.js';

// v2022 additions. Juxtapleural, airway, atypical cyst and 4A step-down rows
// per Diagnostics 2023 (doi 10.3390/diagnostics13132210) and JKSR 2023
// (doi 10.3348/jksr.2022.0136) reproductions of the ACR table.
describe('Lung-RADS v2022 finding types (2026-11-28)', () => {
  const c = (fs) => calculateLungrads(fs).category;
  it('no nodules or benign (calcified / fat-containing) nodule -> 1, no size needed', () => {
    expect(c({ noduleType: 'none' })).toBe('1');
    expect(c({ noduleType: 'benign' })).toBe('1');
  });
  it('juxtapleural solid nodule <10 mm at baseline or new -> 2; >=10 mm uses solid rules', () => {
    expect(c({ noduleType: 'juxtapleural', size: 9 })).toBe('2');
    expect(c({ noduleType: 'juxtapleural', size: 9, priorComparison: 'new' })).toBe('2');
    expect(c({ noduleType: 'juxtapleural', size: 12 })).toBe('4A');
    expect(c({ noduleType: 'juxtapleural', size: 7, priorComparison: 'growing' })).toBe('4A');
  });
  it('airway nodules', () => {
    expect(c({ noduleType: 'airway', airwayLevel: 'subsegmental' })).toBe('2');
    expect(c({ noduleType: 'airway', airwayLevel: 'segmental' })).toBe('4A');
    expect(c({ noduleType: 'airway', airwayLevel: 'segmental', priorComparison: 'new' })).toBe('4A');
    expect(c({ noduleType: 'airway', airwayLevel: 'segmental', priorComparison: 'stable' })).toBe('4B');
    expect(c({ noduleType: 'airway', airwayLevel: 'segmental', priorComparison: 'growing' })).toBe('4B');
    expect(c({ noduleType: 'airway' })).toBe('--');
  });
  it('atypical pulmonary cysts', () => {
    expect(c({ noduleType: 'cyst', cystType: 'thickGrowingComponent' })).toBe('3');
    expect(c({ noduleType: 'cyst', cystType: 'thickWall' })).toBe('4A');
    expect(c({ noduleType: 'cyst', cystType: 'multilocular' })).toBe('4A');
    expect(c({ noduleType: 'cyst', cystType: 'thickGrowingWall' })).toBe('4B');
    expect(c({ noduleType: 'cyst', cystType: 'multilocularProgressing' })).toBe('4B');
  });
  it('4A nodule stable or smaller at 3-month follow-up -> 3 (not airway)', () => {
    expect(c({ noduleType: 'solid', size: 10, priorComparison: 'stepDown4A' })).toBe('3');
    expect(c({ noduleType: 'airway', airwayLevel: 'segmental', priorComparison: 'stepDown4A' })).toBe('4B');
  });
});

describe('Lung-RADS exam level: category 0 and S modifier', () => {
  it('incomplete exam -> 0 with management', () => {
    const r = lungradsExam(['2'], { incomplete: 'priorPending' });
    expect(r.category).toBe('0');
    expect(r.management).toMatch(/prior/i);
    expect(lungradsExam(['4A'], { incomplete: 'inflammatory' }).management).toMatch(/1-3 month/);
  });
  it('S modifier appends to the exam category', () => {
    expect(lungradsExam(['2', '3'], { sModifier: true }).label).toBe('3S');
    expect(lungradsExam(['1'], {}).label).toBe('1');
    expect(lungradsExam([], {}).label).toBe('');
  });
});

describe('Lung-RADS airway nodule management', () => {
  it('4A -> 3-month LDCT; persistent 4B -> bronchoscopy', () => {
    expect(calculateLungrads({ noduleType: 'airway', airwayLevel: 'segmental' }).management).toMatch(/3 months/);
    expect(calculateLungrads({ noduleType: 'airway', airwayLevel: 'segmental', priorComparison: 'stable' }).management).toMatch(/Bronchoscopy/);
  });
});
