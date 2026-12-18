import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate, validateLimit } from '../lib/validate.js';

test('valid input is converted to numbers', () => {
  const r = validate({ weight: '70.5', height: '175', age: '20' });
  assert.equal(r.ok, true);
  assert.deepEqual(r.values, { weight: 70.5, height: 175, age: 20 });
});

test('empty and missing fields are errors, not zero', () => {
  const r = validate({ weight: '', height: '   ' });
  assert.equal(r.ok, false);
  assert.equal(r.errors.weight, 'Weight is required');
  assert.equal(r.errors.height, 'Height is required');
  assert.equal(r.errors.age, 'Age is required');
});

test('all errors are returned at once, one message per field', () => {
  const r = validate({ weight: '5', height: '300', age: '200' });
  assert.deepEqual(Object.keys(r.errors).sort(), ['age', 'height', 'weight']);
  assert.equal(r.errors.height, 'Height must be between 50 and 250 cm');
});

test('non-numeric, negative and exponent notations are rejected', () => {
  assert.equal(validate({ weight: 'abc', height: '170', age: '30' }).errors.weight, 'Weight must be a number');
  assert.ok(validate({ weight: '-70', height: '170', age: '30' }).errors.weight);
  assert.ok(validate({ weight: '1e2', height: '170', age: '30' }).errors.weight);
});

test('age must be a whole number', () => {
  assert.equal(validate({ weight: '70', height: '170', age: '30.5' }).errors.age, 'Age must be a whole number');
});

test('limits are inclusive', () => {
  assert.equal(validate({ weight: '20', height: '50', age: '1' }).ok, true);
  assert.equal(validate({ weight: '300', height: '250', age: '120' }).ok, true);
  assert.equal(validate({ weight: '19.9', height: '50', age: '1' }).ok, false);
});

test('validateLimit: default, valid and invalid values', () => {
  assert.equal(validateLimit(undefined).value, 20);
  assert.equal(validateLimit('1').value, 1);
  assert.equal(validateLimit('100').value, 100);
  for (const bad of ['0', '101', '-5', 'abc', '', '1.5']) {
    assert.equal(validateLimit(bad).ok, false, `limit=${bad}`);
  }
});
