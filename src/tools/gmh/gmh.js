import '../../styles/base.css';
import '../../styles/forms.css';
import './gmh.css';
import '../../components/report-output.js';
import '../../components/auth-ui.js';
import { renderReport, renderBlocks } from '../../core/report.js';
import { renderEditorContent } from '../../core/pill-editor.js';
import { gmhDefinition } from './definition.js';
import { calculateGmh } from './calculator.js';
import { parseSegmentedFindings } from '../../core/parser.js';
import { gmhTemplates } from './templates.js';
import { trackEvent } from '../../core/storage.js';
import { initKeyboardShortcuts } from '../../core/keyboard-shortcuts.js';
import '../../core/tool-name.js';

function init() {
  trackEvent('tool:gmh:opens');
  const stepContainer = document.getElementById('step-container');
  const reportEl = document.querySelector('report-output');
  const badgeGrade = document.getElementById('badge-grade');
  const additionalFindingsEl = document.getElementById('additional-findings');

  reportEl.toolId = gmhDefinition.id;
  reportEl.definition = gmhDefinition;
  reportEl.setTemplates(gmhTemplates);

  const formState = { grade: null, side: null, rightGrade: null, leftGrade: null };
  let studyAdditionalFindings = '';
  additionalFindingsEl.addEventListener('input', () => { studyAdditionalFindings = additionalFindingsEl.value; updateReport(); });

  function buildUI() {
    stepContainer.innerHTML = '';

    // Side
    const sideCard = document.createElement('div');
    sideCard.className = 'card';
    sideCard.innerHTML = `<div class="input-group"><label>Side</label><div class="toggle-group">${gmhDefinition.sideOptions.map((o) => `<button class="toggle-group__btn ${formState.side === o.id ? 'toggle-group__btn--active' : ''}" data-value="${o.id}">${o.label}</button>`).join('')}</div></div>`;
    sideCard.querySelectorAll('.toggle-group__btn').forEach((btn) => {
      btn.addEventListener('click', () => { formState.side = btn.dataset.value; buildUI(); });
    });
    stepContainer.appendChild(sideCard);

    // Grade: one card, or one per side in bilateral mode (asymmetric bleeds).
    if (formState.side === 'bilateral') {
      gradeCard('Right Hemorrhage Grade', 'rightGrade', true);
      gradeCard('Left Hemorrhage Grade', 'leftGrade', true);
    } else {
      gradeCard('Hemorrhage Grade', 'grade', false);
    }
    update();
  }

  function gradeCard(title, key, allowNone) {
    const opts = [...(allowNone ? [{ id: 'none', label: 'None', description: 'No hemorrhage on this side' }] : []), ...gmhDefinition.grades];
    const card = document.createElement('div');
    card.className = 'step-card card';
    card.innerHTML = `<div class="step-card__question">${title}</div><div style="display:flex; flex-direction:column; gap:var(--space-xs);">${opts.map((g) => `<button class="benign-choice ${formState[key] === g.id ? 'benign-choice--active' : ''}" data-grade="${g.id}" style="text-align:left; justify-content:flex-start;">${g.label} - ${g.description}</button>`).join('')}</div>`;
    card.querySelectorAll('.benign-choice').forEach((btn) => {
      btn.addEventListener('click', () => { formState[key] = btn.dataset.grade; card.querySelectorAll('.benign-choice').forEach((b) => b.classList.toggle('benign-choice--active', b.dataset.grade === formState[key])); update(); });
    });
    stepContainer.appendChild(card);
  }

  function update() { const r = calculateGmh(formState); badgeGrade.textContent = r.grade; badgeGrade.dataset.level = r.level; updateReport(); }

  function updateReport() {
    const data = calculateGmh(formState);
    reportEl.renderFn = (config, _data) => {
      if (config.editorContent) { let text = renderEditorContent(config.editorContent, config.pillStates, data); if (studyAdditionalFindings.trim()) text += '\n\n' + (config.sectionHeaders?.additionalFindings ?? 'Other findings:') + '\n' + studyAdditionalFindings.trim(); return text; }
      const blocks = config.blocks || []; const headers = config.sectionHeaders || {}; const sections = [];
      sections.push((headers.findings ?? 'FINDINGS:') + '\n' + renderBlocks(blocks, data, false));
      if ((config.customBlocks || []).length > 0) sections.push(config.customBlocks.map((cb) => cb.text).join('\n'));
      sections.push((headers.additionalFindings ?? 'Other findings:') + '\n' + (studyAdditionalFindings.trim() || 'None.'));
      if (config.impression?.enabled && config.impression?.template) sections.push((headers.impression ?? 'IMPRESSION:') + '\n' + renderReport(config.impression.template, data));
      return sections.join('\n\n');
    };
    reportEl.updateReport(data);
  }

  const parseBtn = document.getElementById('parse-btn');
  const parseInput = document.getElementById('parse-input');
  const parseStatus = document.getElementById('parse-status');
  parseBtn.addEventListener('click', () => {
    const text = parseInput.value.trim();
    if (!text) return;
    // Laterality-aware: per-side grades go to bilateral mode.
    const { segments, ungrouped, unmatchedSentences } = parseSegmentedFindings(text, gmhDefinition);
    Object.assign(formState, { grade: null, rightGrade: null, leftGrade: null });
    const bySide = Object.fromEntries(segments.filter((sg) => sg.formState.grade).map((sg) => [sg.key, sg.formState.grade]));
    if (bySide.right && bySide.left) {
      Object.assign(formState, { side: 'bilateral', rightGrade: bySide.right, leftGrade: bySide.left });
    } else if (bySide.right || bySide.left) {
      Object.assign(formState, { side: bySide.right ? 'right' : 'left', grade: bySide.right || bySide.left });
    } else if (ungrouped.formState.grade) {
      formState.grade = ungrouped.formState.grade;
      if (ungrouped.formState.side && ungrouped.formState.side !== 'bilateral') formState.side = ungrouped.formState.side;
      else if (formState.side === 'bilateral') formState.side = null;
    }
    const matched = [...new Set([...segments.flatMap((sg) => sg.matched), ...ungrouped.matched])];
    const unmatched = [];
    const remainder = unmatchedSentences.join(' ');
    additionalFindingsEl.value = remainder || '';
    studyAdditionalFindings = additionalFindingsEl.value;
    buildUI();
    const total = matched.length + unmatched.length;
    parseStatus.textContent = `Matched ${matched.length}/${total}${remainder ? ' — remainder in Additional Findings' : ''}`;
    parseStatus.className = 'parse-panel__status parse-panel__status--success';
    setTimeout(() => { parseStatus.textContent = ''; parseStatus.className = 'parse-panel__status'; }, 5000);
  });
  buildUI();
  initKeyboardShortcuts({ container: stepContainer });
}

document.addEventListener('DOMContentLoaded', init);
