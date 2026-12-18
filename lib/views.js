// HTML rendering. Every dynamic value goes through escapeHtml to prevent XSS.

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STUDENT, LIMITS } from './config.js';

const PUBLIC_DIR = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'public');

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export const CATEGORY_LABELS = {
  underweight: 'Underweight',
  normal: 'Normal',
  overweight: 'Overweight',
  obese: 'Obese',
  'not-applicable': 'Not applicable (under 18)',
};

const ICONS = { underweight: '▼', normal: '✔', overweight: '▲', obese: '⚠', 'not-applicable': '–' };

export function categoryBadge(category) {
  const label = CATEGORY_LABELS[category] ?? category;
  const icon = ICONS[category] ?? '';
  return `<span class="badge cat-${escapeHtml(category)}">${icon} ${escapeHtml(label)}</span>`;
}

export function footer() {
  return `<footer class="site-footer">
    &copy; 2026 ${escapeHtml(STUDENT.fullName)} &middot; Student ID ${escapeHtml(STUDENT.studentId)} &middot; ${escapeHtml(STUDENT.group)}
    &middot; WT2 Assignment 1 &middot; Variant ${STUDENT.variant}: ${escapeHtml(STUDENT.domain)}
  </footer>`;
}

function layout(title, body) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <header class="site-header">
    <a class="brand" href="/">Clinic BMI</a>
    <nav>
      <a href="/">Calculator</a>
      <a href="/about">About</a>
      <a href="/api/history">History (JSON)</a>
    </nav>
  </header>
  <main class="card">
${body}
  </main>
  ${footer()}
</body>
</html>`;
}

/** The form page. Used for GET / (empty) and for the 400 page (errors + entered values kept). */
export async function renderForm({ values = {}, errors = {} } = {}) {
  const template = await readFile(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
  const fieldError = (key) => (errors[key] ? `<p class="error" role="alert">${escapeHtml(errors[key])}</p>` : '');
  const summary = Object.keys(errors).length
    ? `<div class="error-summary" role="alert"><strong>Please fix ${Object.keys(errors).length} error(s) and submit again.</strong></div>`
    : '';

  const tokens = {
    errors_summary: summary,
    footer: footer(),
    weight: escapeHtml(values.weight),
    height: escapeHtml(values.height),
    age: escapeHtml(values.age),
    weight_error: fieldError('weight'),
    height_error: fieldError('height'),
    age_error: fieldError('age'),
    weight_min: LIMITS.weight.min,
    weight_max: LIMITS.weight.max,
    height_min: LIMITS.height.min,
    height_max: LIMITS.height.max,
    age_min: LIMITS.age.min,
    age_max: LIMITS.age.max,
  };
  return template.replace(/\{\{(\w+)\}\}/g, (match, key) => (key in tokens ? tokens[key] : match));
}

function historyTable(history) {
  if (history.length === 0) return '<p class="notice">No calculations yet.</p>';
  const rows = history
    .map(
      (h) => `<tr>
        <td>${escapeHtml(h.createdAt.replace('T', ' ').slice(0, 19))}</td>
        <td>${escapeHtml(h.input.weight)}</td>
        <td>${escapeHtml(h.input.height)}</td>
        <td>${escapeHtml(h.input.age)}</td>
        <td>${escapeHtml(h.result.bmi)}</td>
        <td>${categoryBadge(h.result.category)}</td>
      </tr>`,
    )
    .join('');
  return `<div class="table-wrap"><table>
    <thead><tr><th>Time (UTC)</th><th>kg</th><th>cm</th><th>Age</th><th>BMI</th><th>Category</th></tr></thead>
    <tbody>${rows}</tbody>
  </table></div>`;
}

export function renderResultPage({ input, result, history }) {
  const range = result.healthyWeightKg
    ? `<p>Healthy weight for ${escapeHtml(input.height)} cm: <strong>${escapeHtml(result.healthyWeightKg.min)} &ndash; ${escapeHtml(result.healthyWeightKg.max)} kg</strong></p>`
    : '';
  const message = result.message ? `<p class="notice">${escapeHtml(result.message)}</p>` : '';

  return layout(
    'BMI result',
    `    <h1>Your result</h1>
    <h2>Input</h2>
    <p>Weight: <strong>${escapeHtml(input.weight)} kg</strong> &middot; Height: <strong>${escapeHtml(input.height)} cm</strong> &middot; Age: <strong>${escapeHtml(input.age)}</strong></p>
    <div class="result-box">
      <div>BMI</div>
      <div class="big">${escapeHtml(result.bmi)}</div>
      <p>${categoryBadge(result.category)}</p>
      ${range}
      ${message}
    </div>
    <div class="actions"><a class="button" href="/">Calculate again</a></div>
    <h2>Last 10 calculations</h2>
    ${historyTable(history)}`,
  );
}

export function renderAboutPage() {
  return layout(
    'About',
    `    <h1>About this project</h1>
    <table>
      <tr><th>Student</th><td>${escapeHtml(STUDENT.fullName)}</td></tr>
      <tr><th>Student ID</th><td>${escapeHtml(STUDENT.studentId)}</td></tr>
      <tr><th>Group</th><td>${escapeHtml(STUDENT.group)}</td></tr>
      <tr><th>Variant</th><td>${STUDENT.variant}</td></tr>
      <tr><th>Domain</th><td>${escapeHtml(STUDENT.domain)}</td></tr>
      <tr><th>Course</th><td>Web Technologies 2 (Back End), Assignment 1</td></tr>
    </table>
    <p class="notice">Plain Node.js server: no Express, no runtime dependencies.</p>`,
  );
}

export function renderErrorPage(status, title, message) {
  return layout(
    `${status} ${title}`,
    `    <h1>${escapeHtml(status)} ${escapeHtml(title)}</h1>
    <p>${escapeHtml(message)}</p>
    <div class="actions"><a class="button" href="/">Back to the calculator</a></div>`,
  );
}
