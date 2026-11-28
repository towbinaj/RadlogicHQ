/**
 * Fetal brain biometry calculator.
 * Compares measurements to GA-specific reference means.
 */

import { BPD_MEANS, dovjakTcdCentiles } from './definition.js';

export function calculateFetalBiometry(formState) {
  const { ga, bpd, cerebellum, cisternaMagna } = formState;
  const hasGa = ga != null && ga >= 20 && ga <= 40;

  // BPD comparison
  const hasBpd = bpd != null && bpd > 0;
  let bpdMean = null;
  let bpdDiff = null;
  let bpdInterpretation = '';
  if (hasGa && hasBpd) {
    bpdMean = BPD_MEANS[ga] || null;
    if (bpdMean) {
      bpdDiff = Math.round((bpd - bpdMean) * 10) / 10;
      // BPD reference means are approximate (no verified centile table).
      if (Math.abs(bpdDiff) <= 5) bpdInterpretation = 'Within 5 mm of approximate reference mean';
      else if (bpdDiff > 5) bpdInterpretation = 'More than 5 mm above approximate reference mean';
      else bpdInterpretation = 'More than 5 mm below approximate reference mean';
    }
  }

  // Cerebellar diameter comparison
  const hasCerebellum = cerebellum != null && cerebellum > 0;
  let cerebellumMean = null;
  let cerebellumDiff = null;
  let cerebellumInterpretation = '';
  if (hasGa && hasCerebellum) {
    // Dovjak 2021 fetal MRI centiles (coronal transcerebellar diameter).
    const c = dovjakTcdCentiles(ga);
    if (c) {
      cerebellumMean = c.p50;
      cerebellumDiff = Math.round((cerebellum - c.p50) * 10) / 10;
      if (cerebellum < c.p5) cerebellumInterpretation = 'Below 5th centile';
      else if (cerebellum > c.p95) cerebellumInterpretation = 'Above 95th centile';
      else cerebellumInterpretation = 'Within normal range (5th-95th centile)';
    }
  }

  // Cisterna magna — normal 2-10mm, GA-independent
  const hasCm = cisternaMagna != null && cisternaMagna >= 0;
  let cmInterpretation = '';
  if (hasCm) {
    if (cisternaMagna >= 2 && cisternaMagna <= 10) cmInterpretation = 'Normal (2\u201310 mm)';
    else if (cisternaMagna > 10) cmInterpretation = 'Enlarged (>10 mm)';
    else cmInterpretation = 'Small (<2 mm)';
  }

  return {
    anyMeasurement: hasBpd || hasCerebellum || hasCm,
    gaLabel: hasGa ? `${ga} weeks` : '',
    gaProvided: hasGa,
    bpdLabel: hasBpd ? `${bpd} mm` : '--',
    bpdProvided: hasBpd,
    bpdMean: bpdMean != null ? `${bpdMean} mm` : '',
    bpdDiff: bpdDiff != null ? `${bpdDiff >= 0 ? '+' : ''}${bpdDiff} mm` : '',
    bpdInterpretation,
    bpdInterpretationProvided: !!bpdInterpretation,
    cerebellumLabel: hasCerebellum ? `${cerebellum} mm` : '--',
    cerebellumProvided: hasCerebellum,
    cerebellumMean: cerebellumMean != null ? `${cerebellumMean} mm` : '',
    cerebellumDiff: cerebellumDiff != null ? `${cerebellumDiff >= 0 ? '+' : ''}${cerebellumDiff} mm` : '',
    cerebellumInterpretation,
    cerebellumInterpretationProvided: !!cerebellumInterpretation,
    cmLabel: hasCm ? `${cisternaMagna} mm` : '--',
    cmProvided: hasCm,
    cmInterpretation,
    cmInterpretationProvided: !!cmInterpretation,
    level: 0,
  };
}
