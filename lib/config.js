// Central place for constants shared by the server, the validation and the HTML form.
// The form limits are rendered from LIMITS, so client-side and server-side checks always match.

export const STUDENT = {
  fullName: 'Anuar Yelansar',
  studentId: '254693',
  group: 'SE-2522',
  variant: 14,
  domain: 'Clinic Appointments',
};

export const LIMITS = {
  weight: { min: 20, max: 300 }, // kg
  height: { min: 50, max: 250 }, // cm
  age: { min: 1, max: 120 }, // years, whole number
};

export const BODY_LIMIT_BYTES = 10 * 1024; // 10 KB

export const HISTORY_LIMITS = { min: 1, max: 100, default: 20 };
