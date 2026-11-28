/**
 * O-RADS US v2022 — Ovarian-Adnexal Reporting and Data System (Ultrasound).
 * Decision-tree classification.
 * Reference: Strachowski LM et al. O-RADS US v2022: An Update from the ACR
 *   O-RADS US Committee. Radiology 2023;308(3):e230685.
 *   (Original system: Andreotti RF et al. Radiology 2020;294(1):168-185.)
 */
export const oradsDefinition = {
  id: 'orads',
  name: 'O-RADS US',
  version: '1.0.0',
  description:
    'Ovarian-Adnexal Reporting and Data System for ultrasound — risk stratification of adnexal masses.',
  cdeSetId: null,

  primaryInputs: [
    {
      id: 'location',
      label: 'Side',
      inputType: 'single-select',
      options: [
        { id: 'right', label: 'Right' },
        { id: 'left', label: 'Left' },
        { id: 'midline', label: 'Midline' },
      ],
    },
    {
      id: 'size',
      label: 'Size',
      inputType: 'float',
      min: 0.1,
      max: 500,
      step: 0.1,
      unit: 'mm',
      unitToggle: true,
      placeholder: 'e.g., 35',
    },
  ],

  // Is this a classic benign lesion?
  classicBenign: {
    id: 'classicBenign',
    label: 'Classic Benign Descriptor',
    tooltip: 'Simple cyst, typical hemorrhagic cyst, dermoid, endometrioma, paraovarian cyst, peritoneal inclusion cyst, hydrosalpinx',
    options: [
      { id: 'no', label: 'No' },
      { id: 'simpleCyst', label: 'Simple Cyst', tooltip: 'Anechoic, thin smooth wall, no solid component, no internal flow' },
      { id: 'hemorrhagicCyst', label: 'Hemorrhagic Cyst', tooltip: 'Reticular pattern of internal echoes (lace-like), no solid component' },
      { id: 'dermoid', label: 'Dermoid', tooltip: 'Echogenic focus with shadowing (dermoid plug/Rokitansky nodule), or diffuse/regional echogenic material' },
      { id: 'endometrioma', label: 'Endometrioma', tooltip: 'Homogeneous low-level echoes (ground glass), no solid component, no color flow within cyst' },
      { id: 'paraovarian', label: 'Paraovarian Cyst', tooltip: 'Extraovarian: separate from ovary, simple cyst in broad ligament (O-RADS 2 at any size)' },
      { id: 'hydrosalpinx', label: 'Hydrosalpinx', tooltip: 'Extraovarian: tubular, folded, incomplete septae, cogwheel sign (O-RADS 2 at any size)' },
      { id: 'peritonealInclusion', label: 'Peritoneal Inclusion Cyst', tooltip: 'Extraovarian: fluid conforming to pelvic peritoneal surfaces around the ovary (O-RADS 2 at any size)' },
    ],
  },

  // Patient-level: decides O-RADS 1 (normal premenopausal follicle) vs 2.
  menopause: {
    id: 'menopause',
    label: 'Menopausal Status',
    tooltip: 'O-RADS 1 (normal ovary with follicle or corpus luteum <=3 cm) applies only before menopause',
    options: [
      { id: 'pre', label: 'Premenopausal' },
      { id: 'post', label: 'Postmenopausal' },
    ],
  },

  papillary: {
    id: 'papillary',
    label: 'Papillary Projections',
    options: [
      { id: 'lt4', label: 'Fewer than 4 (or non-papillary solid)', tooltip: 'O-RADS 4' },
      { id: 'ge4', label: '4 or more', tooltip: 'O-RADS 5' },
    ],
  },

  shadowing: {
    id: 'shadowing',
    label: 'Acoustic Shadowing',
    tooltip: 'Smooth solid lesion with shadowing and color score 1-3 is O-RADS 3',
    options: [
      { id: 'no', label: 'No' },
      { id: 'yes', label: 'Yes' },
    ],
  },

  // Morphology (if not classic benign)
  morphology: {
    id: 'morphology',
    label: 'Morphology',
    options: [
      { id: 'unilocularSmooth', label: 'Unilocular, Smooth', tooltip: 'Unilocular cyst, smooth inner wall, no solid component' },
      { id: 'unilocularIrregular', label: 'Unilocular, Irregular', tooltip: 'Unilocular cyst, irregular inner wall (<3 mm height), no solid component' },
      { id: 'bilocularSmooth', label: 'Bilocular, Smooth', tooltip: 'Single smooth septation, no solid component' },
      { id: 'bilocularIrregular', label: 'Bilocular, Irregular', tooltip: 'Single septation with irregular wall or septation, no solid component' },
      { id: 'multilocularSmooth', label: 'Multilocular, Smooth', tooltip: 'Two or more smooth septations, no solid component' },
      { id: 'multilocularIrregular', label: 'Multilocular, Irregular', tooltip: 'Irregular inner wall or septations, no solid component' },
      { id: 'unilocularSolid', label: 'Unilocular + Solid', tooltip: 'Unilocular cyst with a solid component (>=3 mm), including papillary projections' },
      { id: 'multilocularSolid', label: 'Bi-/Multilocular + Solid', tooltip: 'Bilocular or multilocular cyst with a solid component' },
      { id: 'solidSmooth', label: 'Solid, Smooth', tooltip: 'Solid (>=80% solid) lesion with smooth outer contour' },
      { id: 'solidIrregular', label: 'Solid, Irregular', tooltip: 'Solid lesion with irregular outer contour' },
    ],
  },

  // Color score
  colorScore: {
    id: 'colorScore',
    label: 'Color Score (Doppler)',
    options: [
      { id: '1', label: '1 — No Flow', tooltip: 'No detectable flow' },
      { id: '2', label: '2 — Minimal Flow', tooltip: 'Minimal flow (1-2 small vessels)' },
      { id: '3', label: '3 — Moderate Flow', tooltip: 'Moderate flow (multiple small vessels or one larger vessel)' },
      { id: '4', label: '4 — Abundant Flow', tooltip: 'Very strong / abundant flow (large vessels throughout solid areas)' },
    ],
  },

  // Ascites
  ascites: {
    id: 'ascites',
    label: 'Ascites',
    options: [
      { id: 'absent', label: 'Absent' },
      { id: 'present', label: 'Present' },
    ],
  },

  // Peritoneal nodularity
  peritoneal: {
    id: 'peritoneal',
    label: 'Peritoneal Nodularity',
    options: [
      { id: 'absent', label: 'Absent' },
      { id: 'present', label: 'Present', tooltip: 'Nodular thickening of peritoneum — highly suspicious for carcinomatosis' },
    ],
  },

  // Multi-mass pastes like "Mass 1: ... Mass 2: ..." (or numbered
  // "1. ... 2. ...") split into per-mass segments so each maps to
  // its own mass tab.
  parseSegmentation: { type: 'itemIndex', itemLabel: 'Mass' },

  parseRules: {
    'size': {
      pattern: /(\d*\.?\d+)\s*(?:mm|cm)/,
      group: 1,
      transform: (m) => {
        const val = parseFloat(m[1]);
        return m[0].includes('cm') ? val * 10 : val;
      },
    },
    // Side of the lesion: the first sentence naming a side that is not
    // a normal/unremarkable statement ("Left ovary 4 cm endometrioma.
    // Right ovary normal." -> left).
    'location': {
      pattern: /\b(right|left)\b/,
      transform: (m) => {
        const sentences = m.input.split(/\.(?!\d)|[;\n]/);
        let fallback = null;
        for (const s of sentences) {
          const side = s.match(/\b(right|left)\b/);
          if (!side) continue;
          fallback = fallback || side[1];
          if (!/\b(?:normal|unremarkable|not (?:seen|visualized)|no (?:lesion|mass|cyst))\b/.test(s)) return side[1];
        }
        return fallback;
      },
    },
  },
};
