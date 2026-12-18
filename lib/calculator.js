// Pure BMI calculator for Variant 14. No I/O: numbers in, object out.
// Only the returned values are rounded; the category uses the unrounded BMI.

export const BMI_BOUNDS = {
  underweight: 18.5, // BMI < 18.5
  normal: 25, // 18.5 <= BMI < 25
  overweight: 30, // 25 <= BMI < 30, obese from 30
};

// Healthy weight range for a given height uses the WHO "normal" band 18.5 - 24.9.
const HEALTHY_BMI_MIN = 18.5;
const HEALTHY_BMI_MAX = 24.9;

export const ADULT_AGE = 18;

export const NOT_ADULT_MESSAGE =
  'Adult BMI categories do not apply to people under 18. Please consult a paediatrician.';

function round1(x) {
  return Math.round(x * 10) / 10;
}

export function categorize(bmi) {
  if (bmi < BMI_BOUNDS.underweight) return 'underweight';
  if (bmi < BMI_BOUNDS.normal) return 'normal';
  if (bmi < BMI_BOUNDS.overweight) return 'overweight';
  return 'obese';
}

/**
 * @param {{weight: number, height: number, age: number}} input weight in kg, height in cm, age in years
 * @returns {{bmi: number, category: string, healthyWeightKg: {min: number, max: number} | null, message?: string}}
 */
export function calculate({ weight, height, age }) {
  const meters = height / 100;
  const bmi = weight / (meters * meters);

  if (age < ADULT_AGE) {
    return {
      bmi: round1(bmi),
      category: 'not-applicable',
      healthyWeightKg: null,
      message: NOT_ADULT_MESSAGE,
    };
  }

  return {
    bmi: round1(bmi),
    category: categorize(bmi),
    healthyWeightKg: {
      min: round1(HEALTHY_BMI_MIN * meters * meters),
      max: round1(HEALTHY_BMI_MAX * meters * meters),
    },
  };
}
