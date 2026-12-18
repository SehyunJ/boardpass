// Board length as a board ruler (Dec 17, Figma page 04 "Dec 17 · Board length, board ruler (states)", notes 80 to 84).
// The track is the board itself: pill nose and tail with a small waist, drawn as an SVG at the box's real width.
// 1 cm ticks slide under a thin needle fixed at the center, like the Body rulers (it is the same createRuler, so
// drag acceleration, keyboard, touch, the wheel and the one-live-row rule all carry over).
//
// - The recommended range is tall accent ticks, the rest short faint ticks, the two ends of the range a little taller.
// - A fixed fade (CSS mask on the ticks) keeps them full around the needle and lets them fade out toward nose and tail.
// - "Recommended" sticks: inside the range it sits right over the needle, so the needle points at it. Outside the
//   range it is held at the nearest end of the blue ticks and moves with them. Its center is the needle clamped to
//   the blue tick span, so it never jumps while the board is dragged.
// - The needle is accent only while it points at Recommended (in hand and inside the range), muted otherwise.
//   The accent board outline alone says the ruler is in hand.
// - The length sits inside the board's tail (Dec 17 round 2), so the tick fade ends before it: on a narrow board the
//   fade pulls in toward the needle on both sides, and the label fades with the blue tick it marks.
import { createRuler } from "./ruler.js?v=20261217";

const NS = "http://www.w3.org/2000/svg";
const GAP = 12;  // the tick fade ends this far before the length in the tail
const FADE = 0.34; // the widest fade, as a share of the board width each side of the needle (Figma "Fade mask")

// The board outline inside a W × H box, inset half a pixel so a 1 px stroke stays inside it.
// Each long edge dips by D at the middle: a cubic with both handles K deep peaks at 0.75 K.
function boardPath(W, H, D) {
  const i = 0.5, w = W - 2 * i, h = H - 2 * i;
  const R = h / 2, L = w - 2 * R, k = 0.5523 * R, K = D / 0.75;
  const x = (v) => +(v + i).toFixed(2), y = x;
  return [
    `M ${x(R)} ${y(0)}`,
    `C ${x(R + L / 3)} ${y(K)} ${x(R + (2 * L) / 3)} ${y(K)} ${x(w - R)} ${y(0)}`,
    `C ${x(w - R + k)} ${y(0)} ${x(w)} ${y(R - k)} ${x(w)} ${y(R)}`,
    `C ${x(w)} ${y(R + k)} ${x(w - R + k)} ${y(h)} ${x(w - R)} ${y(h)}`,
    `C ${x(w - R - L / 3)} ${y(h - K)} ${x(R + L / 3)} ${y(h - K)} ${x(R)} ${y(h)}`,
    `C ${x(R - k)} ${y(h)} ${x(0)} ${y(R + k)} ${x(0)} ${y(R)}`,
    `C ${x(0)} ${y(R - k)} ${x(R - k)} ${y(0)} ${x(R)} ${y(0)}`,
    "Z",
  ].join(" ");
}

export function createBoardRuler(root, { label, onPick, valueEl, recEl, top }) {
  root.classList.add("board-rule");
  let items = [], rec = [0, 0], key = "", shown = null, on = false, z = 0;

  const ruler = createRuler(root, {
    label,
    valueBox: false,
    tickClass: (it) => (it.v >= rec[0] && it.v <= rec[1] ? "is-rec" : it.v === items[0].v || it.v === items[items.length - 1].v ? "is-end" : ""),
    onPick: (it) => { shown = it.v; onPick(it.v); },
    onPaint: (pos, it) => { if (on) place(pos, it); },
  });
  const track = ruler.track;
  root.append(valueEl); // after the track, so it paints over the board fill

  // the board shape sits under the ticks and the needle. The ring path only shows on keyboard focus
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "bshape");
  svg.setAttribute("aria-hidden", "true");
  const ring = document.createElementNS(NS, "path");
  ring.setAttribute("class", "bshape-ring");
  const body = document.createElementNS(NS, "path");
  body.setAttribute("class", "bshape-body");
  svg.append(ring, body);
  track.prepend(svg);

  function shape() {
    const W = track.clientWidth, H = track.clientHeight;
    if (!W || !H) return;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const d = boardPath(W, H, Math.round(H / 20)); // 4 px at 80 tall, 3 px at 56 on phones
    ring.setAttribute("d", d);
    body.setAttribute("d", d);
    // how far out from the needle the ticks reach: 34% of the width, less when that would run under the length
    z = Math.max(0, Math.min(FADE * W, W / 2 - (W - valueEl.offsetLeft) - GAP));
    root.style.setProperty("--z", `${z.toFixed(1)}px`);
  }
  new ResizeObserver(shape).observe(track);

  const pitch = () => parseFloat(getComputedStyle(root).getPropertyValue("--rule-pitch")) || 20;

  // pos: ticks from the first one, with the fraction, so the label glides with the ticks while they move
  function place(pos, it) {
    if (it) valueEl.textContent = it.label;
    const P = pitch();
    const cur = items[0].v + pos;
    // the needle clamped to the blue tick span, as an offset from the needle (the middle of the box)
    let off = Math.min(Math.max(0, (rec[0] - cur) * P), (rec[1] - cur) * P);
    // The label fades with the blue tick it marks: full up to the half-fade point, gone where the ticks are gone.
    // On a wide board that never happens inside the reach. On a narrow one (phones, about 900 px wide screens) it
    // keeps the label from standing over ticks that are no longer there. The note line says what the pick does.
    const a = Math.abs(off);
    const fade = z && a > z / 2 ? Math.max(0, (z - a) / (z / 2)) : 1;
    const half = top.clientWidth / 2, w = recEl.offsetWidth;
    if (half && w) off = Math.min(Math.max(off, w / 2 - half), half - w / 2); // never past the row's edges
    recEl.style.setProperty("--rec-x", `${off.toFixed(1)}px`);
    recEl.style.opacity = fade < 1 ? fade.toFixed(2) : "";
    const at = items[0].v + Math.round(pos);
    root.classList.toggle("is-in", at >= rec[0] && at <= rec[1]);
  }

  return {
    get track() { return track; },

    // lo, hi: the slider's reach. rec: [first, last] recommended cm. value: the chosen length. Off: nothing to size yet
    update({ lo, hi, rec: r, value, enabled }) {
      on = enabled;
      root.classList.toggle("is-off", !enabled);
      track.tabIndex = enabled ? 0 : -1;
      if (!enabled) { valueEl.textContent = "– cm"; root.classList.remove("is-in"); return; }
      // a length picked before the range moved (the rider changed height after picking) stays reachable
      const a = Math.min(lo, value), b = Math.max(hi, value);
      const next = `${a}-${b}-${r[0]}-${r[1]}`;
      if (next !== key) {
        key = next; rec = r;
        items = Array.from({ length: b - a + 1 }, (_, i) => ({ v: a + i, label: `${a + i} cm` }));
        ruler.setItems(items, value);
        ruler.setValue(value, true);
        shown = value;
      } else if (value !== shown) {
        ruler.setValue(value, true);
        shown = value;
      }
    },

    relayout() { shape(); ruler.relayout(); },
  };
}
