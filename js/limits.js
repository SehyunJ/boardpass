// Body input limits and unit math, shared by app.js and tests/limits.mjs so the test checks the code the page runs.
// Not in sizing.js: that file mirrors sizing_ref.py, which has no input limits.

// What the checks accept (Dec 17: the Body wheels, now rulers, used to offer 4'0", 7'0", 27 kg and 150 kg, which these turn down)
export const LIMITS = { cm: [122, 213], lb: [60, 330] };
export const BOOT_RANGE = { "US M": [4, 16], "US W": [5, 17], Mondo: [22, 34] };
// The ticks each Body ruler lists, per unit. Inches and kg are the limits rounded inward (49 to 83 in, 28 to 149 kg)
export const SPAN = {
  cm: LIMITS.cm, in: [Math.ceil(LIMITS.cm[0] / 2.54), Math.floor(LIMITS.cm[1] / 2.54)],
  lb: LIMITS.lb, kg: [Math.ceil(LIMITS.lb[0] / 2.20462), Math.floor(LIMITS.lb[1] / 2.20462)],
};

export const inside = (v, [a, b]) => v >= a && v <= b;
export const clamp = (v, [a, b]) => Math.min(b, Math.max(a, v));
export const range = (a, b, step = 1) => Array.from({ length: Math.round((b - a) / step) + 1 }, (_, i) => +(a + i * step).toFixed(1));

// A shown value (total inches or cm, lb or kg) to the stored one (cm, lb)
export const toCm = (v, imperial) => (imperial ? v * 2.54 : v);
export const toLb = (v, imperial) => (imperial ? v : v * 2.20462);
// A stored value to the shown one after a units switch, rounded into the ruler's ticks
// (330 lb used to show as 150 kg, which reads back as 330.7 lb and switched Next off)
export const showHeight = (cm, imperial) => (imperial ? clamp(Math.round(cm / 2.54), SPAN.in) : clamp(Math.round(cm), SPAN.cm));
export const showWeight = (lb, imperial) => (imperial ? clamp(Math.round(lb), SPAN.lb) : clamp(Math.round(lb / 2.20462), SPAN.kg));
