import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculate, categorize, NOT_ADULT_MESSAGE } from '../lib/calculator.js';

// --- typical inputs (calculated by hand) ---

test('typical: 70 kg, 175 cm, 20 y -> BMI 22.9, normal, range 56.7-76.3', () => {
  // 1.75^2 = 3.0625; 70 / 3.0625 = 22.857...; 18.5 * 3.0625 = 56.656; 24.9 * 3.0625 = 76.256
  assert.deepEqual(calculate({ weight: 70, height: 175, age: 20 }), {
    bmi: 22.9,
    category: 'normal',
    healthyWeightKg: { min: 56.7, max: 76.3 },
  });
});

test('typical: 90 kg, 180 cm, 35 y -> BMI 27.8, overweight, range 59.9-80.7', () => {
  // 1.8^2 = 3.24; 90 / 3.24 = 27.777...; 18.5 * 3.24 = 59.94; 24.9 * 3.24 = 80.676
  assert.deepEqual(calculate({ weight: 90, height: 180, age: 35 }), {
    bmi: 27.8,
    category: 'overweight',
    healthyWeightKg: { min: 59.9, max: 80.7 },
  });
});

// --- boundary values (height 200 cm gives 4 m^2, so BMI = weight / 4 exactly) ---

test('boundary: BMI exactly 18.5 is normal, just below is underweight', () => {
  assert.equal(calculate({ weight: 74, height: 200, age: 30 }).category, 'normal');
  assert.equal(calculate({ weight: 73.9, height: 200, age: 30 }).category, 'underweight');
});

test('boundary: BMI exactly 25.0 is overweight, just below is normal', () => {
  assert.equal(calculate({ weight: 100, height: 200, age: 30 }).category, 'overweight');
  assert.equal(calculate({ weight: 99.9, height: 200, age: 30 }).category, 'normal');
});

test('boundary: BMI exactly 30.0 is obese, just below is overweight', () => {
  assert.equal(calculate({ weight: 120, height: 200, age: 30 }).category, 'obese');
  assert.equal(calculate({ weight: 119.9, height: 200, age: 30 }).category, 'overweight');
});

test('boundary: age 17 is not applicable, age 18 gets a category', () => {
  assert.equal(calculate({ weight: 60, height: 170, age: 17 }).category, 'not-applicable');
  assert.equal(calculate({ weight: 60, height: 170, age: 18 }).category, 'normal');
});

// --- one case per category ---

test('category underweight: 50 kg, 175 cm -> BMI 16.3', () => {
  const r = calculate({ weight: 50, height: 175, age: 25 });
  assert.equal(r.bmi, 16.3);
  assert.equal(r.category, 'underweight');
});

test('category normal: 65 kg, 170 cm -> BMI 22.5', () => {
  const r = calculate({ weight: 65, height: 170, age: 25 });
  assert.equal(r.bmi, 22.5);
  assert.equal(r.category, 'normal');
});

test('category overweight: 85 kg, 175 cm -> BMI 27.8', () => {
  const r = calculate({ weight: 85, height: 175, age: 25 });
  assert.equal(r.bmi, 27.8);
  assert.equal(r.category, 'overweight');
});

test('category obese: 110 kg, 170 cm -> BMI 38.1', () => {
  const r = calculate({ weight: 110, height: 170, age: 25 });
  assert.equal(r.bmi, 38.1);
  assert.equal(r.category, 'obese');
});

test('category not-applicable: under 18 returns a message and no healthy range', () => {
  const r = calculate({ weight: 50, height: 160, age: 15 });
  assert.equal(r.category, 'not-applicable');
  assert.equal(r.healthyWeightKg, null);
  assert.equal(r.message, NOT_ADULT_MESSAGE);
  assert.equal(r.bmi, 19.5); // 50 / 2.56 = 19.53...
});

// --- purity ---

test('calculate does not mutate its input and is deterministic', () => {
  const input = Object.freeze({ weight: 70, height: 175, age: 20 });
  assert.deepEqual(calculate(input), calculate(input));
});

test('categorize uses the unrounded value (24.96 rounds to 25.0 but is still normal)', () => {
  assert.equal(categorize(24.96), 'normal');
});
