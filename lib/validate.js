// Server-side validation. Returns { ok, values, errors } and collects ALL errors at once.
// Strings are converted to numbers only AFTER they pass a format check,
// because Number("") is 0 and Number(" ") is 0, which would silently accept empty fields.

import { LIMITS, HISTORY_LIMITS } from './config.js';

const DECIMAL_RE = /^\d+(\.\d+)?$/;
const INTEGER_RE = /^\d+$/;

function check(raw, label, { min, max }, unit, integer = false) {
  const text = String(raw ?? '').trim();
  const range = `${label} must be between ${min} and ${max}${unit ? ' ' + unit : ''}`;

  if (text === '') return { error: `${label} is required` };
  if (!(integer ? INTEGER_RE : DECIMAL_RE).test(text)) {
    return { error: integer ? `${label} must be a whole number` : `${label} must be a number` };
  }
  const value = Number(text);
  if (value < min || value > max) return { error: range };
  return { value };
}

/**
 * @param {Record<string, unknown>} raw raw fields: strings from a form body or a query string
 */
export function validate(raw = {}) {
  const errors = {};
  const values = {};

  const fields = [
    ['weight', 'Weight', LIMITS.weight, 'kg', false],
    ['height', 'Height', LIMITS.height, 'cm', false],
    ['age', 'Age', LIMITS.age, 'years', true],
  ];

  for (const [key, label, limits, unit, integer] of fields) {
    const r = check(raw[key], label, limits, unit, integer);
    if (r.error) errors[key] = r.error;
    else values[key] = r.value;
  }

  const ok = Object.keys(errors).length === 0;
  return { ok, values: ok ? values : {}, errors };
}

/** Validates ?limit= of GET /api/history. Missing means the default. */
export function validateLimit(raw) {
  if (raw === undefined) return { ok: true, value: HISTORY_LIMITS.default, errors: {} };
  const text = String(raw).trim();
  const value = Number(text);
  if (!INTEGER_RE.test(text) || value < HISTORY_LIMITS.min || value > HISTORY_LIMITS.max) {
    return {
      ok: false,
      errors: { limit: `Limit must be a whole number between ${HISTORY_LIMITS.min} and ${HISTORY_LIMITS.max}` },
    };
  }
  return { ok: true, value, errors: {} };
}
