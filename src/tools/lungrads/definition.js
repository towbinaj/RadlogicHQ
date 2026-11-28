/**
 * Lung-RADS v2022 — Lung Cancer Screening CT.
 * Decision-tree classification.
 * Reference: ACR Lung-RADS v2022 Assessment Categories. Juxtapleural, airway,
 *   atypical cyst, step-down and category 0 rows checked against reproductions
 *   in Diagnostics 2023 (doi 10.3390/diagnostics13132210) and JKSR 2023
 *   (doi 10.3348/jksr.2022.0136). Category 1 patterns and S modifier wording
 *   from the ACR summary (not re-checked here).
 */
export const lungradsDefinition = {
  id: 'lungrads',
  name: 'Lung-RADS v2022',
  version: '1.0.0',
  description:
    'Lung-RADS v2022 — structured reporting for lung cancer screening CT.',
  cdeSetId: null,

  primaryInputs: [
    {
      id: 'location',
      label: 'Lobe',
      inputType: 'single-select',
      options: [
        { id: 'rul', label: 'Right upper lobe' },
        { id: 'rml', label: 'Right middle lobe' },
        { id: 'rll', label: 'Right lower lobe' },
        { id: 'lul', label: 'Left upper lobe' },
        { id: 'lll', label: 'Left lower lobe' },
        { id: 'lingula', label: 'Lingula' },
      ],
    },
    {
      id: 'size',
      label: 'Size (long axis)',
      inputType: 'float',
      min: 0.1,
      max: 100,
      step: 0.1,
      unit: 'mm',
      unitToggle: true,
      placeholder: 'e.g., 6',
    },
  ],

  noduleType: {
    id: 'noduleType',
    label: 'Nodule Type',
    options: [
      { id: 'solid', label: 'Solid', tooltip: 'Completely solid attenuation' },
      { id: 'partSolid', label: 'Part-Solid', tooltip: 'Mixed ground glass and solid components — measure solid component separately' },
      { id: 'groundGlass', label: 'Ground Glass (GGN)', tooltip: 'Pure ground glass nodule - no solid component' },
      { id: 'juxtapleural', label: 'Juxtapleural (solid)', tooltip: 'Perifissural, costal pleural, perimediastinal or peridiaphragmatic solid nodule with smooth margins and oval, lentiform or triangular shape: <10 mm at baseline or new = 2' },
      { id: 'airway', label: 'Airway nodule', tooltip: 'Endobronchial nodule: subsegmental = 2; segmental or more proximal = 4A (4B if stable or growing)' },
      { id: 'cyst', label: 'Atypical cyst', tooltip: 'Thick-walled or multilocular pulmonary cyst (uniform thin-walled cysts are benign)' },
      { id: 'benign', label: 'Benign (calcified / fat)', tooltip: 'Complete, central, popcorn or concentric-ring calcification, or fat-containing nodule = 1' },
      { id: 'none', label: 'No nodules', tooltip: 'No lung nodules = 1' },
    ],
  },

  airwayLevel: {
    id: 'airwayLevel',
    label: 'Airway Level',
    options: [
      { id: 'subsegmental', label: 'Subsegmental' },
      { id: 'segmental', label: 'Segmental or more proximal' },
    ],
  },

  cystType: {
    id: 'cystType',
    label: 'Cyst Features',
    tooltip: 'Growth: >1.5 mm increase in mean diameter, wall thickness or cystic component within 12 months',
    options: [
      { id: 'thickGrowingComponent', label: 'Thick-walled, growing cystic component (3)' },
      { id: 'thickWall', label: 'Thick-walled (>=2 mm) (4A)' },
      { id: 'multilocular', label: 'Multilocular, or became multilocular (4A)' },
      { id: 'thickGrowingWall', label: 'Thick-walled, growing wall or nodularity (4B)' },
      { id: 'multilocularProgressing', label: 'Multilocular, growing / more loculated / new opacity (4B)' },
    ],
  },

  // Exam-level: category 0 (incomplete) and the S modifier.
  examIncomplete: {
    id: 'examIncomplete',
    label: 'Exam Completeness',
    options: [
      { id: 'complete', label: 'Complete' },
      { id: 'priorPending', label: 'Prior CT being located (0)' },
      { id: 'inflammatory', label: 'Inflammatory / infectious findings (0)' },
    ],
  },
  sModifier: {
    id: 'sModifier',
    label: 'S Modifier',
    tooltip: 'Clinically significant or potentially significant finding other than lung cancer',
    options: [
      { id: 'no', label: 'No' },
      { id: 'yes', label: 'Yes (S)' },
    ],
  },

  // Solid component size for part-solid nodules
  solidSize: {
    id: 'solidSize',
    label: 'Solid Component Size (mm)',
  },

  // Prior comparison
  priorComparison: {
    id: 'priorComparison',
    label: 'Prior Comparison',
    options: [
      { id: 'none', label: 'No Prior' },
      { id: 'new', label: 'New Nodule', tooltip: 'Not present on prior CT' },
      { id: 'stable', label: 'Stable', tooltip: 'Unchanged from prior' },
      { id: 'growing', label: 'Growing', tooltip: 'Increased in size compared to prior' },
      { id: 'slowGrowing', label: 'Slowly Growing', tooltip: 'Growing slowly over multiple screening CTs (GGN >=30 mm: category 2; solid or part-solid: 4B)' },
      { id: 'stepDown4A', label: '4A, stable at 3 months', tooltip: 'Category 4A nodule stable or decreased at 3-month follow-up = 3 (not airway nodules)' },
    ],
  },

  // Additional suspicious features
  suspicious: {
    id: 'suspicious',
    label: 'Additional Suspicious Features',
    options: [
      { id: 'none', label: 'None' },
      { id: 'present', label: 'Present', tooltip: 'Spiculation, lymphadenopathy, pleural involvement, or other features raising concern for malignancy' },
    ],
  },

  // Multi-nodule pastes like "Nodule 1: ... Nodule 2: ..." (or numbered
  // "1. ... 2. ...") split into per-nodule segments so each maps to its
  // own nodule tab.
  parseSegmentation: { type: 'itemIndex', itemLabel: 'Nodule' },

  parseRules: {
    'size': {
      pattern: /(\d*\.?\d+)\s*mm/,
      group: 1,
      transform: (m) => parseFloat(m[1]),
    },
    'location': {
      options: {
        'rul': ['right upper lobe', 'rul'],
        'rml': ['right middle lobe', 'rml'],
        'rll': ['right lower lobe', 'rll'],
        'lul': ['left upper lobe', 'lul'],
        'lll': ['left lower lobe', 'lll'],
        'lingula': ['lingula'],
      },
    },
    'noduleType': {
      options: {
        // 'part-solid nodule' must be longer than 'solid nodule' so
        // longest-match picks partSolid for "part-solid nodule" dictations.
        'solid': ['solid nodule', 'solid'],
        'partSolid': ['part-solid nodule', 'part solid nodule', 'part-solid', 'part solid'],
        'groundGlass': ['ground-glass nodule', 'ground glass nodule', 'ground glass', 'ground-glass', 'nonsolid', 'non-solid', 'ggn', 'ggo'],
      },
    },
  },
};
