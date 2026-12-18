// Snowboard Setup Card prototype. Flow v0.2, layout v0.3 (B-led mix).
// Numbers come from sizing.js, a tested port of docs/validation/sizing_ref.py.
import { card, xround, RULES, STYLE } from "./sizing.js?v=20261217";
import { createRuler } from "./ruler.js?v=20261217";
import { createBoardRuler } from "./board-ruler.js?v=20261217";
import { LIMITS, BOOT_RANGE, SPAN, inside, range, toCm, toLb, showHeight, showWeight } from "./limits.js?v=20261217";
import { qr } from "./qr.js?v=20261217";
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const STEPS = ["landing", "style", "body", "bindings", "card"];

const UI_STYLE = {
  carving: { key: "carving", name: "Carving" },
  park: { key: "freestyle", name: "Park" },
  powder: { key: "freeride", name: "Powder & trees" },
  allmountain: { key: "all-mountain", name: "A bit of everything" },
};

const WHY = {
  flex: {
    carving: "Stiffer holds an edge at speed.",
    park: "Softer is forgiving on rails and landings.",
    powder: "Stiffer stays stable in deep snow and at speed.",
    allmountain: "Medium. Forgiving at low speed, steady when you push.",
  },
  profile: {
    carving: "Full camber grips the whole edge through a carve.",
    park: "Loose and catch-free on rails, boxes and butters.",
    powder: "The rocker nose floats, camber underfoot still holds.",
    allmountain: "Camber for grip, a little rocker for float. Works everywhere.",
  },
  shape: {
    carving: "Built to ride one way, nose first.",
    park: "Same both ways, so riding switch feels normal.",
    powder: "A wider nose and narrower tail keep the nose up.",
    allmountain: "Twin feel with a little more nose for soft snow.",
  },
};

const BOOT_PH = { "US M": "10.5", "US W": "9", Mondo: "28.5" };
const ANG = { front: [0, 30], back: [-21, 15] };

// ---------- state ----------
const S = {
  step: "landing", max: 0, style: null, units: "imperial",
  cm: null, lb: null, bootSys: "US M", boot: null,
  len: null, stance: "regular", front: null, back: null,
};

// ---------- helpers ----------
const kgOf = (lb) => lb / 2.20462;
const ftIn = (cm) => {
  const t = cm / 2.54; let ft = Math.floor(t / 12); let inch = Math.round(t - ft * 12);
  if (inch === 12) { ft += 1; inch = 0; }
  return [ft, inch];
};
const deg = (a) => (a > 0 ? `+${a}°` : a < 0 ? `−${Math.abs(a)}°` : "0°");
const num = (v) => (Number.isInteger(v) ? String(v) : String(+v.toFixed(1)));
const heightTxt = () => (S.units === "imperial" ? (([f, i]) => `${f}'${i}"`)(ftIn(S.cm)) : `${Math.round(S.cm)} cm`);
const weightTxt = () => (S.units === "imperial" ? `${Math.round(S.lb)} lb` : `${Math.round(kgOf(S.lb))} kg`);
const bootTxt = () => `${S.bootSys} ${num(S.boot)}`;

function bodyValid() {
  return inside(S.cm, LIMITS.cm) && inside(S.lb, LIMITS.lb) && inside(S.boot, BOOT_RANGE[S.bootSys]);
}
function rec() {
  if (!S.style || !bodyValid()) return null;
  return card({ weight: S.lb, height: S.cm, boot: S.boot, bootSystem: S.bootSys, mix: { [UI_STYLE[S.style].key]: 100 } });
}
const chosenLen = (r) => (S.len ?? xround(r.center));
const angles = (r) => [S.front ?? r.angles[0], S.back ?? r.angles[1]];

function lenStatus(r) {
  const L = chosenLen(r);
  if (r.note === "outside weight range") return { warn: true, text: "Outside common charts. Ask a shop." };
  if (L < r.cm * RULES.chin) return { warn: true, mark: "chin", text: "Below your chin: feels short at speed." };
  if (L > r.cm * RULES.nose) return { warn: true, mark: "nose", text: "Past your nose: harder to turn." };
  if (L < r.length[0]) return { text: "Shorter: quicker to turn, less stable." };
  if (L > r.length[1]) return { text: "Longer: more stable, slower to turn." };
  return { in: true, text: "Inside the recommended range." };
}
function widthInfo(r) {
  if (r.width === "Regular") return { v: "Regular", sub: "", live: "Regular", why: `Your ${bootTxt()} boots fit a regular waist without toe drag.` };
  if (r.width.startsWith("Gray")) return { v: "Regular or mid-wide", sub: "255-263 mm", live: "Reg or mid", why: `${bootTxt()} sits between regular and wide. Check toe overhang in the shop.` };
  const mm = r.width.match(/\d+/)[0];
  return { v: "Wide", sub: `${mm} mm+`, live: `Wide ${mm}+`, why: "Big boots. A wide waist stops your toes from dragging in turns." };
}
function angleWhy(r) {
  const [f, b] = angles(r);
  if (S.front !== null || S.back !== null) {
    if (f !== r.angles[0] || b !== r.angles[1]) return `Your pick. Recommended ${deg(r.angles[0])} / ${deg(r.angles[1])}.`;
  }
  if (b < 0 && f === -b) return "Even duck. Lands switch as easily as forward.";
  if (b < 0) return "Mild duck. Rides forward and switch.";
  return "Both feet point toward the nose. Holds a carve.";
}

// ---------- navigation ----------
function canGo(step) {
  const i = STEPS.indexOf(step);
  if (i > S.max) return false;
  if (i >= 2 && !S.style) return false;
  if (i >= 3 && !bodyValid()) return false;
  return true;
}
function go(step, { force = false } = {}) {
  if (!force && !canGo(step)) return;
  const was = S.step;
  S.step = step;
  S.max = Math.max(S.max, STEPS.indexOf(step));
  document.body.dataset.step = step;
  if (step === "style" && !L3) playLoop(S.style || "allmountain");
  if (L3) {
    // the landing board carries on into Style: same scene, the camera glides it to the middle of the free space.
    // It stays on through the Card too, where it stands the board up beside the rider (note 98)
    L3.setActive(true);
    if (step === "style") { L3.setPointer(0, 0); if (S.style) { previewStyle(S.style); L3.morph(lbParams(S.style)); dockKey = ""; } L3.frame(styleSlot, { duration: 1100, tilt: 6, clear: styleClear(), level: wideStage() }); }
    if (step === "body" || step === "bindings") { L3.setPointer(0, 0); frameDock(1000); }
  }
  render();
  // Body opens with every ruler quiet, which can read as switched off. The first unanswered one (Height on a
  // first visit) is drawn in the accent as if in hand, so the rider sees where to start (Dec 17)
  if (step === "body") [W.h, W.w, W.b].find((r) => !r.isSet)?.hint();
  if (step === "card") {
    if (L3) standCard(); // after render(): on phones the sheet's height (the scene's bottom) comes from the card
    if (was !== "card") countUp();
  }
}
function next() {
  const i = STEPS.indexOf(S.step);
  const to = STEPS[i + 1];
  if (!to) return;
  S.max = Math.max(S.max, i + 1);
  go(to);
}

// ---------- loops ----------
const vids = [$("#loopA"), $("#loopB")];
let front = vids[0], back = vids[1], curLoop = "allmountain";
function playLoop(id) {
  if (id === curLoop) return;
  curLoop = id;
  const v = back;
  v.poster = `media/${id}.jpg`;
  if (!front.currentSrc) front.poster = v.poster; // first loop: show its still while the video loads
  if (reduced) { swap(); return; }
  const start = () => {
    v.removeEventListener("canplay", start);
    if (curLoop !== id) return;
    v.currentTime = 0;
    v.play().catch(() => {});
    swap();
  };
  v.addEventListener("canplay", start);
  v.preload = "auto";
  v.src = `media/${id}.mp4`;
  v.load();
}
function swap() {
  back.classList.add("is-on");
  front.classList.remove("is-on");
  const old = front;
  [front, back] = [back, front];
  setTimeout(() => { if (old !== front) old.pause(); }, 400);
}

// ---------- figure (SVG, JS-tweened) ----------
const svg = $("#figure");
const PX = 2.3; // side view px per cm
const TP = 2.8; // top view px per cm
svg.innerHTML = `
<g id="gSide" class="fig-mode">
  <line class="fig-ground" x1="70" x2="530" y1="560" y2="560"/>
  <g id="fRider" class="fig-rider">
    <circle cx="0" cy="-0.935" r="0.062"/>
    <rect x="-0.03" y="-0.89" width="0.06" height="0.07"/>
    <rect x="-0.105" y="-0.85" width="0.21" height="0.38" rx="0.06"/>
    <rect x="-0.155" y="-0.83" width="0.05" height="0.38" rx="0.025"/>
    <rect x="0.105" y="-0.83" width="0.05" height="0.38" rx="0.025"/>
    <rect x="-0.09" y="-0.52" width="0.078" height="0.52" rx="0.035"/>
    <rect x="0.012" y="-0.52" width="0.078" height="0.52" rx="0.035"/>
  </g>
  <rect id="fBand" class="fig-band" x="368" width="50" rx="8"/>
  <rect id="fBoard" class="fig-board" x="380" width="26" rx="13"/>
  <line id="fChin" class="fig-mark" x1="212" x2="420"/>
  <line id="fNose" class="fig-mark" x1="212" x2="420"/>
  <text id="tChin" class="fig-label" x="206" text-anchor="end">chin</text>
  <text id="tNose" class="fig-label" x="206" text-anchor="end">nose</text>
  <text id="tLen" class="fig-len" x="430"></text>
  <text id="tBand" class="fig-label" x="428"></text>
  <text id="tEmpty" class="fig-empty" x="393" y="430" text-anchor="middle">Your board shows up here</text>
</g>
<g id="gTop" class="fig-mode" style="opacity:0">
  <text id="tNoseEnd" class="fig-label" y="250" text-anchor="middle">NOSE</text>
  <text id="tTailEnd" class="fig-label" y="250" text-anchor="middle">TAIL</text>
  <g id="fMir">
    <rect id="fDeck" class="fig-board" y="262" height="76" rx="38"/>
    <g id="bootF"><rect class="fig-boot"/><rect class="fig-strap s1"/><rect class="fig-strap s2"/></g>
    <g id="bootB"><rect class="fig-boot"/><rect class="fig-strap s1"/><rect class="fig-strap s2"/></g>
  </g>
  <text id="aF" class="fig-len" y="380" text-anchor="middle"></text>
  <text id="aB" class="fig-len" y="380" text-anchor="middle"></text>
  <line id="dimL" class="fig-dim" y1="410" y2="410"/>
  <line id="dimA" class="fig-dim" y1="402" y2="418"/>
  <line id="dimB" class="fig-dim" y1="402" y2="418"/>
  <text id="tStance" class="fig-label" x="300" y="438" text-anchor="middle"></text>
  <text class="fig-label" x="300" y="470" text-anchor="middle">Top view, toes toward you</text>
</g>`;

const F = { cur: null, from: null, tgt: null, t0: 0, raf: 0 };
function setFigure(t) {
  F.tgt = t;
  if (!F.cur || reduced) { F.cur = { ...t }; drawFigure(); return; }
  F.from = { ...F.cur };
  F.t0 = performance.now();
  if (!F.raf) F.raf = requestAnimationFrame(tick);
}
function tick(now) {
  const p = Math.min(1, (now - F.t0) / 500);
  const e = 1 - Math.pow(1 - p, 3);
  for (const k in F.tgt) F.cur[k] = F.from[k] + (F.tgt[k] - F.from[k]) * e;
  drawFigure();
  F.raf = p < 1 ? requestAnimationFrame(tick) : 0;
}
const at = (id, attrs) => { const el = typeof id === "string" ? svg.querySelector(id) : id; for (const k in attrs) el.setAttribute(k, attrs[k]); return el; };
function drawFigure() {
  const c = F.cur, t = F.tgt, G = 560;
  // side view
  at("#fRider", { transform: `translate(250 ${G}) scale(${c.h * PX})` });
  const chinY = G - c.h * RULES.chin * PX, noseY = G - c.h * RULES.nose * PX;
  at("#fChin", { y1: chinY, y2: chinY }); at("#tChin", { y: chinY + 4 });
  at("#fNose", { y1: noseY, y2: noseY }); at("#tNose", { y: noseY + 4 });
  svg.querySelector("#fChin").classList.toggle("warn", t.warn === "chin");
  svg.querySelector("#tChin").classList.toggle("warn", t.warn === "chin");
  svg.querySelector("#fNose").classList.toggle("warn", t.warn === "nose");
  svg.querySelector("#tNose").classList.toggle("warn", t.warn === "nose");
  const has = t.show > 0;
  const bTop = G - c.len * PX;
  at("#fBoard", { y: bTop, height: Math.max(0, c.len * PX), opacity: c.show });
  at("#fBand", { y: G - c.lmax * PX, height: Math.max(0, (c.lmax - c.lmin) * PX), opacity: c.show });
  at("#tLen", { y: bTop + 8, opacity: c.show }).textContent = has ? `${Math.round(t.len)} cm` : "";
  at("#tBand", { y: bTop + 30, opacity: c.show }).textContent = has ? `${t.lmin}-${t.lmax} recommended` : "";
  at("#tEmpty", { opacity: 1 - c.show });
  // top view
  const Lp = c.len * TP, half = (c.smid * TP) / 2, bootL = c.mondo * TP;
  at("#fDeck", { x: 300 - Lp / 2, width: Lp });
  at("#fMir", { transform: `translate(300 0) scale(${c.m} 1) translate(-300 0)` });
  for (const [id, x, a] of [["#bootF", 300 - half, c.front], ["#bootB", 300 + half, c.back]]) {
    const g = svg.querySelector(id);
    g.setAttribute("transform", `translate(${x} 300) rotate(${a})`);
    at(g.children[0], { x: -16, y: -bootL / 2, width: 32, height: bootL, rx: 14 });
    at(g.children[1], { x: -20, y: bootL * 0.16, width: 40, height: 7, rx: 3 });
    at(g.children[2], { x: -20, y: -bootL * 0.14, width: 40, height: 10, rx: 4 });
  }
  at("#tNoseEnd", { x: 300 - c.m * (Lp / 2 - 34) });
  at("#tTailEnd", { x: 300 + c.m * (Lp / 2 - 34) });
  at("#aF", { x: 300 - c.m * half }).textContent = deg(t.front);
  at("#aB", { x: 300 + c.m * half }).textContent = deg(t.back);
  at("#dimL", { x1: 300 - half, x2: 300 + half });
  at("#dimA", { x1: 300 - half, x2: 300 - half });
  at("#dimB", { x1: 300 + half, x2: 300 + half });
  at("#tStance", {}).textContent = t.stanceTxt;
  const top = S.step === "bindings";
  svg.querySelector("#gSide").style.opacity = top ? 0 : 1;
  svg.querySelector("#gTop").style.opacity = top ? 1 : 0;
}
function updateFigure(r) {
  if (!r) {
    setFigure({ h: inside(S.cm, LIMITS.cm) ? S.cm : 178, len: F.tgt?.len ?? 155, lmin: F.tgt?.lmin ?? 152, lmax: F.tgt?.lmax ?? 158, show: 0,
      smid: 54, mondo: 28.5, front: 15, back: -6, m: S.stance === "goofy" ? -1 : 1, warn: "", stanceTxt: "" });
    return;
  }
  const [f, b] = angles(r);
  setFigure({ h: r.cm, len: chosenLen(r), lmin: r.length[0], lmax: r.length[1], show: 1,
    smid: (r.stance[0] + r.stance[1]) / 2, mondo: r.mondo, front: f, back: b, m: S.stance === "goofy" ? -1 : 1,
    warn: lenStatus(r).mark || "", stanceTxt: `${r.stance[0]}-${r.stance[1]} cm stance` });
}

// ---------- inputs ----------
const el = {
  hFt: $("#hFt"), hIn: $("#hIn"), hCm: $("#hCm"), wt: $("#wt"), wtUnit: $("#wtUnit"), bootSys: $("#bootSys"), boot: $("#boot"),
  lenBlock: $("#lenBlock"), lenTop: $("#lenTop"), lenRec: $("#lenRec"), lenOut: $("#lenOut"), lenNote: $("#lenNote"), lenNoteTxt: $("#lenNoteTxt"),
};
const val = (input) => (input.value.trim() === "" ? null : Number(input.value));
function readHeight() {
  if (S.units === "imperial") {
    const ft = val(el.hFt), inch = val(el.hIn) ?? 0;
    S.cm = ft == null ? null : toCm(ft * 12 + inch, true);
  } else S.cm = val(el.hCm);
}
function fillInputs() {
  if (S.cm != null) {
    const t = showHeight(S.cm, true); // whole inches, kept on the wheel
    el.hFt.value = Math.floor(t / 12); el.hIn.value = t % 12; el.hCm.value = showHeight(S.cm, false);
  }
  if (S.lb != null) el.wt.value = showWeight(S.lb, S.units === "imperial");
  el.wtUnit.textContent = S.units === "imperial" ? "lb" : "kg";
  el.wt.placeholder = S.units === "imperial" ? "170" : "77";
  el.bootSys.value = S.bootSys;
  el.boot.placeholder = BOOT_PH[S.bootSys];
  if (S.boot != null) el.boot.value = num(S.boot);
  syncWheels();
}
function markBad() {
  const bad = (input, ok) => input.classList.toggle("is-bad", input.value.trim() !== "" && !ok);
  const hOk = inside(S.cm, LIMITS.cm);
  bad(el.hFt, hOk); bad(el.hCm, hOk);
  bad(el.wt, inside(S.lb, LIMITS.lb));
  bad(el.boot, inside(S.boot, BOOT_RANGE[S.bootSys]));
}
function onBodyInput() {
  readHeight();
  const w = val(el.wt);
  S.lb = w == null ? null : toLb(w, S.units === "imperial");
  S.bootSys = el.bootSys.value;
  S.boot = val(el.boot);
  S.len = null;
  el.boot.placeholder = BOOT_PH[S.bootSys];
  markBad();
  render();
}
[el.hFt, el.hIn, el.hCm, el.wt, el.boot].forEach((i) => i.addEventListener("input", onBodyInput));
el.bootSys.addEventListener("change", () => { el.boot.value = ""; onBodyInput(); syncWheels(); });

// ---------- body rulers ----------
// Where each ruler starts before the rider touches it: the average North American adult man
// (CDC: 5'9" and about 175 lb, US men's 10.5). It is only the starting point, the ruler stays muted and
// unset until the rider drags it, so this never passes as an answer.
const AVG = { cm: 175, lb: 175, boot: { "US M": 10.5, "US W": 11.5, Mondo: 28.5 } };

// each pick writes the hidden typed input and runs the same handler typing did, so rules, checks and share links stay one path
const W = {
  h: createRuler($("#rHeight"), { label: "Height", onPick: (it) => {
    if (S.units === "imperial") { el.hFt.value = Math.floor(it.inch / 12); el.hIn.value = it.inch % 12; } else el.hCm.value = it.v;
    onBodyInput(); } }),
  w: createRuler($("#rWeight"), { label: "Weight", onPick: (it) => { el.wt.value = it.v; onBodyInput(); } }),
  b: createRuler($("#rBoot"), { label: "Boot size", onPick: (it) => { el.boot.value = it.v; onBodyInput(); } }),
};
function syncWheels() {
  const imp = S.units === "imperial";
  $("#wkHu").textContent = imp ? "ft · in" : "cm";
  $("#wkWu").textContent = imp ? "lb" : "kg";
  // height ruler values are centimeters in both units, so a units switch keeps the same height.
  // Every tick is inside LIMITS, so no pick can switch Next off (tests/limits.mjs checks it)
  const hItems = imp ? range(...SPAN.in).map((inch) => ({ v: toCm(inch, true), inch, label: `${Math.floor(inch / 12)}′ ${inch % 12}″` }))
                     : range(...SPAN.cm).map((cm) => ({ v: cm, label: String(cm) }));
  W.h.setItems(hItems); W.h.setValue(S.cm ?? AVG.cm, S.cm != null);
  const wItems = range(...SPAN[imp ? "lb" : "kg"]).map((n) => ({ v: n, label: String(n) }));
  W.w.setItems(wItems); W.w.setValue(S.lb == null ? (imp ? AVG.lb : kgOf(AVG.lb)) : imp ? S.lb : kgOf(S.lb), S.lb != null);
  const [b0, b1] = BOOT_RANGE[S.bootSys];
  W.b.setItems(range(b0, b1, 0.5).map((n) => ({ v: n, label: num(n) })));
  W.b.setValue(S.boot ?? AVG.boot[S.bootSys], S.boot != null);
}
// Board length: the board ruler (js/board-ruler.js). Its reach is the recommended range plus 5 cm each side
const lenRuler = createBoardRuler($("#lenRule"), {
  label: "Board length", valueEl: el.lenOut, recEl: el.lenRec, top: el.lenTop,
  onPick: (v) => { S.len = v; render(); },
});
lenRuler.track.setAttribute("aria-describedby", "lenNote");

// units: a two-option radio group (note 103). Click either option, or the arrow keys on the focused one
const unitBtns = $$("#units .u-box");
function syncUnits() {
  document.body.dataset.units = S.units;
  unitBtns.forEach((b) => { const on = b.dataset.u === S.units; b.setAttribute("aria-checked", String(on)); b.tabIndex = on ? 0 : -1; });
}
function setUnits(u) {
  if (S.units === u) return;
  S.units = u;
  syncUnits();
  fillInputs();
  render();
}
unitBtns.forEach((b) => {
  b.addEventListener("click", () => setUnits(b.dataset.u));
  b.addEventListener("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const other = unitBtns.find((o) => o !== b);
    setUnits(other.dataset.u);
    other.focus();
  });
});

// ---------- style ----------
const styleBtns = $$(".style-btn");
function pickStyle(id) {
  if (S.style !== id) { S.style = id; S.len = null; S.front = null; S.back = null; }
  if (L3) previewStyle(id); // the 3D board morphs and the camera swings, as on the landing
  else playLoop(id);
  render();
  // on phones a long name can wrap and make the dock taller, so the board re-centers in what is left
  if (L3 && S.step === "style") L3.frame(styleSlot, { duration: 500, tilt: 6, level: wideStage() });
}
// where the board sits on the Style step: centered between the top bar (and the progress row under it on phones)
// and the dock, as wide as on the landing so the move is a glide, not a zoom. Smaller only when the free space is
// short: with its bindings the board reads about 0.53 of its width tall from this camera
// the boxes the trees must stay off on the Style step: the top bar pieces (logo, progress, units) and the dock at its resting place (layout box,
// so the slide-in transform does not shift it)
function styleClear() {
  const d = $(".dock");
  const bits = [...document.querySelectorAll(".topbar > *")].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect());
  return bits.concat({ left: d.offsetLeft, right: d.offsetLeft + d.offsetWidth, top: d.offsetTop, bottom: d.offsetTop + d.offsetHeight });
}
const ZOOM_K = 2.6;
const wideStage = () => innerWidth >= 768;
function styleSlot() {
  const top = Math.max($(".topbar").offsetHeight, $(".progress").getBoundingClientRect().bottom);
  const dockTop = $(".dock").offsetTop, free = Math.max(80, dockTop - top);
  // zoomed in past the landing size so the shape change per style reads. The board lies level on screen here
  // (frame level: true), so its height with the bindings is about a quarter of its length: it can span up to 3x the
  // free height, leaving width for the longest style's board
  // phones keep the diagonal landing angle: on a tall screen it is the width that limits the board, and a diagonal uses it best
  const w = wideStage() ? Math.min(innerWidth - 320, 760, (free - 16) * ZOOM_K) : Math.min(innerWidth - 32, (free - 20) * 1.85);
  const cy = top + free / 2;
  return { left: innerWidth / 2 - w / 2, top: cy - w * 0.08, width: w, height: w * 0.2 }; // a little low: the highbacks stand up above the deck
}
styleBtns.forEach((b, i) => {
  b.addEventListener("click", () => pickStyle(b.dataset.style));
  b.addEventListener("keydown", (e) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const n = styleBtns[(i + d + styleBtns.length) % styleBtns.length];
    n.focus(); pickStyle(n.dataset.style);
  });
});

// ---------- style accordion: the open style plays its loop and shows shape and flex (both set by the style alone) ----------
const r2 = (v) => Math.round(v * 100) / 100;
const flexWord = (a, b) => {
  const w = (v) => (v <= 3 ? "soft" : v <= 6 ? "medium" : "stiff");
  return w(a) === w(b) ? w(a) : `${w(a)} to ${w(b)}`;
};
const cap = (t) => t[0].toUpperCase() + t.slice(1);
// the value label centers over the knob but stays inside the bar, so it needs its own width (known once the card opens)
const fxSeen = new ResizeObserver((es) => es.forEach((e) => e.target.parentElement.style.setProperty("--lw", e.target.offsetWidth + "px")));
styleBtns.forEach((b) => {
  const st = STYLE[UI_STYLE[b.dataset.style].key];
  b.querySelector('[data-v="shape"]').textContent = st.shape;
  // Flex range, joined knob (Dec 17, Figma 04 "Flex range · joined"): the knob's ring rises out of a slot in the bar at the
  // middle of the range, the blue is strongest next to the knob and fades toward both ends, and the scale runs under it.
  // Opening the card slides the knob in from the soft end (CSS fxSlide on --k, 0 to --m).
  // Final touch-up (note 99): the range number is the value line under FLEX, fixed like Shape's, and only the flex word
  // rides over the knob, small and in the knob's blue, so a knob near the soft end never runs into the number.
  // Screen readers get the plain sentence from the value line, the drawing is decoration
  const fw = flexWord(st.fmin, st.fmax), v = b.querySelector('[data-v="flex"]');
  v.innerHTML = `<span class="mono">${st.fmin}-${st.fmax}</span><span class="sr-only"> of 10, ${fw}</span>`;
  const p = (x) => (x - 1) / 9, fx = b.querySelector(".fx"), m = (p(st.fmin) + p(st.fmax)) / 2;
  fx.style.setProperty("--a", p(st.fmin)); fx.style.setProperty("--b", p(st.fmax)); fx.style.setProperty("--m", m);
  fx.innerHTML = `<span class="fx-lbl">${cap(fw)}</span>`
    + `<span class="fx-bar"><i class="fx-seg fx-l"></i><i class="fx-seg fx-r"></i><i class="fx-knob"></i></span>`
    + `<span class="fx-ticks">${[1, 4, 7, 10].map((n) => `<span style="--p:${p(n)}">${n}${n === 1 ? " Soft" : n === 10 ? " Stiff" : ""}</span>`).join("")}</span>`;
  fxSeen.observe(fx.querySelector(".fx-lbl"));
});
// only the open card's loop plays, and only on the Style step. The others keep their poster still
// only the selected card plays, from its first frame each time it is picked. A card that folds stops and goes back
// to its still (the poster), so a folded card never shows a frozen mid-run frame
let accPlaying = null;
function renderAcc() {
  const id = S.style || "carving";
  const live = S.step === "style" && !reduced && !!S.style;
  styleBtns.forEach((b) => {
    const open = b.dataset.style === id, v = b.querySelector("video");
    b.classList.toggle("is-open", open);
    if (open && live) {
      if (!v.getAttribute("src")) v.src = `media/${id}.mp4`;
      if (accPlaying !== id) { v.currentTime = 0; accPlaying = id; }
      if (v.paused) v.play().catch(() => {});
    } else if (v.getAttribute("src") && (!v.paused || v.currentTime > 0)) {
      v.pause();
      if (!open || !live) { v.removeAttribute("src"); v.load(); } // back to the poster still
      if (accPlaying === b.dataset.style) accPlaying = null;
    }
  });
}

// ---------- bindings ----------
$$(".seg button").forEach((b) => b.addEventListener("click", () => { S.stance = b.dataset.stance; render(); }));
function setAngle(which, a) {
  const r = rec(); if (!r) return;
  const [lo, hi] = ANG[which];
  a = Math.max(lo, Math.min(hi, Math.round(a / RULES.step) * RULES.step));
  if (which === "front") S.front = a; else S.back = a;
  render();
}
// Reset (Dec 17, note 93): both angles back to the recommendation. null, not the numbers, so they keep following
// the recommendation if the style changes later. The button hides once both are back, so a keyboard user lands on
// the front arc instead of losing focus to the page
$("#angleReset").addEventListener("click", (e) => {
  const had = document.activeElement === e.currentTarget;
  S.front = null; S.back = null; render();
  if (had) $(".dial-arc").focus();
});
// Angle arcs (Dec 17, note 92, Figma "Angle arc · v2" 197:265). One tick per 3 degree step, 7.5 degrees of arc
// apart, only inside the range. The ticks turn under a fixed ring at the top, so the angle in hand is always there,
// and higher angles sit to the right (plus is on the right). A fixed mask fades the arc out toward both ends: full
// within 15 degrees of the top, gone by 50, as in the reference. The arc is drawn at the box's width (radius 200 at
// 316, the same shape on narrower boxes) and drawn again when that width changes
const ARC_STEP = 7.5, ARC_FULL = 15, ARC_GONE = 50;
const rad = (a) => (a * Math.PI) / 180;
const arcFade = (a) => { const t = Math.min(1, Math.max(0, (Math.abs(a) - ARC_FULL) / (ARC_GONE - ARC_FULL))); return 1 - t * t * (3 - 2 * t); };
const arcs = {};
const curAngle = (which) => { const r = rec(); return r ? angles(r)[which === "front" ? 0 : 1] : null; };
function drawArc(which) {
  const d = $(`.dial[data-dial="${which}"]`), box = $(".dial-arc", d), [lo, hi] = ANG[which];
  const W = d.clientWidth; if (!W) return;
  const cs = getComputedStyle(d), top = parseFloat(cs.getPropertyValue("--arc-top")) || 24, TL = parseFloat(cs.getPropertyValue("--arc-tick")) || 14;
  const R = Math.min(200, (W * 200) / 316), cx = W / 2, ringY = top + 12, Cy = ringY - TL / 2 + R;
  const H = Math.ceil(ringY - TL / 2 + R * (1 - Math.cos(rad(ARC_GONE))) + TL + 4);
  let stops = "";
  for (const a of [-ARC_GONE, -45, -37.5, -30, -22.5, -ARC_FULL, ARC_FULL, 22.5, 30, 37.5, 45, ARC_GONE]) {
    stops += `<stop offset="${((cx + R * Math.sin(rad(a))) / W).toFixed(4)}" stop-color="#fff" stop-opacity="${arcFade(a).toFixed(3)}"/>`;
  }
  // each tick is drawn upright at the top and turned into place by its group, so CSS can scale it along its own
  // length (scaleY around its middle, on the ring's line) without thinning the stroke: shorter at rest, full on hover
  let ticks = "";
  for (let v = lo; v <= hi; v += RULES.step) {
    const a = ((v - lo) / RULES.step) * ARC_STEP;
    ticks += `<g transform="rotate(${a} ${cx} ${Cy.toFixed(2)})"><line class="arc-tick" data-v="${v}" x1="${cx}" y1="${(Cy - R).toFixed(2)}" x2="${cx}" y2="${(Cy - R + TL).toFixed(2)}"/></g>`;
  }
  box.style.height = H + "px";
  box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs>`
    + `<linearGradient id="arcFade-${which}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="0">${stops}</linearGradient>`
    + `<mask id="arcMask-${which}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="url(#arcFade-${which})"/></mask></defs>`
    + `<g mask="url(#arcMask-${which})"><g class="arc-ticks" style="transform-origin:${cx}px ${Cy}px">${ticks}</g></g>`
    // the marker is the Body ruler knob (note 96): a 15 x 28 capsule, its 1.5 stroke drawn inside (so the path is
    // inset by .75), and a 2 x 14 line (12 plus the round caps) where the ring's middle was
    + `<rect class="arc-knob" x="${cx - 6.75}" y="${ringY - 13.25}" width="13.5" height="26.5" rx="6.75"/><line class="arc-mark" x1="${cx}" y1="${ringY - 6}" x2="${cx}" y2="${ringY + 6}"/></svg>`;
  arcs[which] = { W, R, cx, Cy, TL, lo, hi, shown: null };
  turnArc(which, curAngle(which) ?? lo, true);
}
function turnArc(which, a, instant) {
  const A = arcs[which]; if (!A || a == null) return;
  const g = $(`.dial[data-dial="${which}"] .arc-ticks`); if (!g) return;
  if (A.shown === a && !instant) return;
  A.shown = a;
  if (instant) g.style.transition = "none";
  g.style.transform = `rotate(${(-(a - A.lo) / RULES.step) * ARC_STEP}deg)`;
  if (instant) { g.getBoundingClientRect(); g.style.transition = ""; }
  $$(".arc-tick.is-hover", g).forEach((t) => t.classList.remove("is-hover"));
}
// the tick under a point: its angle from the arc's center, only along the tick band, inside the range
function arcValueAt(which, e) {
  const A = arcs[which], cur = curAngle(which); if (!A || cur == null) return null;
  const b = $(`.dial[data-dial="${which}"] .dial-arc`).getBoundingClientRect();
  const x = e.clientX - b.left - A.cx, y = e.clientY - b.top - A.Cy, dist = Math.hypot(x, y);
  if (dist < A.R - A.TL - 14 || dist > A.R + 14) return null;
  const a = (Math.atan2(x, -y) * 180) / Math.PI;
  if (Math.abs(a) > ARC_GONE - 5) return null;
  const v = cur + Math.round(a / ARC_STEP) * RULES.step;
  return v < A.lo || v > A.hi ? null : v;
}
// Only one dial is "live" (in hand) at a time, like the Body rulers (ruler.js): the one under a mouse, holding focus,
// or last touched on a phone (no hover there, so it stays live until the other dial is touched). Its knob is accent,
// the other one rests in muted (note 96)
let liveDial = null;
const setLiveDial = (d) => { if (liveDial && liveDial !== d) liveDial.classList.remove("is-live"); liveDial = d; d.classList.add("is-live"); };
const clearLiveDial = (d) => { if (liveDial === d) { liveDial = null; d.classList.remove("is-live"); } };
$$(".dial").forEach((d) => {
  const which = d.dataset.dial, arc = $(".dial-arc", d);
  const [lo, hi] = ANG[which];
  d.addEventListener("pointerenter", () => setLiveDial(d));
  d.addEventListener("pointerdown", () => setLiveDial(d));
  d.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse" && !d.contains(document.activeElement)) clearLiveDial(d); });
  d.addEventListener("focusin", () => setLiveDial(d));
  d.addEventListener("focusout", (e) => { if (!d.contains(e.relatedTarget) && !d.matches(":hover")) clearLiveDial(d); });
  const cur = () => curAngle(which);
  $$(".dial-ctl .step", d).forEach((b) => b.addEventListener("click", () => {
    if (b.getAttribute("aria-disabled") === "true" || cur() == null) return;
    setAngle(which, cur() + Number(b.dataset.d) * RULES.step);
  }));
  arc.addEventListener("keydown", (e) => {
    const k = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (k) { e.preventDefault(); setAngle(which, cur() + k * RULES.step); }
    else if (e.key === "Home") { e.preventDefault(); setAngle(which, lo); }
    else if (e.key === "End") { e.preventDefault(); setAngle(which, hi); }
  });
  // hover: the tick under the pointer darkens. Drag: the ticks follow the pointer sideways, one step per tick pitch,
  // dragging left brings the higher angles to the top like the Body rulers. A press that does not move is a click
  let drag = null;
  const hover = (v) => {
    const g = $(".arc-ticks", d); if (!g) return;
    $$(".arc-tick", g).forEach((t) => t.classList.toggle("is-hover", v != null && v !== cur() && Number(t.dataset.v) === v));
    arc.classList.toggle("is-tick", v != null && v !== cur());
  };
  arc.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || cur() == null) return;
    drag = { id: e.pointerId, x: e.clientX, from: cur(), moved: false };
    arc.setPointerCapture(e.pointerId);
    arc.classList.add("is-hand"); // a finger has no hover, so the ticks grow while it is down
  });
  arc.addEventListener("pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId) { if (e.pointerType === "mouse") hover(arcValueAt(which, e)); return; }
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 4) return;
    drag.moved = true; arc.classList.add("is-drag"); hover(null);
    const pitch = arcs[which].R * rad(ARC_STEP);
    setAngle(which, drag.from - Math.round(dx / pitch) * RULES.step);
  });
  const end = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.moved && e.type === "pointerup") { const v = arcValueAt(which, e); if (v != null) setAngle(which, v); }
    drag = null; arc.classList.remove("is-drag", "is-hand");
  };
  arc.addEventListener("pointerup", end);
  arc.addEventListener("pointercancel", end);
  arc.addEventListener("pointerleave", () => { if (!drag) hover(null); });
  // the box is hidden until Bindings shows it, then it has a width: draw (and redraw on every width change)
  new ResizeObserver(() => { if (d.clientWidth && d.clientWidth !== arcs[which]?.W) drawArc(which); }).observe(d);
});

// ---------- card = Boardpass D2 (note 107) ----------
// The panel is the pass (Figma 62 and 63, saved card 246:1210): a blue band with the logo and the style, the board
// length and the binding size side by side at the biggest size (the two things a shop pulls first), then two columns:
// waist and angles (what the shop sets up), flex and stance, type and rider. Every field is still a button that
// opens the step that sets it. The stub under the tear holds the buttons
const TILE_GO = { length: "body", binding: "body", width: "body", rider: "body", flex: "style", profile: "style", angles: "bindings", stance: "bindings" };
const NOTE_IC = `<svg class="note-ic ic-in" viewBox="-2 -2.5 20 20" aria-hidden="true"><circle cx="8" cy="8" r="6"/></svg><svg class="note-ic ic-out" viewBox="-2 .5 20 20" aria-hidden="true"><path d="M6.6 3.2a1.6 1.6 0 0 1 2.8 0l5.3 9.3a1.6 1.6 0 0 1-1.4 2.4H2.7a1.6 1.6 0 0 1-1.4-2.4Z"/><path d="M8 6.8v3.2"/><circle class="dot" cx="8" cy="12.5" r=".8"/></svg>`;
// the length note: the range while the pick is inside it, otherwise why it is off and the range to look for
function lenNote(r) {
  // "Recommended 146-151 cm." stays on one line, so a two-line note breaks between its sentences
  const st = lenStatus(r), span = `${r.length[0]}-${r.length[1]} cm`;
  return { in: !!st.in, warn: !!st.warn, text: st.in ? `Recommended ${span}` : `${st.text} Recommended ${span}.`, html: st.in ? `<span class="nw">Recommended ${span}</span>` : `${st.text} <span class="nw">Recommended ${span}.</span>` };
}
// the six fields in reading order (left, right, left, right ...). The waist leads with millimetres when the rules give
// them (gray zone, wide) and the word otherwise. Type and rider carry the longest values, so they take the body-lg
// size ("wordy") and the last row
function passFields(r) {
  const w = widthInfo(r), [f, b] = angles(r), inch = (cm) => Math.round(cm / 2.54);
  const stance = S.units === "imperial" ? `${inch(r.stance[0])}-${inch(r.stance[1])} in` : `${r.stance[0]}-${r.stance[1]} cm`;
  // "A or B": each choice keeps its words together, so two lines break before "or" ("Hybrid rocker / or flat")
  const alt = (t) => t.split(" or ").map((x) => x.replace(/ /g, "\u00a0")).join(" or ");
  const waist = w.sub ? { v: w.sub, sub: alt(w.v) } : { v: w.v, sub: "" };
  return [
    { id: "width", k: "Waist", ...waist, tip: r.width.startsWith("Gray") ? "Check toe overhang" : "" },
    { id: "angles", k: "Angles", v: `${deg(f)} / ${deg(b)}`, sub: S.stance === "goofy" ? "Goofy" : "Regular" },
    { id: "flex", k: "Flex", v: `${r.flex[0]}-${r.flex[1]}`, sub: cap(flexWord(r.flex[0], r.flex[1])) },
    { id: "stance", k: "Stance", v: stance, sub: "Disc to disc" },
    { id: "profile", k: "Type", v: alt(r.profile), sub: r.shape, wordy: true },
    { id: "rider", k: "Rider", v: `${heightTxt()} · ${weightTxt()}`, sub: `${bootTxt()} boots`, wordy: true },
  ];
}
// "M or L" at 58 px runs past a phone pass, so the "or" drops to the unit size between the two letters
const bindHTML = (b) => b.includes(" or ") ? b.split(" or ").map((x) => `<span>${x}</span>`).join(`<span class="u">or</span>`) : b;
const passDate = () => new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
let lastCard = "";
function renderCard(r) {
  if (!r) return;
  const style = UI_STYLE[S.style].name;
  $("#cardStyle").textContent = style; // screen readers: "Your setup, <style>". On screen the style rides on the band
  $("#passStyle").textContent = style;
  $("#passDate").textContent = passDate();
  const L = chosenLen(r), n = lenNote(r);
  let i = 0;
  const d = () => `style="--d:${120 + i++ * 50}ms"`;
  const field = (t) => `<button type="button" class="pf${t.wordy ? " pf-wordy" : ""}" data-tile="${t.id}" ${d()} aria-label="${t.k}: ${t.v}${t.sub ? `, ${t.sub}` : ""}.${t.tip ? ` ${t.tip}.` : ""}">`
    + `<span class="pf-k">${t.k}</span><span class="pf-v">${t.v}</span>${t.sub ? `<span class="pf-s">${t.sub}</span>` : ""}${t.tip ? `<span class="pf-s">${t.tip}</span>` : ""}</button>`;
  const html = `<div class="pass-top">`
    + `<button type="button" class="pf pf-len" data-tile="length" ${d()} aria-label="Board length: ${L} cm. ${n.text}"><span class="pf-k">Board length</span><span class="pf-big"><span class="cnt" data-to="${L}">${L}</span><span class="u">cm</span></span></button>`
    + `<button type="button" class="pf pf-bind" data-tile="binding" ${d()} aria-label="Binding size: ${r.binding}."><span class="pf-k">Bindings</span><span class="pf-big">${bindHTML(r.binding)}</span></button>`
    + `<p class="note pf-note ${n.in ? "is-in" : "is-out"}${n.warn ? " warn" : ""}" aria-hidden="true">${NOTE_IC}<span>${n.html}</span></p></div>`
    + `<div class="pass-grid">${passFields(r).map(field).join("")}</div>`;
  if (html !== lastCard) { $("#tiles").innerHTML = html; lastCard = html; } // same card, same nodes: no replayed rise or count
  passMore();
}
// the middle of the pass scrolls when the screen is short (phones). While more is below, its last 24 px fade
const passMain = $("#tiles");
function passMore() { passMain.parentElement.classList.toggle("more", passMain.scrollTop + passMain.clientHeight < passMain.scrollHeight - 2); }
passMain.addEventListener("scroll", passMore, { passive: true });
new ResizeObserver(passMore).observe(passMain);
$("#tiles").addEventListener("click", (e) => {
  const t = e.target.closest("[data-tile]"); if (!t) return;
  const to = TILE_GO[t.dataset.tile];
  go(to);
  const focus = { length: lenRuler.track, width: el.boot, binding: el.boot, angles: $(".dial-arc"), stance: $(".seg button[aria-checked='true']") }[t.dataset.tile];
  if (to === "style") $(`.style-btn[data-style="${S.style}"]`)?.focus();
  else focus?.focus({ preventScroll: true });
});
// the hero length counts up from 60% while the card rises (the scene's board lands at the same time)
function countUp() {
  if (reduced) return;
  $$("#tiles .cnt").forEach((c) => {
    const to = Number(c.dataset.to), from = Math.round(to * 0.6), t0 = performance.now() + 120;
    const step = (now) => {
      const p = Math.max(0, Math.min(1, (now - t0) / 1100));
      c.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    };
    c.textContent = from;
    requestAnimationFrame(step);
  });
}

// ---------- render ----------
let lastLive = {};
function render() {
  const r = rec();
  const i = STEPS.indexOf(S.step);
  // progress
  $$(".progress button").forEach((b) => {
    const j = STEPS.indexOf(b.dataset.goto);
    b.classList.toggle("is-now", j === i);
    b.classList.toggle("is-done", j < i || (j <= S.max && j !== i && canGo(b.dataset.goto)));
    b.disabled = j === i || !canGo(b.dataset.goto);
    if (j === i) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
  });
  // style
  styleBtns.forEach((b) => b.setAttribute("aria-checked", String(b.dataset.style === S.style)));
  styleBtns.forEach((b) => (b.tabIndex = b.dataset.style === (S.style || "carving") ? 0 : -1));
  $("#styleNext").disabled = !S.style;
  if (S.step === "landing" && LBS.cur) renderLanding();
  renderAcc();
  // length slider + live specs
  if (r) {
    const L = chosenLen(r), lo = r.length[0] - 5, hi = r.length[1] + 5, st = lenStatus(r);
    el.lenBlock.setAttribute("aria-disabled", "false");
    lenRuler.update({ lo, hi, rec: r.length, value: L, enabled: true });
    // inside the range: a ring and the range. Outside it, or any chin, nose or chart warning: a triangle and why
    const inRange = !!st.in;
    el.lenNoteTxt.textContent = inRange ? `Recommended ${r.length[0]}-${r.length[1]} cm` : st.text;
    el.lenNote.classList.toggle("warn", !!st.warn);
    el.lenNote.classList.toggle("is-in", inRange);
    el.lenNote.classList.toggle("is-out", !inRange);
    const live = { liveWidth: widthInfo(r).live, liveBind: r.binding };
    for (const k in live) {
      const node = $("#" + k);
      if (node.textContent !== live[k]) {
        node.textContent = live[k];
        if (lastLive[k] && !reduced) { node.classList.remove("pop"); void node.offsetWidth; node.classList.add("pop"); }
      }
    }
    lastLive = live;
  } else {
    el.lenBlock.setAttribute("aria-disabled", "true");
    lenRuler.update({ enabled: false });
    el.lenNoteTxt.textContent = "";
    el.lenNote.classList.remove("warn", "is-in", "is-out");
    ["liveWidth", "liveBind"].forEach((k) => ($("#" + k).textContent = "–"));
    lastLive = {};
  }
  // bindings
  $$(".seg button").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.stance === S.stance)));
  if (r) {
    const [f, b] = angles(r);
    for (const [which, a] of [["front", f], ["back", b]]) {
      const d = $(`.dial[data-dial="${which}"]`), [lo, hi] = ANG[which];
      turnArc(which, a);
      $(".val", d).textContent = deg(a);
      const [minus, plus] = $$(".dial-ctl .step", d);
      minus.setAttribute("aria-disabled", String(a <= lo));
      plus.setAttribute("aria-disabled", String(a >= hi));
      const face = $(".dial-arc", d);
      face.setAttribute("aria-valuenow", a);
      face.setAttribute("aria-valuetext", `${deg(a)} ${a === r.angles[which === "front" ? 0 : 1] ? "(recommended)" : ""}`.trim());
    }
    $("#angleNote").textContent = angleWhy(r);
    const reset = $("#angleReset"), off = f !== r.angles[0] || b !== r.angles[1];
    reset.hidden = !off;
    reset.setAttribute("aria-label", `Reset both angles to the recommended ${deg(r.angles[0])} and ${deg(r.angles[1])}`);
  }
  // actions
  const nextBtn = $("#nextBtn");
  nextBtn.textContent = S.step === "bindings" ? "See my card" : "Next";
  nextBtn.disabled = S.step === "body" && !bodyValid();
  updateFigure(r);
  if (L3 && dockStep()) { dockBoard(r); placeOverlays(); }
  if (S.step === "card") { renderCard(r); placeMarks(); } // the units switch changes the height under the sign
}

// ---------- landing: board slide-in + style dial ----------
// Figma 02 Visual Explore: Idea_01 (board slides in along a curve), Idea_02 (end state),
// Interactive_UI_Landing (the pointer picks a style by the side of the board it is on, the board morphs, the camera swings, the start button follows the pointer).
// Board geometry in cm, nose on the right. Lengths come from the rules for the example rider.
const EX = { cm: 177.8, lb: 170, boot: 10.5 };
const LB_SHAPE = {
  park: { nw: 29.4, tw: 29.4, ww: 25.4, nt: 17, tt: 17, set: 0 },
  allmountain: { nw: 29.6, tw: 29.0, ww: 25.4, nt: 19, tt: 15.5, set: 2 },
  carving: { nw: 29.8, tw: 28.8, ww: 25.0, nt: 20, tt: 13, set: 2.5 },
  powder: { nw: 31.2, tw: 28.0, ww: 25.6, nt: 25, tt: 11.5, set: 5 },
};
const LB_ORDER = ["park", "carving", "powder", "allmountain"]; // the picker row, left to right
// camera angle per style (degrees from the default): left to right along the row the view turns from left to right,
// and alternates a little higher and lower so each card still gets its own look
const LB_VIEW = { park: { yaw: -6, tilt: 7 }, carving: { yaw: -2, tilt: -5 }, powder: { yaw: 2, tilt: 6 }, allmountain: { yaw: 6, tilt: -7 } };
const exRec = {};
for (const id of LB_ORDER) exRec[id] = card({ weight: EX.lb, height: EX.cm, boot: EX.boot, mix: { [UI_STYLE[id].key]: 100 } });
// the landing board is a preview, not the card: the gaps between styles are widened (shape 1.7x, length 2x around the
// four-style average) so the change reads at a glance. The real numbers start at step 02
const LB_GAIN = { shape: 1.7, L: 2 };
const lbMean = (f) => LB_ORDER.reduce((a, id) => a + f(id), 0) / LB_ORDER.length;
const LB_AVG = Object.fromEntries(Object.keys(LB_SHAPE.park).map((k) => [k, lbMean((id) => LB_SHAPE[id][k])]));
const LB_AVG_L = lbMean((id) => exRec[id].center);
const widen = (v, avg, k) => avg + (v - avg) * k;
const lbParams = (id) => ({
  ...Object.fromEntries(Object.entries(LB_SHAPE[id]).map(([k, v]) => [k, widen(v, LB_AVG[k], LB_GAIN.shape)])),
  L: widen(exRec[id].center, LB_AVG_L, LB_GAIN.L),
  st: (exRec[id].stance[0] + exRec[id].stance[1]) / 2, fa: exRec[id].angles[0], ba: exRec[id].angles[1], gf: 0,
});

function boardD(p) {
  const xN = p.L / 2, xT = -p.L / 2, cN = xN - p.nt, cT = xT + p.tt, mx = (cN + cT) / 2;
  const hn = p.nw / 2, ht = p.tw / 2, hw = p.ww / 2, cy = (4 * hw - ht - hn) / 2; // quad sidecut through the waist
  const kN = cN + p.nt * 0.62, kT = cT - p.tt * 0.62;
  const [a, b, c, d, e, f, g, h, i, j, k, l] = [cT, ht, mx, cy, cN, hn, kN, xN, hn * 0.58, kT, xT, ht * 0.58].map(r2);
  return `M${a} ${-b}Q${c} ${-d} ${e} ${-f}C${g} ${-f} ${h} ${-i} ${h} 0C${h} ${i} ${g} ${f} ${e} ${f}Q${c} ${d} ${a} ${b}C${j} ${b} ${k} ${l} ${k} 0C${k} ${-l} ${j} ${-b} ${a} ${-b}Z`;
}
const LBS = { cur: null, from: null, to: null, t0: 0, raf: 0 };
function drawBoard(p) {
  $("#lboardPath").setAttribute("d", boardD(p));
  const half = p.ww * 0.36;
  [["#lInsA", -1], ["#lInsB", 1]].forEach(([id, s]) => {
    const x = r2(s * p.st / 2 - p.set), l = $(id);
    l.setAttribute("x1", x); l.setAttribute("x2", x); l.setAttribute("y1", r2(-half)); l.setAttribute("y2", r2(half));
  });
}
function morphBoard(to) {
  if (L3) L3.morph(to);
  if (!LBS.cur || reduced) { LBS.cur = { ...to }; drawBoard(LBS.cur); return; }
  LBS.from = { ...LBS.cur }; LBS.to = to; LBS.t0 = performance.now();
  if (!LBS.raf) LBS.raf = requestAnimationFrame(function step(now) {
    const k = Math.min(1, (now - LBS.t0) / 380), e = 1 - Math.pow(1 - k, 3);
    for (const key in LBS.to) LBS.cur[key] = LBS.from[key] + (LBS.to[key] - LBS.from[key]) * e;
    drawBoard(LBS.cur);
    LBS.raf = k < 1 ? requestAnimationFrame(step) : 0;
  });
}

const L = { style: "carving", ready: false };
// which column of four a point is in, across a box (the picker row or the board)
const colAt = (x, r) => LB_ORDER[Math.max(0, Math.min(3, Math.floor(((x - r.left) / r.width) * 4)))];
function previewStyle(id) {
  if (id === L.style && LBS.cur) return;
  L.style = id;
  morphBoard(lbParams(id));
  if (L3) L3.aim(LB_VIEW[id]);
  renderLanding();
}
function renderLanding() {
  $$(".ldial-lbl").forEach((b) => {
    const on = b.dataset.ls === L.style;
    b.classList.toggle("is-on", on); b.setAttribute("aria-checked", String(on)); b.tabIndex = on ? 0 : -1;
  });
}
// the pointer picks a style anywhere on the page: over the picker it is the card under it,
// elsewhere it is the matching quarter of the board's width, left to right like the row
const fine = matchMedia("(hover: hover) and (pointer: fine)");
const LC = { x: 0, y: 0, cx: 0, cy: 0, on: false, raf: 0 };
function cursorLoop() {
  LC.cx += (LC.x - LC.cx) * 0.35; LC.cy += (LC.y - LC.cy) * 0.35;
  if (Math.abs(LC.x - LC.cx) + Math.abs(LC.y - LC.cy) < 0.3 || reduced) { LC.cx = LC.x; LC.cy = LC.y; }
  // flips to the left of the pointer near the right edge, and above it near the bottom
  const el = $("#lcursor"), w = el.offsetWidth, h = el.offsetHeight;
  const x = LC.cx + 16 + w > innerWidth - 8 ? LC.cx - 12 - w : LC.cx + 16;
  const y = LC.cy + 18 + h > innerHeight - 8 ? LC.cy - 12 - h : LC.cy + 18;
  el.style.translate = `${r2(x)}px ${r2(y)}px`;
  LC.raf = LC.cx === LC.x && LC.cy === LC.y ? 0 : requestAnimationFrame(cursorLoop);
}
function showCursor(on) {
  LC.on = on;
  $("#lcursor").classList.toggle("is-on", on);
}
function aimPointer(e) {
  if (S.step !== "landing" || !L.ready) return;
  const mouse = e.pointerType === "mouse", inBar = !!e.target?.closest?.(".topbar");
  if (L3 && mouse) L3.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  if (mouse && fine.matches) {
    if (!LC.on) { LC.cx = e.clientX; LC.cy = e.clientY; }
    LC.x = e.clientX; LC.y = e.clientY;
    showCursor(!inBar);
    if (!LC.raf) LC.raf = requestAnimationFrame(cursorLoop);
  }
  if (e.pointerType === "touch" && e.type === "pointermove" && !e.buttons) return;
  if (inBar || e.target?.closest?.("#startBtn")) return; // the button starts with what it says, it never re-picks
  const dial = $("#ldial").getBoundingClientRect();
  const inDial = e.clientX >= dial.left && e.clientX <= dial.right && e.clientY >= dial.top && e.clientY <= dial.bottom;
  previewStyle(colAt(e.clientX, inDial ? dial : $("#lboard").getBoundingClientRect()));
}
let lastPointer = "mouse";
window.addEventListener("pointerdown", (e) => (lastPointer = e.pointerType), { passive: true, capture: true });
window.addEventListener("pointermove", aimPointer, { passive: true });
window.addEventListener("pointerdown", aimPointer, { passive: true });
document.documentElement.addEventListener("pointerleave", () => showCursor(false));
function startWith(id) {
  if (S.style !== id) { S.style = id; S.len = null; S.front = null; S.back = null; }
  S.max = Math.max(S.max, 1);
  go("style");
}
// mouse: a click anywhere on the landing (outside the top bar) starts with the style shown on the button.
// touch: a tap only previews, the static button starts.
window.addEventListener("click", (e) => {
  if (S.step !== "landing" || !L.ready || e.detail === 0 || lastPointer !== "mouse") return;
  if (e.target.closest(".topbar, #startBtn")) return;
  showCursor(false);
  startWith(L.style);
});
$$(".ldial-lbl").forEach((b) => {
  b.addEventListener("focus", () => { if (L.ready) previewStyle(b.dataset.ls); });
  b.addEventListener("keydown", (e) => {
    const i = LB_ORDER.indexOf(b.dataset.ls);
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step) {
      e.preventDefault();
      const to = LB_ORDER[(i + step + 4) % 4];
      $(`.ldial-lbl[data-ls="${to}"]`).focus();
      if (L.ready) previewStyle(to);
    }
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); startWith(b.dataset.ls); }
  });
});
$("#startBtn").addEventListener("click", () => startWith(L.style));

// intro: the board slides in from the top left along a curve (the red arrow in Idea_01), nose first
const bez = (p0, p1, p2, p3, t) => { const u = 1 - t; return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3; };
const dbez = (p0, p1, p2, p3, t) => { const u = 1 - t; return 3 * u * u * (p1 - p0) + 6 * u * t * (p2 - p1) + 3 * t * t * (p3 - p2); };
function landingReady() { L.ready = true; document.body.classList.add("lc-ready"); }
// the board has landed: the copy fades in and drops, then the picker (the follow button waits for both)
function settleHero(hero) {
  hero.classList.add("settle");
  requestAnimationFrame(() => hero.classList.remove("intro"));
  setTimeout(() => hero.classList.remove("settle"), 1400);
  setTimeout(landingReady, 700);
}
let L3 = null; // the three.js scene, null when WebGL or the module is not available (2D fallback)
async function runIntro() {
  const hero = $(".hero"), board = $("#lboard");
  drawBoard((LBS.cur = lbParams(L.style)));
  renderLanding();
  if (!reduced) hero.classList.add("intro", "pre");
  await load3D();
  if (reduced) { L3?.intro(); landingReady(); return; }
  if (L3) {
    setTimeout(() => hero.classList.remove("pre"), 30);
    L3.intro({ delay: 260, duration: 1700, onDone: () => settleHero(hero) });
    return;
  }
  requestAnimationFrame(() => {
    const b = board.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
    const E = [b.left + b.width / 2, b.top + b.height / 2];
    const P = [[vw * 0.1, -b.width * 0.6], [vw * 0.05, vh * 0.62], [E[0] - Math.min(vw * 0.3, 380), E[1] + 4], E];
    const trail = $("#trail"), tp = $("#trailPath");
    tp.style.strokeWidth = `${b.height * 0.8}px`;
    board.style.transform = `translate(${r2(P[0][0] - E[0])}px, ${r2(P[0][1] - E[1])}px) rotate(90deg)`;
    setTimeout(() => hero.classList.remove("pre"), 30);
    const T = 1500, t0 = performance.now() + 220, pts = [];
    (function frame(now) {
      const k = Math.max(0, Math.min(1, (now - t0) / T)), t = 1 - Math.pow(1 - k, 3);
      const x = bez(P[0][0], P[1][0], P[2][0], P[3][0], t), y = bez(P[0][1], P[1][1], P[2][1], P[3][1], t);
      const a = (Math.atan2(dbez(P[0][1], P[1][1], P[2][1], P[3][1], t), dbez(P[0][0], P[1][0], P[2][0], P[3][0], t)) * 180) / Math.PI;
      board.style.transform = `translate(${r2(x - E[0])}px, ${r2(y - E[1])}px) rotate(${r2(k >= 1 ? 0 : a)}deg)`;
      if (k > 0) { pts.push(`${r2(x)} ${r2(y)}`); tp.setAttribute("d", `M${pts.join("L")}`); trail.classList.add("is-on"); }
      if (k < 1) requestAnimationFrame(frame);
      else { board.style.transform = ""; settleHero(hero); }
    })(performance.now());
  });
  addEventListener("resize", () => $("#trail").classList.remove("is-on"), { once: true });
}
// the three.js scene (landing board, Style, Body and Bindings), or the 2D fallback when WebGL or the module is missing.
// Shared links load it too (Dec 17), so editing a shared card gets the same 3D board as the normal flow
async function load3D() {
  const avoid = () => (S.step === "style" ? [".topbar", ".dock"] : S.step === "body" || S.step === "bindings" ? [".topbar", ".panel"] : [".topbar", ".hero-copy", "#ldial", "#startBtn"]).map((sel) => $(sel)?.getBoundingClientRect()).filter((r) => r && r.width);
  try {
    if (new URLSearchParams(location.search).has("2d")) throw new Error("2D requested with ?2d");
    const { createLanding3D } = await import("./landing3d.js?v=20261217");
    document.body.classList.add("has3d"); // the slot takes its 3D size before the camera reads it
    L3 = createLanding3D({ parent: $(".stage"), before: $(".veil"), slot: $("#lboard"), params: lbParams(L.style), reduced, avoid, onRender: () => placeOverlays() });
    L3.aim({ ...LB_VIEW[L.style], instant: true });
  } catch (err) {
    console.warn("3D landing unavailable, using 2D", err);
    L3 = null;
  }
  if (!L3) { document.body.classList.remove("has3d"); document.body.classList.add("no3d"); }
}

// Style step: after a resize (or a phone / desktop switch) re-frame the board at once, level on wide screens only.
// Debounced so it runs after the 3D scene has taken the new size
let reframeT = 0;
addEventListener("resize", () => {
  clearTimeout(reframeT);
  reframeT = setTimeout(() => { if (L3 && S.step === "style") L3.frame(styleSlot, { duration: 0, tilt: 6, level: wideStage() }); if (L3 && dockStep()) frameDock(0); }, 150);
});

// ---------- Body and Bindings with the 3D board (Figma 03, frame 49 "Dock") ----------
// The Style board carries on. It stays level where Style left it and the step's inputs sit in one card where the dock was.
// Body puts a length ruler under the board, Bindings turns the bindings to the dial angles (and around for goofy) and
// labels them. Phones: the board level on top, the inputs in the bottom sheet
const dockStep = () => S.step === "body" || S.step === "bindings";
const RULER = 48; // room under the level board for the ruler or the angle labels
function dockTop() { return Math.max($(".topbar").offsetHeight, $(".progress").getBoundingClientRect().bottom); }
function dockSlot() {
  // the board lies level with its highbacks, about 0.28 of its length tall on screen, and the labels go under it
  const top = dockTop(), pn = $(".panel");
  if (S.step === "bindings" && wideStage()) return bindSlot(top, pn.offsetTop);
  const free = Math.max(80, pn.offsetTop - top - RULER);
  const w = wideStage() ? Math.min(innerWidth - 320, 720, (free - 8) / 0.28) : Math.min(innerWidth - 48, (free - 4) / 0.28);
  const cy = top + free / 2;
  return { left: innerWidth / 2 - w / 2, top: cy - w * 0.08, width: w, height: w * 0.2 };
}
// Bindings zooms in (wide screens): the bindings are the subject, so the board is framed by what it really takes on
// screen at the Bindings camera (board and highbacks about 0.193 of its length tall, measured at 1280×720) plus the
// angle labels under it, instead of Body's roomier 0.28. About 760 px wide at 1280×720 (Body: about 610)
const BIND_H = 0.193, BIND_LBL = 48, BIND_PAD = 16;
function bindSlot(top, bottom) {
  const avail = Math.max(120, bottom - top);
  const w = Math.min(innerWidth - 320, 900, (avail - BIND_LBL - BIND_PAD * 2) / BIND_H);
  const stackTop = top + (avail - (w * BIND_H + BIND_LBL)) / 2; // board, highbacks and labels centered in the free height
  const cy = stackTop + w * (BIND_H / 2 + 0.0255); // the drawn board sits about 0.0255 of its length above the slot's middle
  return { left: innerWidth / 2 - w / 2, top: cy - w * 0.1, width: w, height: w * 0.2 };
}
function dockClear() {
  const pn = $(".panel");
  const bits = [...document.querySelectorAll(".topbar > *")].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect());
  return bits.concat({ left: pn.offsetLeft, right: pn.offsetLeft + pn.offsetWidth, top: pn.offsetTop, bottom: pn.offsetTop + pn.offsetHeight });
}
function frameDock(duration) {
  if (!L3) return;
  // Bindings: the camera rises a little more so the binding angles read from above
  L3.frame(dockSlot, { duration, tilt: S.step === "bindings" ? 22 : 6, level: true, clear: dockClear() });
}
// the board takes the rider's numbers once there are any: length (the slider pick, else the center of the range),
// stance width, binding angles and stance, in the style's shape
let dockKey = "";
function dockBoard(r) {
  const base = lbParams(S.style || "allmountain");
  let p = base;
  if (r) { const [f, b] = angles(r); p = { ...base, L: chosenLen(r), st: (r.stance[0] + r.stance[1]) / 2, fa: f, ba: b, gf: S.stance === "goofy" ? 1 : 0 }; }
  const key = JSON.stringify(p);
  if (key === dockKey) return;
  dockKey = key;
  L3.morph(p);
}
function placeOverlays() { placeRuler(); placeAngles(); placeMarks(); }
// the length line follows the board's nose and tail on screen every frame, with the chosen length under it.
// Its recommended band is gone (Dec 17): the board ruler in the dock shows the range
const ruler = $("#bruler");
function placeRuler() {
  if (!L3 || S.step !== "body") return;
  const r = S.style && bodyValid() ? rec() : null;
  const { nose, tail } = L3.ends();
  const span = Math.hypot(nose[0] - tail[0], nose[1] - tail[1]);
  if (span < 4) return;
  const L = r ? chosenLen(r) : 155;
  const cy = (nose[1] + tail[1]) / 2, off = span * 0.1 + 16; // past the board's edge and bindings
  Object.assign(ruler.style, { left: Math.min(nose[0], tail[0]) + "px", top: cy + off + "px", width: span + "px", height: "0px" });
  $(".br-len", ruler).textContent = r ? Math.round(L) + " cm" : "";
  ruler.classList.toggle("warn", !!(r && lenStatus(r).mark));
}
// ---------- Card with the 3D scene (note 98) ----------
// The scene fills the stage beside the card (above the sheet on phones). The board stands planted beside a wooden sign
// with the rider painted on it at their height, the camera at eye level
function standSlot() {
  const top = dockTop() + 8;
  if (wideStage()) {
    const pw = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--panel-w")) || 456; // the card's final width, not mid-transition
    return { left: 24, top, width: Math.max(160, innerWidth - pw - 72), height: Math.max(160, innerHeight - top - 24) };
  }
  // phones (note 100): the stand fills the stage from under the nav to 8 above the sheet, the last 36 (a 20 value
  // line and a 16 key line) for the YOU and BOARD captions
  return { left: 12, top, width: innerWidth - 24, height: Math.max(120, $(".panel").offsetTop - top - 8), cap: 36 };
}
function standCard(duration = 1600) {
  const r = rec(); if (!r) return;
  L3.setPointer(0, 0);
  dockBoard(r); // a shared link lands here with the landing board: it takes the rider's length and stance
  L3.stand(standSlot, { duration, rider: { h: S.cm, chin: RULES.chin, nose: RULES.nose } });
}
// chin and nose (note 98, option B): two dashed lines from the painted face to past the board, the band between them
// and one chip at their end that says what the band is for, so the two lines read as one target for the board tip.
// A chin or nose warning turns all of it amber and the chip says which side the tip is off. Under each: the rider's
// height and the board length
const smarks = $("#smarks");
const smEl = Object.fromEntries(["nose", "chin", "band", "brace", "chip", "you", "board"].map((k) => [k, $(`[data-k="${k}"]`, smarks)]));
const MARK_TXT = { in: ["Board tip: chin to nose", "Chin to nose"], chin: ["Board tip below your chin", "Below your chin"], nose: ["Board tip past your nose", "Past your nose"] };
const chipW = new Map(); // text width once per label, so the per-frame redraw (snow) never forces a layout
function chipWidth(t) {
  if (!chipW.has(t)) {
    const chip = smEl.chip, keep = chip.textContent;
    chip.textContent = t;
    const w = chip.offsetWidth;
    chip.textContent = keep;
    if (!w) return 12 * t.length; // not laid out yet: a rough width, measured next time
    chipW.set(t, w);
  }
  return chipW.get(t);
}
let marksKey = "";
function placeMarks() {
  if (!L3 || S.step !== "card") return;
  const r = rec(), m = r && L3.standMarks();
  smarks.classList.toggle("is-on", !!m);
  if (!m) { marksKey = ""; return; }
  const mark = lenStatus(r).mark, slot = standSlot();
  const key = [m.nose.x1, m.nose.x2, m.nose.y, m.chin.y, m.you, m.board, slot.left, slot.width, mark, chosenLen(r), heightTxt()].join();
  if (key === marksKey) return; // the scene keeps drawing for the snow, the marks only move with the camera
  marksKey = key;
  const x1 = Math.min(m.nose.x1, m.chin.x1), x2 = Math.max(m.nose.x2, m.chin.x2), gap = Math.max(2, m.chin.y - m.nose.y);
  smarks.classList.toggle("warn", !!mark);
  for (const k of ["nose", "chin"]) {
    const l = m[k];
    smEl[k].style.transform = `translate(${l.x1}px, ${l.y}px)`;
    smEl[k].style.width = Math.max(0, l.x2 - l.x1) + "px";
  }
  Object.assign(smEl.band.style, { transform: `translate(${x1}px, ${m.nose.y}px)`, width: x2 - x1 + "px", height: gap + "px" });
  Object.assign(smEl.brace.style, { transform: `translate(${x2}px, ${m.nose.y}px)`, height: gap + "px" });
  // the chip sits 12 past the 6 px brace (note 101, was 8). When the long label would run past the free stage (into the card panel or
  // off a phone's edge) it takes the short one, and as a last resort it slides back over the line ends
  const chip = smEl.chip, right = slot.left + slot.width, cx = x2 + 18;
  const [long, short] = MARK_TXT[mark || "in"], text = cx + chipWidth(long) <= right ? long : short;
  chip.textContent = text;
  chip.style.transform = `translate(${Math.min(cx, right - chipWidth(text))}px, ${(m.nose.y + m.chin.y) / 2}px) translateY(-50%)`;
  smEl.you.style.transform = `translate(${m.you[0]}px, ${m.you[1]}px) translateX(-50%)`;
  smEl.board.style.transform = `translate(${m.board[0]}px, ${m.board[1]}px) translateX(-50%)`;
  $("b", smEl.you).textContent = heightTxt();
  $("b", smEl.board).textContent = `${chosenLen(r)} cm`;
}

// Bindings: each binding's angle sits under it on the board, so the dial and the binding it turns read as one
const bangles = $("#bangles");
function placeAngles() {
  if (!L3 || S.step !== "bindings") return;
  const r = rec(); if (!r) return;
  const pts = L3.bindingPoints();
  angles(r).forEach((a, i) => {
    const lbl = bangles.children[i];
    lbl.style.transform = `translate(${pts[i][0]}px, ${pts[i][1] + 12}px) translateX(-50%)`;
    $("b", lbl).textContent = deg(a);
  });
}

// ---------- buttons ----------
$("#styleNext").addEventListener("click", next);
$("#nextBtn").addEventListener("click", next);
$("#backBtn").addEventListener("click", () => go(STEPS[STEPS.indexOf(S.step) - 1]));
$$("[data-goto]").forEach((b) => b.addEventListener("click", () => go(b.dataset.goto)));

// ---------- share: link ----------
function stateParams() {
  const p = new URLSearchParams({ s: S.style, h: S.cm.toFixed(1), w: S.lb.toFixed(1), bs: S.bootSys, b: num(S.boot), u: S.units, st: S.stance });
  if (S.len !== null) p.set("l", S.len);
  if (S.front !== null) p.set("f", S.front);
  if (S.back !== null) p.set("bk", S.back);
  return p;
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select();
    const ok = document.execCommand("copy"); ta.remove(); return ok;
  }
}
$("#linkBtn").addEventListener("click", async () => {
  const url = `${location.origin}${location.pathname}?${stateParams()}`;
  history.replaceState(null, "", url);
  toast((await copyText(url)) ? "Link copied. It opens straight to this card." : "Copy failed. The link is in the address bar.");
});
function restore() {
  const p = new URLSearchParams(location.search);
  const s = p.get("s");
  if (!UI_STYLE[s]) return false;
  S.style = s;
  S.cm = Number(p.get("h")); S.lb = Number(p.get("w"));
  S.bootSys = BOOT_RANGE[p.get("bs")] ? p.get("bs") : "US M";
  S.boot = Number(p.get("b"));
  S.units = p.get("u") === "metric" ? "metric" : "imperial";
  S.stance = p.get("st") === "goofy" ? "goofy" : "regular";
  if (!bodyValid()) { S.style = null; S.cm = S.lb = S.boot = null; return false; }
  const r = rec();
  const n = (k) => (p.has(k) && p.get(k) !== "" && !isNaN(+p.get(k)) ? +p.get(k) : null);
  const l = n("l");
  if (l !== null && l >= r.length[0] - 5 && l <= r.length[1] + 5) S.len = Math.round(l);
  const f = n("f"), bk = n("bk");
  if (f !== null) S.front = Math.max(0, Math.min(30, f));
  if (bk !== null) S.back = Math.max(-21, Math.min(15, bk));
  return true;
}

// ---------- share: card image ----------
const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
function wrap(ctx, text, maxW, maxLines, balance = false) {
  const words = text.split(" "), lines = [];
  let line = "";
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const keep = lines.slice(0, maxLines);
    let last = keep[maxLines - 1];
    while (ctx.measureText(last + "…").width > maxW && last.includes(" ")) last = last.slice(0, last.lastIndexOf(" "));
    keep[maxLines - 1] = last + "…";
    return keep;
  }
  // two lines: move the break to where both lines are closest in width, so no lone word hangs on the second line
  if (balance && lines.length === 2) {
    let best = lines, worst = Infinity;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(" "), b = words.slice(i).join(" ");
      const wa = ctx.measureText(a).width, wb = ctx.measureText(b).width;
      if (wa <= maxW && wb <= maxW && Math.max(wa, wb) < worst) { worst = Math.max(wa, wb); best = [a, b]; }
    }
    return best;
  }
  return lines;
}
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
}
// ---------- the saved pass: Boardpass D2 at 1080 × 2340 (note 107) ----------
// A full phone screen (360 × 780 at 3x), so the pass fills the screen when the rider opens it in the shop. The same
// layout as the screen pass and the Figma card 246:1210, every size is the Figma value times 3: blue band, the board
// length and the binding size at the biggest size, waist and angles, flex and stance, type and rider, a tear, and a
// stub with a QR code of the share link ("Scan for the full setup" opens this card)
// the logo mark in 24 units, the same paths as favicon.svg (note 109)
const MARK_PASS = new Path2D("M6 0H18A6 6 0 0 1 24 6V8.908A1 1 0 0 1 23.308 9.859A2.25 2.25 0 0 0 23.308 14.141A1 1 0 0 1 24 15.092V18A6 6 0 0 1 18 24H6A6 6 0 0 1 0 18V15.092A1 1 0 0 1 0.692 14.141A2.25 2.25 0 0 0 0.692 9.859A1 1 0 0 1 0 8.908V6A6 6 0 0 1 6 0Z");
const MARK_BOARD = new Path2D("M-6.6-2.2Q0-1.7 6.6-2.2C8.3-2.2 9-1.2 9 0S8.3 2.2 6.6 2.2Q0 1.7-6.6 2.2C-8.3 2.2-9 1.2-9 0S-8.3-2.2-6.6-2.2Z");
const INK = "#11151c", MUTED = "#5b6472", FAINT = "#8a93a3", LINE = "#e3e6eb", ACCENT = "#2d5bff", AMBER = "#a86400", FILL = "#f2f4f7", PAPER = "#ffffff";
function noteIcon(ctx, x, y, n, s = 1) { // the ring or the triangle of the length note, in a 20 × s box
  ctx.save(); ctx.translate(x, y); ctx.scale(s * 20 / 24, s * 20 / 24); ctx.lineCap = "round"; ctx.lineJoin = "round";
  if (n.in) { ctx.strokeStyle = ACCENT; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(12, 12, 7.2, 0, Math.PI * 2); ctx.stroke(); }
  else {
    const c = n.warn ? AMBER : MUTED;
    ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(12, 4); ctx.lineTo(21.5, 20); ctx.lineTo(2.5, 20); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(12, 10); ctx.lineTo(12, 14); ctx.stroke();
    ctx.beginPath(); ctx.arc(12, 17, 1, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
function drawCard() {
  const r = rec(), X = 3;
  const W = 360 * X, H = 780 * X, TW = 328 * X, P = 24 * X, inner = TW - P * 2;
  const font = (wt, px) => `${wt} ${px * X}px ${FONT}`;
  const base = (top, lh, px) => top + (lh * X) / 2 + px * X * 0.36; // a baseline that centers the text in its line box
  const m = document.createElement("canvas").getContext("2d"); // measuring only
  const lines = (txt, wt, px, w, max, bal = false) => { m.font = font(wt, px); return wrap(m, txt, w, max, bal); };
  // ---- layout, in ticket pixels ----
  const L = chosenLen(r), n = lenNote(r), fields = passFields(r);
  const y0 = 72 * X + P; // the band, then the main padding
  const noteLines = (() => { // one line if it fits, else the warning on one line and "Recommended ..." on the next
    const w = inner - 28 * X, i = n.text.indexOf(" Recommended");
    m.font = font(400, 13);
    if (m.measureText(n.text).width <= w || i < 0) return wrap(m, n.text, w, 2);
    return [n.text.slice(0, i), n.text.slice(i + 1)].flatMap((t) => wrap(m, t, w, 1));
  })();
  const noteTop = y0 + (16 + 4 + 70 + 4) * X, noteEnd = noteTop + noteLines.length * 20 * X;
  const divY = noteEnd + 24 * X, gridTop = divY + X + 24 * X;
  const colW = (inner - 16 * X) / 2;
  const laid = fields.map((t) => {
    const vpx = t.wordy ? 16 : 20, vlh = t.wordy ? 22 : 24;
    const v = lines(t.v, 400, vpx, colW, 2, true), sub = t.sub ? lines(t.sub, 400, 13, colW, 2, true) : [], tip = t.tip ? lines(t.tip, 400, 13, colW, 1) : [];
    const h = (16 + 4 + v.length * vlh + (sub.length + tip.length ? 4 : 0) + (sub.length + tip.length) * 18) * X;
    return { t, v, sub, tip, vpx, vlh, h };
  });
  const rows = [0, 2, 4].map((i) => Math.max(laid[i].h, laid[i + 1].h));
  const gridEnd = gridTop + rows.reduce((a, b) => a + b, 0) + 16 * X * 2;
  const STUB = (24 + 100 + 24) * X;
  const tear = Math.max(536 * X, gridEnd + 24 * X);
  const TH = Math.max(684 * X, tear + STUB), TX = 16 * X, TY = Math.round((H - TH) / 2); // a long pass trims the top and bottom margins
  // ---- the ticket on its own canvas: paper, band, notches cut out, then everything on it ----
  const tk = document.createElement("canvas"); tk.width = TW; tk.height = TH;
  const t = tk.getContext("2d");
  t.fillStyle = PAPER; rrect(t, 0, 0, TW, TH, 20 * X); t.fill();
  t.globalCompositeOperation = "source-atop"; t.fillStyle = ACCENT; t.fillRect(0, 0, TW, 72 * X);
  t.globalCompositeOperation = "destination-out";
  for (const cx of [0, TW]) { t.beginPath(); t.arc(cx, tear, 12 * X, 0, Math.PI * 2); t.fill(); }
  t.globalCompositeOperation = "source-over";
  t.textAlign = "left"; t.textBaseline = "alphabetic";
  // band: the logo mark (ink pass, white board), the name, the style
  t.save(); t.translate(P, P); t.scale(X, X); t.fillStyle = INK; t.fill(MARK_PASS);
  t.translate(12, 12); t.rotate(-30 * Math.PI / 180); t.fillStyle = PAPER; t.fill(MARK_BOARD); t.restore();
  t.fillStyle = PAPER; t.font = font(600, 15); t.fillText("Boardpass", P + 32 * X, base(P, 24, 15));
  t.textAlign = "right"; t.font = font(400, 13); t.fillText(UI_STYLE[S.style].name, TW - P, base(P, 24, 13));
  // keys: 11 px semibold uppercase, faint, a little tracking
  const key = (txt, x, y, align = "left") => {
    t.textAlign = align; t.font = font(600, 11); t.fillStyle = FAINT;
    if ("letterSpacing" in t) t.letterSpacing = `${0.55 * X}px`;
    t.fillText(txt.toUpperCase(), x, base(y, 16, 11));
    if ("letterSpacing" in t) t.letterSpacing = "0px";
  };
  // the board length and the binding size, one baseline
  key("Board length", P, y0); key("Bindings", TW - P, y0, "right");
  const big = base(y0 + 20 * X, 70, 58) + 2 * X;
  t.textAlign = "left"; t.font = font(400, 58); t.fillStyle = INK; t.fillText(String(L), P - 2 * X, big);
  const lw = t.measureText(String(L)).width;
  t.font = font(400, 20); t.fillStyle = MUTED; t.fillText("cm", P + lw + 6 * X, big);
  t.textAlign = "right";
  const parts = r.binding.split(" or ");
  let bx = TW - P;
  parts.slice().reverse().forEach((part, k) => {
    if (k) { t.font = font(400, 20); t.fillStyle = MUTED; t.fillText("or", bx, big); bx -= t.measureText("or").width + 8 * X; }
    t.font = font(400, 58); t.fillStyle = INK; t.fillText(part, bx, big); bx -= t.measureText(part).width + 8 * X;
  });
  // the note under both
  t.textAlign = "left"; noteIcon(t, P, noteTop, n, X);
  t.font = font(400, 13); t.fillStyle = n.warn ? AMBER : MUTED;
  noteLines.forEach((ln, k) => t.fillText(ln, P + 28 * X, base(noteTop + k * 20 * X, 20, 13)));
  t.fillStyle = LINE; t.fillRect(P, divY, inner, X);
  // the six fields
  let ry = gridTop;
  laid.forEach((f, i) => {
    const x = P + (i % 2) * (colW + 16 * X), y = ry;
    key(f.t.k, x, y);
    t.textAlign = "left"; t.font = font(400, f.vpx); t.fillStyle = INK;
    let yy = y + 20 * X;
    f.v.forEach((ln) => { t.fillText(ln, x, base(yy, f.vlh, f.vpx)); yy += f.vlh * X; });
    if (f.sub.length || f.tip.length) yy += 4 * X;
    t.font = font(400, 13); t.fillStyle = MUTED;
    [...f.sub, ...f.tip].forEach((ln) => { t.fillText(ln, x, base(yy, 18, 13)); yy += 18 * X; });
    if (i % 2) ry += rows[(i - 1) / 2] + 16 * X;
  });
  // tear and stub: what to do with the pass, the date, and the QR code of the share link
  t.strokeStyle = LINE; t.lineWidth = X; t.setLineDash([4 * X, 4 * X]);
  t.beginPath(); t.moveTo(P, tear + X / 2); t.lineTo(TW - P, tear + X / 2); t.stroke(); t.setLineDash([]);
  const qs = 100 * X, qx = TW - P - qs, qy = tear + P;
  const stx = qy + (qs - 66 * X) / 2;
  t.textAlign = "left"; t.font = font(400, 16); t.fillStyle = INK; t.fillText("Show this in the shop", P, base(stx, 22, 16));
  t.font = font(400, 13); t.fillStyle = MUTED; t.fillText("Scan for the full setup", P, base(stx + 26 * X, 18, 13));
  t.fillStyle = FAINT; t.fillText(passDate(), P, base(stx + 48 * X, 18, 13));
  const code = qr(`${location.origin}${location.pathname}?${stateParams()}`), mod = Math.floor(qs / code.size), qo = Math.round((qs - mod * code.size) / 2);
  t.fillStyle = INK;
  for (let y = 0; y < code.size; y++) for (let x = 0; x < code.size; x++) if (code.dark(x, y)) t.fillRect(qx + qo + x * mod, qy + qo + y * mod, mod, mod);
  // ---- the page: fill, then the ticket with its shadow (Shadow/1, it follows the notches) ----
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = FILL; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.shadowColor = "rgba(17,21,28,.06)"; ctx.shadowBlur = 4 * X; ctx.shadowOffsetY = X; ctx.drawImage(tk, TX, TY); ctx.restore();
  ctx.save(); ctx.shadowColor = "rgba(17,21,28,.04)"; ctx.shadowBlur = 8 * X; ctx.shadowOffsetY = X; ctx.drawImage(tk, TX, TY); ctx.restore();
  return cv;
}
$("#dlBtn").addEventListener("click", async () => {
  if (!rec()) return;
  const blob = await new Promise((res) => drawCard().toBlob(res, "image/png"));
  const file = new File([blob], "my-boardpass.png", { type: "image/png" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: "My Boardpass" }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = "my-boardpass.png";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast("Pass saved as my-boardpass.png");
});

let toastT = 0;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2600);
}

// ---------- boot ----------
syncUnits();
if (restore()) {
  syncUnits();
  fillInputs();
  S.max = 4;
  curLoop = null; // the card hides the stage, so no loop loads until a step needs one (2D fallback only)
  L.style = S.style; // the 3D board starts in the rider's style
  go("card", { force: true });
  // the scene rests behind the card. If a step was picked while it loaded, that step runs again with the board
  load3D().then(() => L3 && go(S.step, { force: true })); // the card's scene stands up as soon as it has loaded
} else {
  fillInputs();
  curLoop = null; // loads when step 02 opens, so the landing's first second goes to the 3D scene
  render();
  runIntro();
}
window.__setupCard = { S, rec, drawCard, L, get L3() { return L3; } }; // for debugging in the console
