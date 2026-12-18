// Port of docs/validation/sizing_ref.py (rules v0.1, after the Dec 12 benchmark).
// Keep the two in step: tests/parity.mjs checks this file against the Python output.

export const RULES = {
  base_len: 143, base_lb: 110, slope: 0.2, half: 2.5, learn_len: -2,
  min_lb: 90, max_lb: 240, chin: 0.86, nose: 0.92,
  gray: 28, wide: 29.5, gray_txt: "255-263 mm", wide_mm: 265, wide_step: 4,
  m_add: 18, w_add: 16.5,
  s_max: 7.5, m_min: 8, m_max: 10, l_min: 10.5,
  flex_floor: 3, learn_flex: -1, learn_front: 15, learn_back: 0,
  learn_prof: "Rocker-leaning hybrid",
  stance_f: 0.3, stance_half: 1.5, step: 3,
};

export const STYLES = ["freestyle", "all-mountain", "carving", "freeride"]; // tie order

export const STYLE = {
  "freestyle": { len: -2.5, fmin: 3, fmax: 5, front: 15, back: -15, stance: 2,
    profile: "Hybrid rocker or flat", shape: "True twin" },
  "all-mountain": { len: 0, fmin: 4, fmax: 6, front: 15, back: -6, stance: 1,
    profile: "Hybrid camber", shape: "Directional twin" },
  "carving": { len: 2, fmin: 6, fmax: 8, front: 27, back: 12, stance: 0,
    profile: "Camber", shape: "Directional" },
  "freeride": { len: 2.5, fmin: 6, fmax: 8, front: 21, back: 3, stance: 1,
    profile: "Camber with rocker nose", shape: "Directional, often tapered" },
};

/** Excel ROUND: half away from zero. Same epsilon as the Python reference. */
export function xround(x, nd = 0) {
  const m = 10 ** nd;
  const v = Math.floor(Math.abs(x) * m + 0.5 + 1e-9);
  return (x < 0 ? -v : v) / m;
}

export function card({ weight, height, boot, weightUnit = "lb", heightUnit = "cm",
  bootSystem = "US M", ability = "Cruising", mix = null }) {
  const r = RULES;
  const lb = weightUnit === "kg" ? weight * 2.20462 : weight;
  const cm = heightUnit === "in" ? height * 2.54 : height;
  const mondo = bootSystem === "Mondo" ? boot : boot + (bootSystem === "US W" ? r.w_add : r.m_add);
  const usm = mondo - r.m_add;

  mix = mix || {};
  let total = 0;
  for (const s of STYLES) total += mix[s] || 0;
  const w = {};
  for (const s of STYLES) w[s] = total ? (mix[s] || 0) / total : (s === "all-mountain" ? 1 : 0);
  const learning = ability === "Learning" ? 1 : 0;
  let main = STYLES[0];
  for (const s of STYLES) if (w[s] > w[main]) main = s; // first index wins ties

  const blend = (key) => {
    let sum = 0;
    for (const s of STYLES) sum += w[s] * STYLE[s][key];
    return sum;
  };

  const center = r.base_len + r.slope * (lb - r.base_lb) + blend("len") + learning * r.learn_len;
  const lmin = xround(center - r.half);
  const lmax = xround(center + r.half);
  let note;
  if (lb < r.min_lb || lb > r.max_lb) note = "outside weight range";
  else if (center < cm * r.chin) note = "below chin";
  else if (center > cm * r.nose) note = "above nose";
  else note = "";

  let width;
  if (mondo < r.gray) width = "Regular";
  else if (mondo < r.wide) width = `Gray zone (${r.gray_txt})`;
  else width = `Wide (${xround(r.wide_mm + r.wide_step * (mondo - r.wide)).toFixed(0)} mm+)`;

  const fmin = Math.max(r.flex_floor, xround(blend("fmin") + learning * r.learn_flex));
  const fmax = Math.max(fmin, xround(blend("fmax") + learning * r.learn_flex));

  let binding;
  if (usm <= r.s_max) binding = "S";
  else if (usm < r.m_min) binding = "S or M";
  else if (usm <= r.m_max) binding = "M";
  else if (usm < r.l_min) binding = "M or L";
  else binding = "L";

  const stanceC = cm * r.stance_f + blend("stance");
  const smin = xround(stanceC - r.stance_half);
  const smax = xround(stanceC + r.stance_half);
  let front, back;
  if (learning) { front = r.learn_front; back = r.learn_back; }
  else {
    front = xround(blend("front") / r.step) * r.step;
    back = xround(blend("back") / r.step) * r.step;
  }

  return {
    lb, cm, mondo, usm, main, center,
    length: [Math.trunc(lmin), Math.trunc(lmax)], note, width,
    flex: [Math.trunc(fmin), Math.trunc(fmax)],
    profile: learning ? r.learn_prof : STYLE[main].profile,
    shape: STYLE[main].shape, binding,
    stance: [Math.trunc(smin), Math.trunc(smax)],
    angles: [Math.trunc(front) + 0, Math.trunc(back) + 0],
  };
}

/** Chin and nose marks for a rider height in cm. */
export function bodyMarks(cm) {
  return { chin: cm * RULES.chin, nose: cm * RULES.nose };
}
